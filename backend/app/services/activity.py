"""Suivi du temps de formation (pulsations envoyées par le lecteur de chapitre)."""

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ActivityDay, User
from app.services import badges
from app.services.progression import ensure_progress

MAX_HEARTBEAT_SECONDS = 120


def record_time(db: Session, user: User, chapter_id: int, seconds: int) -> tuple[int, list[dict]]:
    seconds = max(0, min(int(seconds), MAX_HEARTBEAT_SECONDS))
    progress = ensure_progress(db, user.id, chapter_id)
    progress.time_spent_seconds = (progress.time_spent_seconds or 0) + seconds
    today = date.today()
    day = db.scalar(select(ActivityDay).where(ActivityDay.user_id == user.id, ActivityDay.day == today))
    if day is None:
        day = ActivityDay(user_id=user.id, day=today, seconds=0)
        db.add(day)
    day.seconds = (day.seconds or 0) + seconds
    db.flush()
    new_badges = badges.after_activity(db, user.id)
    db.commit()
    return progress.time_spent_seconds, new_badges


def activity_series(db: Session, user_ids: list[int] | None, days: int = 14) -> list[dict]:
    start = date.today() - timedelta(days=days - 1)
    stmt = select(ActivityDay.day, ActivityDay.seconds).where(ActivityDay.day >= start)
    if user_ids is not None:
        stmt = stmt.where(ActivityDay.user_id.in_(user_ids))
    totals: dict[date, int] = {}
    for day, seconds in db.execute(stmt):
        totals[day] = totals.get(day, 0) + seconds
    return [
        {"date": (start + timedelta(days=i)).isoformat(), "minutes": round(totals.get(start + timedelta(days=i), 0) / 60)}
        for i in range(days)
    ]
