from datetime import date, datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models import (
    College,
    Department,
    Event,
    EventType,
    Hackathon,
    ProblemStatement,
    User,
    UserRole,
    Venue,
)


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    # Seed minimal baseline entities for tests
    db = TestingSessionLocal()
    pw = hash_password("TestPass@123")
    college = College(name="Sapthagiri NPS University", code="SNPSU", location="Bengaluru")
    db.add(college)
    db.flush()

    dept = Department(name="Computer Science & Engineering", code="CS", college_id=college.id)
    db.add(dept)
    db.flush()

    venue = Venue(name="Turing Lab", capacity=100, location="Block A", college_id=college.id)
    db.add(venue)
    db.flush()

    admin = User(
        email="admin@snpsu.edu.in",
        full_name="Admin User",
        password_hash=pw,
        role=UserRole.COLLEGE_ADMIN,
        college_id=college.id,
        dept_id=dept.id,
    )
    organizer = User(
        email="org@snpsu.edu.in",
        full_name="Org User",
        password_hash=pw,
        role=UserRole.ORGANIZER,
        college_id=college.id,
        dept_id=dept.id,
    )
    teacher = User(
        email="teacher@snpsu.edu.in",
        full_name="Dr. Judge",
        password_hash=pw,
        role=UserRole.TEACHER,
        college_id=college.id,
        dept_id=dept.id,
    )
    student1 = User(
        email="s1@snpsu.edu.in",
        full_name="Student One",
        password_hash=pw,
        role=UserRole.STUDENT,
        college_id=college.id,
        dept_id=dept.id,
        roll_no="1SG23CS001",
        year=3,
    )
    student2 = User(
        email="s2@snpsu.edu.in",
        full_name="Student Two",
        password_hash=pw,
        role=UserRole.STUDENT,
        college_id=college.id,
        dept_id=dept.id,
        roll_no="1SG23CS002",
        year=3,
    )
    db.add_all([admin, organizer, teacher, student1, student2])
    db.commit()
    db.close()

    with TestClient(app) as c:
        yield c

    app.dependency_overrides.clear()


