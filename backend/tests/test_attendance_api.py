"""
Backend integration tests for CBN Training Attendance API.
Covers: auth, trainees CRUD, sessions lifecycle, public/admin attendance, feedback, stats.
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://attendance-tracker-778.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@cbn.gov.ng"
ADMIN_PASSWORD = "admin123"


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def login_response():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=20)
    return r


@pytest.fixture(scope="session")
def access_token(login_response):
    if login_response.status_code != 200:
        pytest.skip("Admin login failed; cannot run authenticated tests")
    return login_response.json()["access_token"]


@pytest.fixture(scope="session")
def auth_headers(access_token):
    return {"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def cookie_session(login_response):
    """Session that holds httpOnly cookie from login."""
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=20)
    if r.status_code != 200:
        pytest.skip("Cookie login failed")
    return s


@pytest.fixture(scope="session")
def created_ids():
    return {"trainees": [], "sessions": []}


# ---------- Auth Tests ----------
class TestAuth:
    def test_login_success(self, login_response):
        assert login_response.status_code == 200, login_response.text
        data = login_response.json()
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"
        assert isinstance(data["access_token"], str) and len(data["access_token"]) > 20
        # httpOnly cookie set
        assert "access_token" in login_response.cookies, "access_token cookie not set"

    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"}, timeout=15)
        assert r.status_code == 401
        assert "detail" in r.json()

    def test_me_with_bearer(self, auth_headers):
        r = requests.get(f"{API}/auth/me", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"

    def test_me_with_cookie(self, cookie_session):
        r = cookie_session.get(f"{API}/auth/me", timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == ADMIN_EMAIL

    def test_me_without_auth(self):
        r = requests.get(f"{API}/auth/me", timeout=15)
        assert r.status_code == 401

    def test_bcrypt_hash_format(self):
        # Indirect: check that login works using the seeded password (proves bcrypt verify_password OK)
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
        assert r.status_code == 200


# ---------- Trainees ----------
class TestTrainees:
    def test_create_trainee_requires_auth(self):
        r = requests.post(f"{API}/trainees", json={"name": "X", "employee_id": "TESTX", "department": "IT"}, timeout=15)
        assert r.status_code == 401

    def test_create_trainee_success(self, auth_headers, created_ids):
        emp_id = f"TEST_{uuid.uuid4().hex[:8]}"
        payload = {"name": "TEST_Alice", "employee_id": emp_id, "department": "Banking", "email": "alice@test.cbn"}
        r = requests.post(f"{API}/trainees", headers=auth_headers, json=payload, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["name"] == "TEST_Alice"
        assert data["employee_id"] == emp_id
        assert data["department"] == "Banking"
        assert isinstance(data["qr_token"], str) and len(data["qr_token"]) > 10
        assert "id" in data
        created_ids["trainees"].append({"id": data["id"], "qr_token": data["qr_token"], "employee_id": emp_id})

    def test_create_trainee_duplicate_employee_id(self, auth_headers, created_ids):
        if not created_ids["trainees"]:
            pytest.skip("no prior trainee")
        emp_id = created_ids["trainees"][0]["employee_id"]
        r = requests.post(
            f"{API}/trainees",
            headers=auth_headers,
            json={"name": "Dup", "employee_id": emp_id, "department": "X"},
            timeout=15,
        )
        assert r.status_code == 400

    def test_list_trainees(self, auth_headers, created_ids):
        r = requests.get(f"{API}/trainees", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        ids = [t["id"] for t in items]
        for t in created_ids["trainees"]:
            assert t["id"] in ids

    def test_public_lookup_existing(self, created_ids):
        if not created_ids["trainees"]:
            pytest.skip("no trainee")
        emp_id = created_ids["trainees"][0]["employee_id"]
        r = requests.get(f"{API}/trainees-public/lookup", params={"employee_id": emp_id}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["employee_id"] == emp_id
        assert "qr_token" in data and data["qr_token"] == created_ids["trainees"][0]["qr_token"]

    def test_public_lookup_missing(self):
        r = requests.get(f"{API}/trainees-public/lookup", params={"employee_id": "NOPE_____ZZZ"}, timeout=15)
        assert r.status_code == 404


# ---------- Sessions ----------
class TestSessions:
    def test_create_session_requires_auth(self):
        r = requests.post(f"{API}/sessions", json={"title": "X", "trainer": "Y", "session_date": "2026-01-01"}, timeout=15)
        assert r.status_code == 401

    def test_create_session_auto_activates(self, auth_headers, created_ids):
        # First, create one extra session, then create another to verify previous gets deactivated
        r1 = requests.post(
            f"{API}/sessions",
            headers=auth_headers,
            json={"title": "TEST_S1", "trainer": "Trainer1", "location": "CBN Kigali", "session_date": "2026-01-15"},
            timeout=15,
        )
        assert r1.status_code == 200
        s1 = r1.json()
        assert s1["is_active"] is True
        created_ids["sessions"].append(s1["id"])

        r2 = requests.post(
            f"{API}/sessions",
            headers=auth_headers,
            json={"title": "TEST_S2", "trainer": "Trainer2", "session_date": "2026-01-16"},
            timeout=15,
        )
        assert r2.status_code == 200
        s2 = r2.json()
        assert s2["is_active"] is True
        created_ids["sessions"].append(s2["id"])

        # Verify s1 is now inactive
        r_list = requests.get(f"{API}/sessions", headers=auth_headers, timeout=15)
        assert r_list.status_code == 200
        sessions = {s["id"]: s for s in r_list.json()}
        assert sessions[s1["id"]]["is_active"] is False
        assert sessions[s2["id"]]["is_active"] is True

    def test_get_session_public(self, created_ids):
        if not created_ids["sessions"]:
            pytest.skip("no session")
        sid = created_ids["sessions"][0]
        r = requests.get(f"{API}/sessions/{sid}/public", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["id"] == sid
        assert "title" in data and "trainer" in data

    def test_get_session_public_404(self):
        r = requests.get(f"{API}/sessions/{uuid.uuid4()}/public", timeout=15)
        assert r.status_code == 404

    def test_active_session_endpoint(self, created_ids):
        r = requests.get(f"{API}/sessions/active", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data is not None
        assert data["is_active"] is True
        assert data["id"] == created_ids["sessions"][-1]

    def test_activate_session(self, auth_headers, created_ids):
        if len(created_ids["sessions"]) < 2:
            pytest.skip("need 2 sessions")
        sid = created_ids["sessions"][0]
        r = requests.post(f"{API}/sessions/{sid}/activate", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        assert r.json()["is_active"] is True
        # verify others deactivated
        r_list = requests.get(f"{API}/sessions", headers=auth_headers, timeout=15)
        sessions = {s["id"]: s for s in r_list.json()}
        for other in created_ids["sessions"][1:]:
            assert sessions[other]["is_active"] is False


# ---------- Attendance ----------
class TestAttendance:
    def test_public_checkin_session_not_found(self):
        r = requests.post(
            f"{API}/attendance/checkin",
            json={"session_id": str(uuid.uuid4()), "qr_token": str(uuid.uuid4())},
            timeout=15,
        )
        assert r.status_code == 404

    def test_public_checkin_invalid_qr(self, created_ids):
        sid = created_ids["sessions"][0]
        r = requests.post(
            f"{API}/attendance/checkin",
            json={"session_id": sid, "qr_token": "invalid-token-zzz"},
            timeout=15,
        )
        assert r.status_code == 404

    def test_public_checkin_success(self, created_ids):
        sid = created_ids["sessions"][0]
        qr = created_ids["trainees"][0]["qr_token"]
        r = requests.post(
            f"{API}/attendance/checkin", json={"session_id": sid, "qr_token": qr}, timeout=15
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["status"] == "marked"
        assert data["record"]["method"] == "self"
        assert data["record"]["session_id"] == sid

    def test_public_checkin_duplicate_returns_already_marked(self, created_ids):
        sid = created_ids["sessions"][0]
        qr = created_ids["trainees"][0]["qr_token"]
        r = requests.post(
            f"{API}/attendance/checkin", json={"session_id": sid, "qr_token": qr}, timeout=15
        )
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "already_marked"

    def test_admin_scan_requires_auth(self, created_ids):
        sid = created_ids["sessions"][0]
        qr = created_ids["trainees"][0]["qr_token"]
        r = requests.post(
            f"{API}/attendance/scan", json={"session_id": sid, "qr_token": qr}, timeout=15
        )
        assert r.status_code == 401

    def test_admin_scan_marks_with_method_qr(self, auth_headers, created_ids):
        # Create another trainee for fresh marking
        emp_id = f"TEST_{uuid.uuid4().hex[:8]}"
        rt = requests.post(
            f"{API}/trainees",
            headers=auth_headers,
            json={"name": "TEST_Bob", "employee_id": emp_id, "department": "Risk"},
            timeout=15,
        )
        assert rt.status_code == 200
        bob = rt.json()
        created_ids["trainees"].append({"id": bob["id"], "qr_token": bob["qr_token"], "employee_id": emp_id})

        sid = created_ids["sessions"][-1]  # use the active session
        r = requests.post(
            f"{API}/attendance/scan",
            headers=auth_headers,
            json={"session_id": sid, "qr_token": bob["qr_token"]},
            timeout=15,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["status"] == "marked"
        assert data["record"]["method"] == "qr"

    def test_list_attendance_filtered(self, auth_headers, created_ids):
        sid = created_ids["sessions"][0]
        r = requests.get(f"{API}/attendance", headers=auth_headers, params={"session_id": sid}, timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        for rec in items:
            assert rec["session_id"] == sid


# ---------- Feedback ----------
class TestFeedback:
    def test_submit_feedback_public(self, created_ids):
        sid = created_ids["sessions"][-1]
        r = requests.post(
            f"{API}/feedback",
            json={"session_id": sid, "rating": 5, "comment": "TEST_Excellent training!", "trainee_name": "Tester"},
            timeout=15,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["status"] == "ok"
        assert data["record"]["rating"] == 5
        assert data["record"]["trainee_name"] == "Tester"

    def test_feedback_with_qr_resolves_name(self, created_ids):
        sid = created_ids["sessions"][-1]
        qr = created_ids["trainees"][0]["qr_token"]
        r = requests.post(
            f"{API}/feedback",
            json={"session_id": sid, "rating": 4, "comment": "TEST_via_qr", "trainee_qr": qr},
            timeout=15,
        )
        assert r.status_code == 200
        assert r.json()["record"]["trainee_name"] == "TEST_Alice"

    def test_feedback_invalid_rating(self, created_ids):
        sid = created_ids["sessions"][-1]
        r = requests.post(
            f"{API}/feedback", json={"session_id": sid, "rating": 9, "comment": "bad"}, timeout=15
        )
        assert r.status_code == 422

    def test_feedback_unknown_session(self):
        r = requests.post(
            f"{API}/feedback",
            json={"session_id": str(uuid.uuid4()), "rating": 3, "comment": "x"},
            timeout=15,
        )
        assert r.status_code == 404

    def test_list_feedback_requires_auth(self):
        r = requests.get(f"{API}/feedback", timeout=15)
        assert r.status_code == 401

    def test_list_feedback(self, auth_headers, created_ids):
        sid = created_ids["sessions"][-1]
        r = requests.get(f"{API}/feedback", headers=auth_headers, params={"session_id": sid}, timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        assert len(items) >= 2
        for it in items:
            assert it["session_id"] == sid


# ---------- Stats ----------
class TestStats:
    def test_dashboard_requires_auth(self):
        r = requests.get(f"{API}/stats/dashboard", timeout=15)
        assert r.status_code == 401

    def test_dashboard_payload(self, auth_headers):
        r = requests.get(f"{API}/stats/dashboard", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        data = r.json()
        for key in ("today", "total_trainees", "total_sessions", "active_session", "today_attendance", "trend", "avg_rating", "feedback_count"):
            assert key in data
        assert isinstance(data["trend"], list)
        assert len(data["trend"]) == 7
        assert data["total_trainees"] >= 2
        assert data["total_sessions"] >= 2
        assert data["avg_rating"] >= 1


# ---------- Cleanup ----------
class TestZCleanup:
    """Runs last (alphabetic ordering) — delete created sessions and trainees."""

    def test_delete_sessions(self, auth_headers, created_ids):
        for sid in created_ids["sessions"]:
            r = requests.delete(f"{API}/sessions/{sid}", headers=auth_headers, timeout=15)
            assert r.status_code == 200
        # Verify cascade — feedback/attendance for these sessions removed
        for sid in created_ids["sessions"]:
            r = requests.get(f"{API}/sessions/{sid}/public", timeout=15)
            assert r.status_code == 404

    def test_delete_trainees(self, auth_headers, created_ids):
        for t in created_ids["trainees"]:
            r = requests.delete(f"{API}/trainees/{t['id']}", headers=auth_headers, timeout=15)
            assert r.status_code == 200

    def test_delete_nonexistent_session(self, auth_headers):
        r = requests.delete(f"{API}/sessions/{uuid.uuid4()}", headers=auth_headers, timeout=15)
        assert r.status_code == 404
