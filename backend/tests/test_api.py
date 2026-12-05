from datetime import datetime, timedelta, timezone
import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import create_access_token
from app.database import Base, get_db
from app.main import app

TEST_DATABASE_URL = os.getenv(
    "TEST_DATABASE_URL",
    "sqlite:///./test_taskflow.db",
)

connect_args = {"check_same_thread": False} if TEST_DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(TEST_DATABASE_URL, connect_args=connect_args)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(autouse=True)
def setup_database():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


def register_and_get_token(email: str, full_name: str = "Test User", password: str = "StrongPass123"):
    resp = client.post(
        "/api/auth/register",
        json={"full_name": full_name, "email": email, "password": password},
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data["access_token"], data["user"]


def test_register_and_login_flow():
    # Register new user
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Johnson",
            "email": "alice@example.com",
            "password": "Password123!",
        },
    )
    assert resp.status_code == 201
    body = resp.json()
    assert "access_token" in body
    assert body["user"]["email"] == "alice@example.com"
    assert "hashed_password" not in body["user"]

    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Two",
            "email": "alice@example.com",
            "password": "Password123!",
        },
    )
    assert dup.status_code == 409

    # Login succeeds
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    # /me returns user
    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "alice@example.com"

    # Wrong password returns 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401


def test_unauthenticated_and_invalid_token_rejected():
    assert client.get("/api/tasks").status_code == 401
    assert client.post("/api/tasks", json={"title": "Nope"}).status_code == 401
    assert client.get("/api/dashboard/stats").status_code == 401
    assert client.get("/api/auth/me").status_code == 401

    bad_headers = {"Authorization": "Bearer invalid.jwt.token"}
    assert client.get("/api/tasks", headers=bad_headers).status_code == 401

    expired_token = create_access_token(
        subject=1, expires_delta=timedelta(minutes=-5)
    )
    assert (
        client.get(
            "/api/tasks", headers={"Authorization": f"Bearer {expired_token}"}
        ).status_code
        == 401
    )


def test_task_crud_and_ownership_isolation():
    token_a, _ = register_and_get_token("usera@example.com", "User A")
    token_b, _ = register_and_get_token("userb@example.com", "User B")

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # User A creates a task
    create_resp = client.post(
        "/api/tasks",
        json={
            "title": "Write API docs",
            "description": "Document all FastAPI routes",
            "status": "To Do",
            "priority": "High",
        },
        headers=headers_a,
    )
    assert create_resp.status_code == 201
    task = create_resp.json()
    task_id = task["id"]
    assert task["title"] == "Write API docs"
    assert task["status"] == "To Do"
    assert task["priority"] == "High"

    # User A can list and view task
    assert len(client.get("/api/tasks", headers=headers_a).json()) == 1
    assert client.get(f"/api/tasks/{task_id}", headers=headers_a).status_code == 200

    # User B cannot view, edit, patch, or delete User A's task
    assert client.get("/api/tasks", headers=headers_b).json() == []
    assert client.get(f"/api/tasks/{task_id}", headers=headers_b).status_code == 403
    assert (
        client.put(
            f"/api/tasks/{task_id}", json={"title": "Hacked"}, headers=headers_b
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/tasks/{task_id}/status",
            json={"status": "Completed"},
            headers=headers_b,
        ).status_code
        == 403
    )
    assert client.delete(f"/api/tasks/{task_id}", headers=headers_b).status_code == 403

    # User A updates task, status, and priority
    upd = client.put(
        f"/api/tasks/{task_id}",
        json={"title": "Write OpenAPI docs", "priority": "Medium"},
        headers=headers_a,
    )
    assert upd.status_code == 200
    assert upd.json()["title"] == "Write OpenAPI docs"
    assert upd.json()["priority"] == "Medium"

    patch_resp = client.patch(
        f"/api/tasks/{task_id}/status",
        json={"status": "Completed"},
        headers=headers_a,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["status"] == "Completed"

    # User A deletes task
    del_resp = client.delete(f"/api/tasks/{task_id}", headers=headers_a)
    assert del_resp.status_code == 204
    assert client.get(f"/api/tasks/{task_id}", headers=headers_a).status_code == 404


def test_search_filter_sort_and_dashboard_stats():
    token, _ = register_and_get_token("stats@example.com", "Stats User")
    headers = {"Authorization": f"Bearer {token}"}

    now = datetime.now(timezone.utc)
    yesterday = (now - timedelta(days=1)).isoformat()
    tomorrow = (now + timedelta(days=1)).isoformat()
    next_week = (now + timedelta(days=7)).isoformat()

    tasks_to_create = [
        {
            "title": "Fix login bug",
            "status": "To Do",
            "priority": "High",
            "due_date": yesterday,  # overdue
        },
        {
            "title": "Design dashboard",
            "status": "In Progress",
            "priority": "Medium",
            "due_date": tomorrow,
        },
        {
            "title": "Deploy staging",
            "status": "Completed",
            "priority": "Low",
            "due_date": next_week,
        },
        {
            "title": "Update README",
            "status": "Completed",
            "priority": "High",
            "due_date": yesterday,  # completed, so NOT overdue
        },
    ]

    for payload in tasks_to_create:
        r = client.post("/api/tasks", json=payload, headers=headers)
        assert r.status_code == 201

    # Search by title
    search_res = client.get("/api/tasks?search=login", headers=headers).json()
    assert len(search_res) == 1
    assert search_res[0]["title"] == "Fix login bug"

    # Filter by status
    completed_res = client.get("/api/tasks?status=Completed", headers=headers).json()
    assert len(completed_res) == 2

    # Filter by priority
    high_res = client.get("/api/tasks?priority=High", headers=headers).json()
    assert len(high_res) == 2

    # Overdue only
    overdue_res = client.get("/api/tasks?overdue_only=true", headers=headers).json()
    assert len(overdue_res) == 1
    assert overdue_res[0]["title"] == "Fix login bug"

    # Sort by due_date asc
    sorted_res = client.get(
        "/api/tasks?sort_by=due_date&sort_order=asc", headers=headers
    ).json()
    assert len(sorted_res) == 4
    assert sorted_res[0]["due_date"] is not None

    # Dashboard stats
    stats = client.get("/api/dashboard/stats", headers=headers).json()
    assert stats["total_tasks"] == 4
    assert stats["pending_tasks"] == 1
    assert stats["in_progress_tasks"] == 1
    assert stats["completed_tasks"] == 2
    assert stats["overdue_tasks"] == 1
    assert stats["completion_percentage"] == 50.0
    assert stats["priority_breakdown"] == {"low": 1, "medium": 1, "high": 2}
    assert len(stats["recent_tasks"]) == 4
    assert len(stats["upcoming_deadlines"]) == 1
    assert stats["upcoming_deadlines"][0]["title"] == "Design dashboard"