def _login(client: TestClient, email: str, password: str = "TestPass@123") -> dict:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_auth_rbac_and_registration(client: TestClient):
    res = client.post(
        "/api/auth/register",
        json={
            "email": "newstudent@snpsu.edu.in",
            "full_name": "New Student",
            "password": "StrongPassword1",
            "roll_no": "1SG23CS099",
            "year": 2,
        },
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    student_headers = {"Authorization": f"Bearer {token}"}

    # Student cannot create admin colleges
    forbidden = client.post(
        "/api/admin/colleges",
        json={"name": "Fake College", "code": "FAKE", "location": "Nowhere"},
        headers=student_headers,
    )
    assert forbidden.status_code == 403


def test_venue_conflict_and_schedule_change_notification(client: TestClient):
    org_headers = _login(client, "org@snpsu.edu.in")
    s1_headers = _login(client, "s1@snpsu.edu.in")

    target_date = (date.today() + timedelta(days=5)).isoformat()
    deadline = (datetime.now(timezone.utc) + timedelta(hours=36)).isoformat()

    # Create Event 1
    ev1 = client.post(
        "/api/events",
        headers=org_headers,
        json={
            "name": "Morning AI Workshop",
            "description": "Deep dive into LLM evaluation and orchestration.",
            "type": "workshop",
            "event_date": target_date,
            "start_time": "10:00:00",
            "end_time": "13:00:00",
            "registration_deadline": deadline,
            "venue_id": 1,
            "capacity": 80,
            "dept_id": 1,
            "college_id": 1,
        },
    )
    assert ev1.status_code == 201, ev1.text
    ev1_id = ev1.json()["id"]
    assert ev1.json()["closing_soon"] is True

    # Overlapping Event 2 on same venue & date must fail with 409
    ev2_conflict = client.post(
        "/api/events",
        headers=org_headers,
        json={
            "name": "Overlapping Seminar",
            "description": "Should be blocked by venue conflict check.",
            "type": "seminar",
            "event_date": target_date,
            "start_time": "12:00:00",
            "end_time": "14:00:00",
            "registration_deadline": deadline,
            "venue_id": 1,
            "capacity": 50,
            "dept_id": 1,
            "college_id": 1,
        },
    )
    assert ev2_conflict.status_code == 409
    assert "Venue conflict" in ev2_conflict.json()["detail"]

    # Exceeding venue capacity must fail with 400
    ev_over_cap = client.post(
        "/api/events",
        headers=org_headers,
        json={
            "name": "Huge Event",
            "description": "Capacity exceeds Turing Lab 100 limit.",
            "type": "seminar",
            "event_date": target_date,
            "start_time": "14:00:00",
            "end_time": "16:00:00",
            "registration_deadline": deadline,
            "venue_id": 1,
            "capacity": 500,
            "dept_id": 1,
            "college_id": 1,
        },
    )
    assert ev_over_cap.status_code == 400

    # Student registers for Event 1
    reg = client.post(f"/api/events/{ev1_id}/register", headers=s1_headers)
    assert reg.status_code == 201

    # Duplicate registration blocked
    reg_dup = client.post(f"/api/events/{ev1_id}/register", headers=s1_headers)
    assert reg_dup.status_code == 409

    # Organizer updates start_time -> triggers schedule_change notification
    upd = client.patch(
        f"/api/events/{ev1_id}",
        headers=org_headers,
        json={"start_time": "10:30:00", "end_time": "13:30:00"},
    )
    assert upd.status_code == 200

    notifs = client.get("/api/notifications", headers=s1_headers).json()
    assert notifs["unread_count"] >= 1
    assert any(n["type"] == "schedule_change" for n in notifs["items"])

    # CSV export works
    csv_res = client.get(f"/api/events/{ev1_id}/export-csv", headers=org_headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "1SG23CS001" in csv_res.text


def test_hackathon_team_invite_submission_scoring_and_certificate(client: TestClient):
    org_headers = _login(client, "org@snpsu.edu.in")
    teacher_headers = _login(client, "teacher@snpsu.edu.in")
    s1_headers = _login(client, "s1@snpsu.edu.in")
    s2_headers = _login(client, "s2@snpsu.edu.in")

    target_date = (date.today() + timedelta(days=7)).isoformat()
    deadline = (datetime.now(timezone.utc) + timedelta(hours=100)).isoformat()

    hack_ev = client.post(
        "/api/events",
        headers=org_headers,
        json={
            "name": "HackSNPSU 2026",
            "description": "24-hour flagship university hackathon.",
            "type": "hackathon",
            "event_date": target_date,
            "start_time": "09:00:00",
            "end_time": "20:00:00",
            "registration_deadline": deadline,
            "venue_id": 1,
            "capacity": 100,
            "dept_id": 1,
            "college_id": 1,
            "hackathon_config": {
                "min_team_size": 2,
                "max_team_size": 4,
                "submission_deadline": deadline,
                "problem_statements": [
                    {
                        "code": "PS-01",
                        "title": "Campus Smart Grid",
                        "description": "Optimize energy consumption across campus buildings.",
                        "track": "Sustainability",
                        "difficulty": "Intermediate",
                    }
                ],
            },
        },
    )
    assert hack_ev.status_code == 201, hack_ev.text
    ev_id = hack_ev.json()["id"]
    hackathon_id = hack_ev.json()["hackathon_id"]

    # Student 1 creates team and invites Student 2 by Roll No
    team_res = client.post("/api/teams", headers=s1_headers, json={"name": "AlphaBuilders", "event_id": ev_id})
    assert team_res.status_code == 201
    team_id = team_res.json()["id"]

    inv_res = client.post(f"/api/teams/{team_id}/invite", headers=s1_headers, json={"identifier": "1SG23CS002"})
    assert inv_res.status_code == 200

    # Student 2 sees pending invite and accepts
    s2_teams = client.get("/api/teams/my", headers=s2_headers).json()
    assert len(s2_teams["pending_invites"]) == 1
    acc_res = client.post(f"/api/teams/{team_id}/respond", headers=s2_headers, json={"accept": True})
    assert acc_res.status_code == 200

    # Team submits project
    hack_detail = client.get(f"/api/hackathons/{hackathon_id}").json()
    ps_id = hack_detail["problem_statements"][0]["id"]
    sub_res = client.post(
        f"/api/hackathons/{hackathon_id}/submissions",
        headers=s1_headers,
        json={
            "team_id": team_id,
            "problem_statement_id": ps_id,
            "title": "EcoCampus Controller",
            "description": "Automated IoT and ML pipeline reducing HVAC waste by 28 percent.",
            "github_url": "https://github.com/snpsu/ecocampus",
            "presentation_url": "https://slides.google.com/ecocampus",
        },
    )
    assert sub_res.status_code == 201, sub_res.text
    sub_id = sub_res.json()["id"]

    # Teacher scores submission
    score_res = client.post(
        f"/api/hackathons/submissions/{sub_id}/score",
        headers=teacher_headers,
        json={
            "innovation_score": 23.0,
            "technical_score": 24.0,
            "impact_score": 22.5,
            "presentation_score": 23.5,
            "feedback": "Great architecture!",
        },
    )
    assert score_res.status_code == 200
    assert score_res.json()["total_score"] == 93.0

    # Leaderboard reflects ranked entry
    lb = client.get(f"/api/hackathons/{hackathon_id}/leaderboard").json()
    assert len(lb) == 1
    assert lb[0]["rank"] == 1
    assert lb[0]["team_name"] == "AlphaBuilders"
    assert lb[0]["average_score"] == 93.0

    # Issue certificate & download PDF + verify QR UID
    cert_res = client.post(
        "/api/certificates/issue",
        headers=org_headers,
        json={"user_id": 4, "event_id": ev_id, "role_label": "Hackathon Winner"},
    )
    assert cert_res.status_code == 201, cert_res.text
    cert_id = cert_res.json()["id"]
    cert_uid = cert_res.json()["certificate_uid"]

    pdf_res = client.get(f"/api/certificates/{cert_id}/download", headers=s1_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")

    verify_res = client.get(f"/api/certificates/verify/{cert_uid}")
    assert verify_res.status_code == 200
    assert verify_res.json()["valid"] is True
    assert verify_res.json()["role_label"] == "Hackathon Winner"
