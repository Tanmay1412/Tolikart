from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException
from sqlalchemy import select

from app.auth import get_admin_user
from app.models import LoginSession, User

ACCOUNT = {"name": "Asha", "email": "asha@example.com", "password": "correct horse"}
LOGIN = {"email": ACCOUNT["email"], "password": ACCOUNT["password"]}


@pytest.fixture
def account(client):
    """A signed-up user, who is also logged in."""
    response = client.post("/api/auth/signup", json=ACCOUNT)
    assert response.status_code == 201
    return response


def test_signup_logs_in(client, account):
    assert account.json() == {
        "id": 1,
        "name": "Asha",
        "email": "asha@example.com",
        "isAdmin": False,
    }
    assert client.get("/api/auth/me").json() == account.json()


def test_cookie_is_protected(account):
    cookie = account.headers["set-cookie"].lower()

    assert "httponly" in cookie
    assert "samesite=lax" in cookie


def test_secrets_are_not_stored_as_text(client, account, db):
    user = db.scalar(select(User))
    session = db.scalar(select(LoginSession))

    assert ACCOUNT["password"] not in user.password_hash
    assert session.token_hash != client.cookies["tolikart_session"]


def test_signup_cannot_make_an_admin(client):
    response = client.post(
        "/api/auth/signup", json={**ACCOUNT, "isAdmin": True, "is_admin": True}
    )

    assert response.json()["isAdmin"] is False


def test_same_email_only_once(client, account):
    response = client.post(
        "/api/auth/signup", json={**ACCOUNT, "email": " ASHA@Example.com "}
    )

    assert response.status_code == 409


@pytest.mark.parametrize(
    "change", [{"name": "  "}, {"email": "not-an-email"}, {"password": "short"}]
)
def test_signup_rejects_bad_input(client, change):
    response = client.post("/api/auth/signup", json={**ACCOUNT, **change})

    assert response.status_code == 422


def test_login_ignores_email_case(client, account):
    client.cookies.clear()
    response = client.post(
        "/api/auth/login", json={**LOGIN, "email": "Asha@Example.com"}
    )

    assert response.status_code == 200
    assert client.get("/api/auth/me").status_code == 200


@pytest.mark.parametrize(
    "change", [{"password": "wrong password"}, {"email": "nobody@example.com"}]
)
def test_login_mistakes_look_the_same(client, account, change):
    client.cookies.clear()
    response = client.post("/api/auth/login", json={**LOGIN, **change})

    assert response.status_code == 401
    assert response.json() == {"detail": "Wrong email or password"}


def test_me_is_null_when_nobody_is_logged_in(client):
    response = client.get("/api/auth/me")

    # Not an error, so the browser console stays clean.
    assert (response.status_code, response.json()) == (200, None)


def test_logout_ends_the_session(client, account):
    token = client.cookies["tolikart_session"]
    assert client.post("/api/auth/logout").status_code == 204
    assert "tolikart_session" not in client.cookies

    # Even a saved copy of the cookie no longer works.
    client.cookies.set("tolikart_session", token)
    assert client.get("/api/auth/me").json() is None
    assert client.get("/api/orders").status_code == 401


def test_expired_session_is_rejected(client, account, db):
    session = db.scalar(select(LoginSession))
    session.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()

    assert client.get("/api/auth/me").json() is None
    assert client.get("/api/orders").status_code == 401


def test_only_admins_pass_the_admin_check():
    admin = User(is_admin=True)
    assert get_admin_user(admin) is admin

    with pytest.raises(HTTPException) as error:
        get_admin_user(User(is_admin=False))
    assert error.value.status_code == 403
