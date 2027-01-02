"""Sign up, login, logout, and finding out who is making a request."""

from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import LoginSession, User
from app.schemas import LoginIn, SignupIn, UserOut
from app.security import (
    DUMMY_HASH,
    hash_password,
    hash_token,
    new_token,
    verify_password,
)

COOKIE_NAME = "tolikart_session"
SESSION_LENGTH = timedelta(days=7)

router = APIRouter(prefix="/api/auth")

DbSession = Annotated[Session, Depends(get_db)]
SessionToken = Annotated[str | None, Cookie(alias=COOKIE_NAME)]


def get_visitor(db: DbSession, token: SessionToken = None) -> User | None:
    """Returns the logged-in user, or None if nobody is logged in."""
    if not token:
        return None
    return db.scalar(
        select(User)
        .join(LoginSession)
        .where(
            LoginSession.token_hash == hash_token(token),
            LoginSession.expires_at > datetime.now(timezone.utc),
        )
    )


Visitor = Annotated[User | None, Depends(get_visitor)]


def get_current_user(user: Visitor) -> User:
    """Returns the logged-in user, or answers 401."""
    if user is None:
        raise HTTPException(status_code=401, detail="Please log in")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_admin_user(user: CurrentUser) -> User:
    """Returns the logged-in user if they are an admin, or answers 403."""
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admins only")
    return user


def start_session(db: Session, response: Response, user: User) -> None:
    """Saves a new login and gives the browser its cookie."""
    now = datetime.now(timezone.utc)
    # Tidy up this user's old logins.
    db.execute(
        delete(LoginSession).where(
            LoginSession.user_id == user.id, LoginSession.expires_at <= now
        )
    )

    token = new_token()
    db.add(
        LoginSession(
            token_hash=hash_token(token),
            user_id=user.id,
            expires_at=now + SESSION_LENGTH,
        )
    )
    db.commit()

    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=int(SESSION_LENGTH.total_seconds()),
        httponly=True,  # JavaScript can't read it
        secure=settings.on_render,  # HTTPS only on the live site
        samesite="lax",  # other websites can't make requests with it
    )


@router.post("/signup", status_code=201)
def signup(data: SignupIn, db: DbSession, response: Response) -> UserOut:
    """Creates an account and logs in. New accounts are never admins."""
    user = User(
        name=data.name, email=data.email, password_hash=hash_password(data.password)
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        # The database allows each email once, even if two requests race.
        db.rollback()
        raise HTTPException(
            status_code=409, detail="An account with this email already exists"
        )

    start_session(db, response, user)
    return UserOut.model_validate(user)


@router.post("/login")
def login(data: LoginIn, db: DbSession, response: Response) -> UserOut:
    """Logs in with an email and password."""
    user = db.scalar(select(User).where(User.email == data.email))
    stored_hash = user.password_hash if user else DUMMY_HASH

    # The same message for both mistakes, so it doesn't reveal who has an account.
    if not verify_password(data.password, stored_hash) or user is None:
        raise HTTPException(status_code=401, detail="Wrong email or password")

    start_session(db, response, user)
    return UserOut.model_validate(user)


@router.post("/logout", status_code=204)
def logout(db: DbSession, response: Response, token: SessionToken = None) -> None:
    """Ends this login. Does nothing if nobody is logged in."""
    if token:
        db.execute(
            delete(LoginSession).where(LoginSession.token_hash == hash_token(token))
        )
        db.commit()
    response.delete_cookie(COOKIE_NAME)


@router.get("/me")
def me(user: Visitor) -> UserOut | None:
    """Returns the logged-in user, or null.

    Every page asks this. Being logged out is normal, so it isn't an error.
    """
    return None if user is None else UserOut.model_validate(user)
