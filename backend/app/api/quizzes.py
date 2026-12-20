from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import Quiz, QuizAttempt, User
from app.schemas.learning import QuizSubmitIn
from app.services.progression import compute_snapshot
from app.services.quiz import (
    QuizBlocked,
    build_corrections,
    effective_threshold,
    play_payload,
    quiz_access,
    submit_attempt,
    user_attempts,
)

router = APIRouter(prefix="/quizzes", tags=["Quiz"])


def _get_quiz(db: Session, user: User, quiz_id: int):
    quiz = db.get(Quiz, quiz_id)
    if quiz is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Quiz introuvable.")
    snapshot = compute_snapshot(db, user)
    state = snapshot.states.get(quiz.chapter_id)
    if not user.is_admin and not (state and state.accessible):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ce chapitre est verrouillé.")
    return quiz, snapshot, state


@router.get("/{quiz_id}")
def get_quiz(quiz_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    quiz, snapshot, state = _get_quiz(db, user, quiz_id)
    rules = snapshot.rules
    attempts = user_attempts(db, user.id, quiz.id)
    return {
        "id": quiz.id,
        "kind": quiz.kind,
        "title": quiz.title,
        "description": quiz.description,
        "chapter_id": quiz.chapter_id,
        "chapter_title": quiz.chapter.title,
        "threshold": effective_threshold(quiz.chapter, rules),
        "questions": play_payload(quiz, shuffle=rules.shuffle_questions),
        "chapter_validated": bool(state and state.status == "validated"),
        "rules": {
            "require_all_lessons": rules.require_all_lessons,
            "max_attempts": rules.max_attempts,
            "cooldown_minutes": rules.cooldown_minutes,
            "reveal_answers_on_fail": rules.reveal_answers_on_fail,
        },
        "attempts": [
            {
                "id": a.id,
                "score": a.score,
                "passed": a.passed,
                "correct_count": a.correct_count,
                "total_count": a.total_count,
                "submitted_at": a.submitted_at,
            }
            for a in attempts
        ],
        "best_score": max((a.score for a in attempts), default=None),
        **quiz_access(db, user, quiz, snapshot),
    }


@router.post("/{quiz_id}/attempts")
def submit(
    quiz_id: int, data: QuizSubmitIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    quiz, _, _ = _get_quiz(db, user, quiz_id)
    try:
        return submit_attempt(db, user, quiz, data.answers, data.duration_seconds)
    except QuizBlocked as exc:
        raise HTTPException(status.HTTP_403_FORBIDDEN, str(exc)) from exc


@router.get("/{quiz_id}/attempts/{attempt_id}")
def attempt_detail(
    quiz_id: int, attempt_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    quiz, snapshot, state = _get_quiz(db, user, quiz_id)
    attempt = db.get(QuizAttempt, attempt_id)
    if attempt is None or attempt.quiz_id != quiz.id or (attempt.user_id != user.id and not user.is_admin):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Tentative introuvable.")
    reveal = (
        quiz.kind != "final"
        or attempt.passed
        or snapshot.rules.reveal_answers_on_fail
        or bool(state and state.status == "validated")
    )
    return {
        "attempt_id": attempt.id,
        "quiz_kind": quiz.kind,
        "score": attempt.score,
        "passed": attempt.passed,
        "threshold": attempt.threshold,
        "correct_count": attempt.correct_count,
        "total_count": attempt.total_count,
        "revealed": reveal,
        "submitted_at": attempt.submitted_at,
        "corrections": build_corrections(quiz, attempt.answers or {}, attempt.results or {}, reveal),
    }
