"""Système de badges et de récompenses."""

from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import ActivityDay, ExerciseProgress, LessonCompletion, Module, QuizAttempt, Submission, UserBadge
from app.services.progression import Snapshot

STATIC_BADGES: dict[str, dict] = {
    "premiers-pas": {"title": "Premiers pas", "description": "Terminer sa première leçon", "icon": "footprints"},
    "premier-chapitre": {"title": "Cap franchi", "description": "Valider son premier chapitre", "icon": "flag"},
    "sans-faute": {"title": "Sans faute", "description": "Obtenir 100 % à une évaluation finale", "icon": "target"},
    "perseverance": {
        "title": "Persévérance",
        "description": "Réussir une évaluation après un premier échec",
        "icon": "mountain",
    },
    "regularite": {"title": "Régularité", "description": "Apprendre 3 jours consécutifs", "icon": "flame"},
    "codeur": {"title": "Codeur", "description": "Réussir 5 exercices dans l'éditeur Python", "icon": "terminal"},
    "batisseur": {"title": "Bâtisseur", "description": "Soumettre son premier projet", "icon": "hammer"},
}
DIPLOMA = {"title": "Diplômé", "description": "Valider l'intégralité du bootcamp", "icon": "graduation-cap"}


def module_badge_code(module_order: int) -> str:
    return f"module-{module_order}"


def badge_catalog(modules: list[Module]) -> list[dict]:
    catalog = [{"code": code, **meta} for code, meta in STATIC_BADGES.items()]
    for module in modules:
        catalog.append(
            {
                "code": module_badge_code(module.order),
                "title": f"Module {module.order} terminé",
                "description": module.title,
                "icon": module.icon or "award",
            }
        )
    catalog.append({"code": "diplome", **DIPLOMA})
    return catalog


def earned_codes(db: Session, user_id: int) -> dict[str, object]:
    return {b.code: b.awarded_at for b in db.scalars(select(UserBadge).where(UserBadge.user_id == user_id))}


def award(db: Session, user_id: int, code: str, catalog: list[dict] | None = None) -> dict | None:
    exists = db.scalar(select(UserBadge.id).where(UserBadge.user_id == user_id, UserBadge.code == code))
    if exists:
        return None
    db.add(UserBadge(user_id=user_id, code=code))
    db.flush()
    meta = next((b for b in (catalog or []) if b["code"] == code), None) or STATIC_BADGES.get(code) or {"title": code}
    return {"code": code, **meta}


def after_lesson(db: Session, user_id: int) -> list[dict]:
    count = db.scalar(select(func.count(LessonCompletion.id)).where(LessonCompletion.user_id == user_id)) or 0
    return [b for b in [award(db, user_id, "premiers-pas")] if b] if count >= 1 else []


def after_validation(db: Session, user_id: int, snapshot: Snapshot) -> list[dict]:
    catalog = badge_catalog(snapshot.modules)
    new: list[dict] = []
    if snapshot.validated_count >= 1:
        new.append(award(db, user_id, "premier-chapitre", catalog))
    for module in snapshot.modules:
        if snapshot.module_status(module.id) == "completed":
            new.append(award(db, user_id, module_badge_code(module.order), catalog))
    if snapshot.total and snapshot.validated_count == snapshot.total:
        new.append(award(db, user_id, "diplome", catalog))
    return [b for b in new if b]


def after_final_quiz(db: Session, user_id: int, quiz_id: int, score: float, passed: bool) -> list[dict]:
    new: list[dict] = []
    if passed and score >= 100:
        new.append(award(db, user_id, "sans-faute"))
    if passed:
        failures = db.scalar(
            select(func.count(QuizAttempt.id)).where(
                QuizAttempt.user_id == user_id, QuizAttempt.quiz_id == quiz_id, QuizAttempt.passed.is_(False)
            )
        )
        if failures:
            new.append(award(db, user_id, "perseverance"))
    return [b for b in new if b]


def after_exercise(db: Session, user_id: int) -> list[dict]:
    passed = db.scalar(
        select(func.count(ExerciseProgress.id)).where(
            ExerciseProgress.user_id == user_id, ExerciseProgress.passed.is_(True)
        )
    )
    return [b for b in [award(db, user_id, "codeur")] if b] if (passed or 0) >= 5 else []


def after_submission(db: Session, user_id: int) -> list[dict]:
    count = db.scalar(select(func.count(Submission.id)).where(Submission.user_id == user_id)) or 0
    return [b for b in [award(db, user_id, "batisseur")] if b] if count >= 1 else []


def current_streak(db: Session, user_id: int, today: date | None = None) -> int:
    today = today or date.today()
    days = set(
        db.scalars(
            select(ActivityDay.day).where(ActivityDay.user_id == user_id, ActivityDay.day >= today - timedelta(days=60))
        )
    )
    cursor = today if today in days else today - timedelta(days=1)
    streak = 0
    while cursor in days:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def after_activity(db: Session, user_id: int) -> list[dict]:
    return [b for b in [award(db, user_id, "regularite")] if b] if current_streak(db, user_id) >= 3 else []
