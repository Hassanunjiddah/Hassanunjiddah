from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import logging
import uuid
from datetime import datetime, timezone, timedelta, date
from typing import List, Optional

import bcrypt
import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr


# ---------- Setup ----------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_ALGORITHM = "HS256"

app = FastAPI(title="CBN Training Attendance API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------- Auth Helpers ----------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
        "type": "access",
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


async def get_current_admin(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ---------- Models ----------
class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AdminPublic(BaseModel):
    id: str
    email: str
    name: str
    role: str


class ProfileUpdate(BaseModel):
    current_password: str
    email: Optional[EmailStr] = None
    name: Optional[str] = None
    new_password: Optional[str] = None


class TraineeCreate(BaseModel):
    name: str
    employee_id: str
    department: str
    email: Optional[EmailStr] = None


class Trainee(BaseModel):
    id: str
    name: str
    employee_id: str
    department: str
    email: Optional[str] = None
    qr_token: str
    created_at: str


class SessionCreate(BaseModel):
    title: str
    trainer: str
    location: str = "CBN Kigali"
    session_date: str  # YYYY-MM-DD


class TrainingSession(BaseModel):
    id: str
    title: str
    trainer: str
    location: str
    session_date: str
    is_active: bool
    created_at: str


class AttendanceRecord(BaseModel):
    id: str
    session_id: str
    trainee_id: Optional[str] = None
    trainee_name: str
    employee_id: Optional[str] = ""
    department: str
    marked_at: str
    method: str  # "qr" or "manual" or "self"


class FeedbackCreate(BaseModel):
    session_id: str
    trainee_qr: Optional[str] = None
    rating: int = Field(ge=1, le=5)
    comment: str = ""
    trainee_name: Optional[str] = None


class FeedbackRecord(BaseModel):
    id: str
    session_id: str
    trainee_name: str
    rating: int
    comment: str
    created_at: str


class CheckinRequest(BaseModel):
    """Admin scan with personal QR token."""
    session_id: str
    qr_token: str


class PublicCheckinRequest(BaseModel):
    """Public self check-in with name + department."""
    session_id: str
    name: str
    department: str
    employee_id: Optional[str] = ""


# ---------- Auth Endpoints ----------
@api_router.post("/auth/login")
async def login(payload: LoginRequest, response: Response):
    email = payload.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token(user["id"], user["email"])
    response.set_cookie(
        key="access_token", value=token, httponly=True, secure=False,
        samesite="lax", max_age=12 * 3600, path="/",
    )
    return {
        "id": user["id"],
        "email": user["email"],
        "name": user["name"],
        "role": user["role"],
        "access_token": token,
    }


@api_router.post("/auth/logout")
async def logout(response: Response, _: dict = Depends(get_current_admin)):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api_router.get("/auth/me", response_model=AdminPublic)
async def me(user: dict = Depends(get_current_admin)):
    return AdminPublic(id=user["id"], email=user["email"], name=user["name"], role=user["role"])


@api_router.put("/auth/profile")
async def update_profile(
    payload: ProfileUpdate,
    response: Response,
    user: dict = Depends(get_current_admin),
):
    """Admin self-service: update email, display name, and/or password.
    Current password is required for any change."""
    full = await db.users.find_one({"id": user["id"]})
    if not full or not verify_password(payload.current_password, full["password_hash"]):
        raise HTTPException(status_code=401, detail="Current password is incorrect")

    updates = {}
    if payload.email and payload.email.lower() != full["email"]:
        new_email = payload.email.lower()
        clash = await db.users.find_one({"email": new_email, "id": {"$ne": user["id"]}})
        if clash:
            raise HTTPException(status_code=400, detail="Email already in use")
        updates["email"] = new_email

    if payload.name and payload.name.strip() and payload.name.strip() != full["name"]:
        updates["name"] = payload.name.strip()

    if payload.new_password:
        if len(payload.new_password) < 6:
            raise HTTPException(status_code=400, detail="New password must be at least 6 characters")
        updates["password_hash"] = hash_password(payload.new_password)

    if not updates:
        return {"id": user["id"], "email": full["email"], "name": full["name"], "role": full["role"]}

    await db.users.update_one({"id": user["id"]}, {"$set": updates})
    fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})

    # Re-issue access token if email changed (jwt sub is user id but email is in claim)
    new_token = create_access_token(fresh["id"], fresh["email"])
    response.set_cookie(
        key="access_token", value=new_token, httponly=True, secure=False,
        samesite="lax", max_age=12 * 3600, path="/",
    )
    return {
        "id": fresh["id"],
        "email": fresh["email"],
        "name": fresh["name"],
        "role": fresh["role"],
        "access_token": new_token,
    }


