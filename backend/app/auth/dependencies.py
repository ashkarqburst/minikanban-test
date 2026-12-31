from __future__ import annotations

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy.orm import Session

from ..database import get_db
from ..exceptions import AppException
from ..models.user import User
from .utils import verify_token

_bearer = HTTPBearer(auto_error=False)

_INVALID = "Invalid or expired token"


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    """Return the active user for the Bearer access token, or raise 401."""
    if credentials is None:
        raise AppException(message="Not authenticated", status_code=401)

    try:
        payload = verify_token(credentials.credentials)
    except JWTError:
        raise AppException(message=_INVALID, status_code=401)

    sub = payload.get("sub")
    if payload.get("type") == "refresh" or not isinstance(sub, str):
        raise AppException(message=_INVALID, status_code=401)
    try:
        user_id = int(sub)
    except ValueError:
        raise AppException(message=_INVALID, status_code=401)

    user = db.query(User).filter(User.id == user_id).first()
    if user is None or not user.is_active:
        raise AppException(message=_INVALID, status_code=401)
    return user
