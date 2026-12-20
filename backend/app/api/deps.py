"""Dépendances communes : utilisateur courant, rôle administrateur, limitation de débit."""

import time
from collections import defaultdict, deque
from datetime import timedelta

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import decode_token
from app.db import as_aware, get_db, utcnow
from app.models import AuditLog, User


def _token_from_request(request: Request) -> str | None:
    header = request.headers.get("Authorization", "")
    if header.lower().startswith("bearer "):
        return header[7:].strip()
    return request.cookies.get(get_settings().COOKIE_NAME)


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = _token_from_request(request)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Authentification requise.")
    payload = decode_token(token)
    if not payload or not str(payload.get("sub", "")).isdigit():
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expirée ou invalide. Reconnectez-vous.")
    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Compte introuvable ou désactivé.")
    now = utcnow()
    if user.last_seen_at is None or as_aware(user.last_seen_at) < now - timedelta(minutes=5):
        user.last_seen_at = now
        db.commit()
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès réservé aux administrateurs.")
    return user


class RateLimiter:
    """Fenêtre glissante en mémoire (par processus). En production multi-instance : utiliser Redis."""

    def __init__(self, window_seconds: int = 300):
        self.window = window_seconds
        self.hits: dict[str, deque] = defaultdict(deque)

    def check(self, key: str, limit: int) -> None:
        now = time.monotonic()
        bucket = self.hits[key]
        while bucket and now - bucket[0] > self.window:
            bucket.popleft()
        if len(bucket) >= limit:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS, "Trop de tentatives de connexion. Réessayez dans quelques minutes."
            )
        bucket.append(now)

    def reset(self, key: str) -> None:
        self.hits.pop(key, None)


login_limiter = RateLimiter()


def audit(db: Session, actor: User | None, action: str, target_user_id: int | None = None, **payload) -> None:
    db.add(AuditLog(actor_id=actor.id if actor else None, action=action, target_user_id=target_user_id, payload=payload))