# ---------- Trainees ----------
@api_router.post("/trainees", response_model=Trainee)
async def create_trainee(payload: TraineeCreate, _: dict = Depends(get_current_admin)):
    existing = await db.trainees.find_one({"employee_id": payload.employee_id})
    if existing:
        raise HTTPException(status_code=400, detail="Employee ID already exists")
    doc = {
        "id": str(uuid.uuid4()),
        "name": payload.name,
        "employee_id": payload.employee_id,
        "department": payload.department,
        "email": payload.email,
        "qr_token": str(uuid.uuid4()),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.trainees.insert_one(doc)
    doc.pop("_id", None)
    return Trainee(**doc)


@api_router.get("/trainees", response_model=List[Trainee])
async def list_trainees(_: dict = Depends(get_current_admin)):
    items = await db.trainees.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Trainee(**i) for i in items]


@api_router.delete("/trainees/{trainee_id}")
async def delete_trainee(trainee_id: str, _: dict = Depends(get_current_admin)):
    res = await db.trainees.delete_one({"id": trainee_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Trainee not found")
    return {"ok": True}


@api_router.get("/trainees-public/lookup")
async def trainees_public_lookup(employee_id: str):
    """Public: look up trainee QR token by employee ID for manual check-in."""
    trainee = await db.trainees.find_one(
        {"employee_id": employee_id}, {"_id": 0, "qr_token": 1, "name": 1, "employee_id": 1, "department": 1}
    )
    if not trainee:
        raise HTTPException(status_code=404, detail="Employee ID not found")
    return trainee


@api_router.get("/attendees")
async def list_attendees(_: dict = Depends(get_current_admin)):
    """Aggregate attendance records into a distinct attendee list (auto-populated from check-ins)."""
    pipeline = [
        {
            "$group": {
                "_id": {
                    "name_lc": {"$toLower": {"$trim": {"input": "$trainee_name"}}},
                    "dept_lc": {"$toLower": {"$trim": {"input": "$department"}}},
                },
                "name": {"$first": "$trainee_name"},
                "department": {"$first": "$department"},
                "employee_id": {"$first": "$employee_id"},
                "sessions_attended": {"$addToSet": "$session_id"},
                "last_seen": {"$max": "$marked_at"},
                "first_seen": {"$min": "$marked_at"},
            }
        },
        {
            "$project": {
                "_id": 0,
                "name": 1,
                "department": 1,
                "employee_id": 1,
                "sessions_count": {"$size": "$sessions_attended"},
                "last_seen": 1,
                "first_seen": 1,
            }
        },
        {"$sort": {"last_seen": -1}},
    ]
    items = await db.attendance.aggregate(pipeline).to_list(5000)
    return items


# ---------- Sessions ----------
@api_router.post("/sessions", response_model=TrainingSession)
async def create_session(payload: SessionCreate, _: dict = Depends(get_current_admin)):
    # Deactivate older sessions for same date? we allow multiple, only one active at a time.
    await db.sessions.update_many({"is_active": True}, {"$set": {"is_active": False}})
    doc = {
        "id": str(uuid.uuid4()),
        "title": payload.title,
        "trainer": payload.trainer,
        "location": payload.location,
        "session_date": payload.session_date,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.sessions.insert_one(doc)
    doc.pop("_id", None)
    return TrainingSession(**doc)


@api_router.get("/sessions", response_model=List[TrainingSession])
async def list_sessions(_: dict = Depends(get_current_admin)):
    items = await db.sessions.find({}, {"_id": 0}).sort("session_date", -1).to_list(1000)
    return [TrainingSession(**i) for i in items]


@api_router.get("/sessions/active", response_model=Optional[TrainingSession])
async def get_active_session():
    """Public: returns currently active session info (no PII) for public attendance page."""
    item = await db.sessions.find_one({"is_active": True}, {"_id": 0})
    if not item:
        return None
    return TrainingSession(**item)


@api_router.get("/sessions/{session_id}/public")
async def get_session_public(session_id: str):
    item = await db.sessions.find_one({"id": session_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Session not found")
    return {
        "id": item["id"],
        "title": item["title"],
        "trainer": item["trainer"],
        "location": item["location"],
        "session_date": item["session_date"],
        "is_active": item["is_active"],
    }


@api_router.post("/sessions/{session_id}/activate", response_model=TrainingSession)
async def activate_session(session_id: str, _: dict = Depends(get_current_admin)):
    await db.sessions.update_many({"is_active": True}, {"$set": {"is_active": False}})
    res = await db.sessions.update_one({"id": session_id}, {"$set": {"is_active": True}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Session not found")
    item = await db.sessions.find_one({"id": session_id}, {"_id": 0})
    return TrainingSession(**item)


@api_router.delete("/sessions/{session_id}")
async def delete_session(session_id: str, _: dict = Depends(get_current_admin)):
    res = await db.sessions.delete_one({"id": session_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Session not found")
    await db.attendance.delete_many({"session_id": session_id})
    await db.feedback.delete_many({"session_id": session_id})
    return {"ok": True}


# ---------- Attendance ----------
async def _mark_attendance(session_id: str, qr_token: str, method: str) -> dict:
    session = await db.sessions.find_one({"id": session_id}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    trainee = await db.trainees.find_one({"qr_token": qr_token}, {"_id": 0})
    if not trainee:
        raise HTTPException(status_code=404, detail="Invalid QR code. Trainee not found.")

    existing = await db.attendance.find_one(
        {"session_id": session_id, "trainee_id": trainee["id"]}, {"_id": 0}
    )
    if existing:
        return {"status": "already_marked", "trainee": trainee, "record": existing}

    doc = {
        "id": str(uuid.uuid4()),
        "session_id": session_id,
        "trainee_id": trainee["id"],
        "trainee_name": trainee["name"],
        "employee_id": trainee["employee_id"],
        "department": trainee["department"],
        "marked_at": datetime.now(timezone.utc).isoformat(),
        "method": method,
    }
    await db.attendance.insert_one(doc)
    doc.pop("_id", None)
    return {"status": "marked", "trainee": trainee, "record": doc}


@api_router.post("/attendance/checkin")
async def public_checkin(payload: PublicCheckinRequest):
    """Public endpoint: attendee submits name + department to mark themselves present.
    No pre-registration or QR token required.
    """
    session = await db.sessions.find_one({"id": payload.session_id}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    name = payload.name.strip()
    department = payload.department.strip()
    if not name or not department:
        raise HTTPException(status_code=400, detail="Name and department are required")

    # Case-insensitive duplicate check on (session, name, department)
    import re
    name_re = re.compile(f"^{re.escape(name)}$", re.IGNORECASE)
    dept_re = re.compile(f"^{re.escape(department)}$", re.IGNORECASE)
    existing = await db.attendance.find_one(
        {"session_id": payload.session_id, "trainee_name": name_re, "department": dept_re},
        {"_id": 0},
    )
    if existing:
        return {
            "status": "already_marked",
            "attendee": {"name": existing["trainee_name"], "department": existing["department"]},
            "record": existing,
        }

    doc = {
        "id": str(uuid.uuid4()),
        "session_id": payload.session_id,
        "trainee_id": None,
        "trainee_name": name,
        "employee_id": (payload.employee_id or "").strip(),
        "department": department,
        "marked_at": datetime.now(timezone.utc).isoformat(),
        "method": "self",
    }
    await db.attendance.insert_one(doc)
    doc.pop("_id", None)
    return {
        "status": "marked",
        "attendee": {"name": name, "department": department},
        "record": doc,
    }


@api_router.post("/attendance/scan")
async def admin_scan(payload: CheckinRequest, _: dict = Depends(get_current_admin)):
    result = await _mark_attendance(payload.session_id, payload.qr_token, "qr")
    return result


@api_router.post("/attendance/manual")
async def manual_mark(
    session_id: str, trainee_id: str, _: dict = Depends(get_current_admin)
):
    trainee = await db.trainees.find_one({"id": trainee_id}, {"_id": 0})
    if not trainee:
        raise HTTPException(status_code=404, detail="Trainee not found")
    return await _mark_attendance(session_id, trainee["qr_token"], "manual")


@api_router.get("/attendance", response_model=List[AttendanceRecord])
async def list_attendance(
    session_id: Optional[str] = None,
    date_from: Optional[str] = None,
    _: dict = Depends(get_current_admin),
):
    query = {}
    if session_id:
        query["session_id"] = session_id
    if date_from:
        query["marked_at"] = {"$gte": date_from}
    items = await db.attendance.find(query, {"_id": 0}).sort("marked_at", -1).to_list(5000)
    return [AttendanceRecord(**i) for i in items]


# ---------- Feedback ----------
@api_router.post("/feedback")
async def submit_feedback(payload: FeedbackCreate):
    """Public endpoint: trainees submit feedback for a session."""
    session = await db.sessions.find_one({"id": payload.session_id}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    trainee_name = payload.trainee_name or "Anonymous"
    if payload.trainee_qr:
        trainee = await db.trainees.find_one({"qr_token": payload.trainee_qr}, {"_id": 0})
        if trainee:
            trainee_name = trainee["name"]

    doc = {
        "id": str(uuid.uuid4()),
        "session_id": payload.session_id,
        "trainee_name": trainee_name,
        "rating": payload.rating,
        "comment": payload.comment,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.feedback.insert_one(doc)
    doc.pop("_id", None)
    return {"status": "ok", "record": doc}


@api_router.get("/feedback", response_model=List[FeedbackRecord])
async def list_feedback(
    session_id: Optional[str] = None, _: dict = Depends(get_current_admin)
):
    query = {}
    if session_id:
        query["session_id"] = session_id
    items = await db.feedback.find(query, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return [FeedbackRecord(**i) for i in items]


# ---------- Stats ----------
@api_router.get("/stats/dashboard")
async def dashboard_stats(_: dict = Depends(get_current_admin)):
    today = date.today().isoformat()
    total_sessions = await db.sessions.count_documents({})
    active_session = await db.sessions.find_one({"is_active": True}, {"_id": 0})
    today_attendance = 0
    if active_session:
        today_attendance = await db.attendance.count_documents(
            {"session_id": active_session["id"]}
        )

    # Distinct attendees across all attendance records (case-insensitive name+dept)
    seen = set()
    async for a in db.attendance.find({}, {"_id": 0, "trainee_name": 1, "department": 1}):
        key = (a.get("trainee_name", "").strip().lower(), a.get("department", "").strip().lower())
        if key[0] and key[1]:
            seen.add(key)
    total_attendees = len(seen)

    # Attendance trend last 7 days (group by date)
    sessions_all = await db.sessions.find({}, {"_id": 0}).to_list(1000)
    by_date_session_ids = {}
    for s in sessions_all:
        by_date_session_ids.setdefault(s["session_date"], []).append(s["id"])

    trend = []
    for i in range(6, -1, -1):
        day = (datetime.now(timezone.utc).date() - timedelta(days=i)).isoformat()
        sids = by_date_session_ids.get(day, [])
        count = 0
        if sids:
            count = await db.attendance.count_documents({"session_id": {"$in": sids}})
        trend.append({"date": day, "count": count})

    avg_rating = 0.0
    feedback_count = await db.feedback.count_documents({})
    if feedback_count:
        cursor = db.feedback.find({}, {"_id": 0, "rating": 1})
        ratings = [d["rating"] async for d in cursor]
        avg_rating = round(sum(ratings) / len(ratings), 2)

    return {
        "today": today,
        "total_attendees": total_attendees,
        "total_sessions": total_sessions,
        "active_session": active_session,
        "today_attendance": today_attendance,
        "trend": trend,
        "avg_rating": avg_rating,
        "feedback_count": feedback_count,
    }


# ---------- Init ----------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.trainees.create_index("employee_id", unique=True)
    await db.trainees.create_index("qr_token", unique=True)
    # Drop legacy unique index that required trainee_id (incompatible with public name+dept check-in)
    try:
        await db.attendance.drop_index("session_id_1_trainee_id_1")
    except Exception:
        pass
    await db.attendance.create_index([("session_id", 1), ("marked_at", -1)])

    admin_email = os.environ["ADMIN_EMAIL"].lower()
    admin_password = os.environ["ADMIN_PASSWORD"]
    # Seed admin only if no admin user exists. Once seeded, the admin can change
    # email/password through the Settings UI; we don't override those changes on restart.
    any_admin = await db.users.find_one({"role": "admin"})
    if not any_admin:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "CBN Admin",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded initial admin user: %s", admin_email)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


@api_router.get("/")
async def root():
    return {"service": "CBN Training Attendance API", "status": "ok"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"] if os.environ.get('CORS_ORIGINS', '*') == '*' else os.environ['CORS_ORIGINS'].split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
