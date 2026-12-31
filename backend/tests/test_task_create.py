"""API tests for POST /api/tasks ownership, with an in-memory SQLite database."""
from __future__ import annotations

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth.utils import (
    create_access_token,
    create_refresh_token,
    hash_password,
)
from app.database import Base, get_db
from app.main import app
from app.models import Task, User


@pytest.fixture()
def session_factory():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(bind=engine)
    return sessionmaker(bind=engine, autoflush=False)


@pytest.fixture()
def client(session_factory):
    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def db(session_factory):
    with session_factory() as session:
        yield session


def _add_user(db: Session, email: str, active: bool = True) -> User:
    user = User(
        username=email,
        email=email,
        hashed_password=hash_password("password123"),
        is_active=active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _token_for(user: User) -> str:
    return create_access_token(data={"sub": str(user.id)})


def _assert_envelope_401(response) -> None:
    assert response.status_code == 401
    body = response.json()
    assert set(body) == {"message", "status", "data"}
    assert isinstance(body["message"], str) and body["message"]
    assert body["status"] == 401
    assert body["data"] == []


# --- Criteria 1 and 2 ---


def test_create_sets_owner_from_token_and_returns_201(client, db) -> None:
    _add_user(db, "other@example.com")
    user = _add_user(db, "owner@example.com")

    response = client.post(
        "/api/tasks", json={"title": "x"}, headers=_bearer(_token_for(user))
    )

    assert response.status_code == 201
    stored = db.query(Task).one()
    assert stored.owner_id == user.id
    assert stored.title == "x"


def test_create_response_shape_has_no_owner_id(client, db) -> None:
    user = _add_user(db, "owner@example.com")

    response = client.post(
        "/api/tasks", json={"title": "x"}, headers=_bearer(_token_for(user))
    )

    body = response.json()
    assert set(body) == {
        "id", "title", "description", "status", "created_at", "updated_at"
    }
    assert body["status"] == "todo"
    assert body["description"] == ""
    assert "owner_id" not in body


# --- Criterion 3 ---


def test_owner_id_in_body_is_ignored(client, db) -> None:
    other = _add_user(db, "other@example.com")
    user = _add_user(db, "owner@example.com")

    response = client.post(
        "/api/tasks",
        json={"title": "x", "owner_id": other.id},
        headers=_bearer(_token_for(user)),
    )

    assert response.status_code == 201
    assert db.query(Task).one().owner_id == user.id


# --- Criteria 4 to 6: 401 and no row created ---


def test_missing_authorization_header_returns_401(client, db) -> None:
    _add_user(db, "owner@example.com")
    response = client.post("/api/tasks", json={"title": "x"})
    _assert_envelope_401(response)
    assert db.query(Task).count() == 0


def test_non_bearer_scheme_returns_401(client, db) -> None:
    user = _add_user(db, "owner@example.com")
    response = client.post(
        "/api/tasks",
        json={"title": "x"},
        headers={"Authorization": f"Basic {_token_for(user)}"},
    )
    _assert_envelope_401(response)
    assert db.query(Task).count() == 0


def test_malformed_token_returns_401(client, db) -> None:
    response = client.post(
        "/api/tasks", json={"title": "x"}, headers=_bearer("not-a-jwt")
    )
    _assert_envelope_401(response)
    assert db.query(Task).count() == 0


def test_expired_token_returns_401(client, db) -> None:
    user = _add_user(db, "owner@example.com")
    token = create_access_token(
        data={"sub": str(user.id)}, expires_delta=timedelta(seconds=-5)
    )
    response = client.post("/api/tasks", json={"title": "x"}, headers=_bearer(token))
    _assert_envelope_401(response)
    assert db.query(Task).count() == 0


def test_refresh_token_returns_401(client, db) -> None:
    user = _add_user(db, "owner@example.com")
    token = create_refresh_token(data={"sub": str(user.id)})
    response = client.post("/api/tasks", json={"title": "x"}, headers=_bearer(token))
    _assert_envelope_401(response)
    assert db.query(Task).count() == 0


@pytest.mark.parametrize("claims", [{}, {"sub": "abc"}, {"sub": 5}])
def test_token_with_missing_or_bad_sub_returns_401(client, db, claims) -> None:
    _add_user(db, "owner@example.com")
    token = create_access_token(data=claims)
    response = client.post("/api/tasks", json={"title": "x"}, headers=_bearer(token))
    _assert_envelope_401(response)
    assert db.query(Task).count() == 0


def test_token_for_unknown_user_returns_401(client, db) -> None:
    token = create_access_token(data={"sub": "9999"})
    response = client.post("/api/tasks", json={"title": "x"}, headers=_bearer(token))
    _assert_envelope_401(response)
    assert db.query(Task).count() == 0


def test_token_for_inactive_user_returns_401(client, db) -> None:
    user = _add_user(db, "gone@example.com", active=False)
    response = client.post(
        "/api/tasks", json={"title": "x"}, headers=_bearer(_token_for(user))
    )
    _assert_envelope_401(response)
    assert db.query(Task).count() == 0


def test_missing_title_still_returns_422_envelope(client, db) -> None:
    user = _add_user(db, "owner@example.com")
    response = client.post("/api/tasks", json={}, headers=_bearer(_token_for(user)))
    assert response.status_code == 422
    assert response.json()["status"] == 422
    assert db.query(Task).count() == 0


# --- Criterion 7: other verbs need no token ---


def test_get_put_delete_work_without_a_token(client, db) -> None:
    user = _add_user(db, "owner@example.com")
    created = client.post(
        "/api/tasks", json={"title": "x"}, headers=_bearer(_token_for(user))
    ).json()
    url = f"/api/tasks/{created['id']}"

    assert [t["id"] for t in client.get("/api/tasks").json()] == [created["id"]]
    assert client.get(url).status_code == 200

    updated = client.put(url, json={"status": "done"})
    assert updated.status_code == 200
    assert updated.json()["status"] == "done"
    assert updated.json()["title"] == "x"

    deleted = client.delete(url)
    assert deleted.status_code == 204
    assert deleted.content == b""
    assert client.get(url).status_code == 404
