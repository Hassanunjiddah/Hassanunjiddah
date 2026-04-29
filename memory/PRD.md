# PRD — CBN Training Attendance App

## Original Problem Statement
> BUILD ME AN APP TO TAKE TRAINING ATTENDANCE DAILY

**User choices:** CBN personnel in Kigali, QR code, single admin user, attendance and small feedback, professional design.

## Personas
- **Admin** (single user) — manages trainees, sessions, scans QR codes, reviews attendance & feedback.
- **Trainee** (anonymous via public link) — opens session-specific public URL, scans personal QR (or enters Employee ID), then optionally submits feedback.

## Core Requirements (static)
- JWT-based admin auth, single seeded admin (`admin@cbn.gov.ng` / `admin123`).
- Trainee registry with auto-generated unique QR token per trainee.
- Daily training session lifecycle (only one "active" at a time).
- Two attendance methods: admin-side QR scanning + public self check-in.
- Lightweight feedback (1-5 rating + comment) per session.
- Reports: dashboard KPIs + 7-day trend + CSV export.
- Professional Swiss/High-Contrast UI (Chivo + IBM Plex Sans).

## Implemented (2026-02 — initial release)
- Backend (FastAPI + MongoDB):
  - `/api/auth/{login, logout, me}`
  - `/api/trainees` CRUD + `/api/trainees-public/lookup`
  - `/api/sessions` CRUD + `/activate` + `/{id}/public` + `/active`
  - `/api/attendance/{checkin, scan, manual}` + GET list with filters
  - `/api/feedback` POST (public) + GET list (admin)
  - `/api/stats/dashboard`
- Frontend (React + Shadcn + Phosphor + qrcode.react + html5-qrcode):
  - `/login` — admin login (Kigali skyline hero)
  - `/` Dashboard — 4 KPIs + 7-day trend chart + active session card
  - `/trainees` — registry table, add modal, per-trainee QR modal with PNG download
  - `/sessions` — bento grid with activate/delete/public-link
  - `/scan` — admin live camera QR scanner with real-time recent-scan feed
  - `/attendance` — filter by session, CSV export
  - `/feedback` — average rating, distribution bar, individual cards
  - `/checkin/:sessionId` — public attendance + feedback flow (no auth)

## Verification
- 36/36 backend tests passed against external URL (testing_agent_v3, iteration_1).
- Manual login + full curl flow verified (trainee → session → checkin → feedback → list).

## Backlog
- **P1**: SMS/email notifications when attendance falls below threshold.
- **P1**: Department-wise attendance breakdown chart.
- **P2**: Multi-day session series (auto-create instances).
- **P2**: Brute-force lockout on login (per playbook recommendation).
- **P2**: Bulk trainee CSV import.
- **P2**: PDF attendance report generation.
