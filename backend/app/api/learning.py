"""Suivi des leçons, du temps passé et des exercices."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.serializers import state_dict
from app.db import get_db, utcnow
from app.models import Chapter, Exercise, ExerciseProgress, Lesson, LessonCompletion, User
from app.schemas.learning import ExerciseAttemptIn, HeartbeatIn
from app.services import badges
from app.services.activity import record_time
from app.services.progression import compute_snapshot, ensure_progress, newly_unlocked_next, validate_chapter

router = APIRouter(tags=["Apprentissage"])


def _check_access(db: Session, user: User, chapter_id: int):
    snapshot = compute_snapshot(db, user)
    state = snapshot.states.get(chapter_id)
    if not user.is_admin and not (state and state.accessible):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ce chapitre est verrouillé.")
    return snapshot


@router.post("/lessons/{lesson_id}/complete")
def complete_lesson(lesson_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Leçon introuvable.")
    if lesson.kind == "evaluation":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "L'évaluation finale se valide en réussissant le quiz.")
    chapter = lesson.chapter
    before = _check_access(db, user, chapter.id)

    new_badges: list[dict] = []
    exists = db.scalar(
        select(LessonCompletion.id).where(LessonCompletion.user_id == user.id, LessonCompletion.lesson_id == lesson.id)
    )
    if not exists:
        db.add(LessonCompletion(user_id=user.id, lesson_id=lesson.id))
        ensure_progress(db, user.id, chapter.id)
        db.flush()
        new_badges += badges.after_lesson(db, user.id)

    after = compute_snapshot(db, user)
    state = after.states[chapter.id]
    chapter_validated, next_chapter = False, None
    # Chapitre sans évaluation finale : il est validé dès que toutes les leçons sont terminées.
    if chapter.final_quiz is None and state.lessons_total > 0 and state.lessons_complete and state.status != "validated":
        chapter_validated = validate_chapter(db, user.id, chapter.id, None)
        after = compute_snapshot(db, user)
        nxt = newly_unlocked_next(before, after, chapter.id)
        if nxt:
            next_chapter = {"id": nxt.id, "title": nxt.title, "status": after.states[nxt.id].status}
        new_badges += badges.after_validation(db, user.id, after)
    db.commit()
    return {
        "lesson_id": lesson.id,
        "completed": True,
        "state": state_dict(after.states[chapter.id]),
        "chapter_validated": chapter_validated,
        "next_chapter": next_chapter,
        "new_badges": new_badges,
    }


@router.delete("/lessons/{lesson_id}/complete")
def uncomplete_lesson(lesson_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Leçon introuvable.")
    completion = db.scalar(
        select(LessonCompletion).where(LessonCompletion.user_id == user.id, LessonCompletion.lesson_id == lesson.id)
    )
    if completion:
        db.delete(completion)
        db.commit()
    snapshot = compute_snapshot(db, user)
    return {"lesson_id": lesson.id, "completed": False, "state": state_dict(snapshot.states.get(lesson.chapter_id))}


@router.post("/progress/heartbeat")
def heartbeat(data: HeartbeatIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    if db.get(Chapter, data.chapter_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Chapitre introuvable.")
    total, new_badges = record_time(db, user, data.chapter_id, data.seconds)
    return {"chapter_time_seconds": total, "new_badges": new_badges}


@router.post("/exercises/{exercise_id}/attempts")
def exercise_attempt(
    exercise_id: int, data: ExerciseAttemptIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    exercise = db.get(Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Exercice introuvable.")
    _check_access(db, user, exercise.chapter_id)
    progress = db.scalar(
        select(ExerciseProgress).where(ExerciseProgress.user_id == user.id, ExerciseProgress.exercise_id == exercise.id)
    )
    if progress is None:
        progress = ExerciseProgress(user_id=user.id, exercise_id=exercise.id, attempts=0)
        db.add(progress)
    progress.attempts = (progress.attempts or 0) + 1
    progress.last_code = data.code
    if data.passed and not progress.passed:
        progress.passed = True
        progress.passed_at = utcnow()
    db.flush()
    new_badges = badges.after_exercise(db, user.id)
    db.commit()
    return {"attempts": progress.attempts, "passed": progress.passed, "new_badges": new_badges}
