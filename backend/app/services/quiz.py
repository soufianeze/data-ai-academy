"""Quiz : accès, correction automatique, validation du chapitre et déblocage du suivant."""

import math
import random
from datetime import timedelta

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.db import as_aware, utcnow
from app.models import Chapter, LessonCompletion, Quiz, QuizAttempt, User
from app.services import badges
from app.services.progression import Snapshot, compute_snapshot, ensure_progress, newly_unlocked_next, validate_chapter
from app.services.rules import ValidationRules


class QuizBlocked(Exception):
    pass


def effective_threshold(chapter: Chapter, rules: ValidationRules) -> int:
    return chapter.pass_threshold if chapter.pass_threshold is not None else rules.pass_threshold


def user_attempts(db: Session, user_id: int, quiz_id: int) -> list[QuizAttempt]:
    stmt = (
        select(QuizAttempt)
        .where(QuizAttempt.user_id == user_id, QuizAttempt.quiz_id == quiz_id)
        .order_by(desc(QuizAttempt.submitted_at), desc(QuizAttempt.id))
    )
    return list(db.scalars(stmt))


def quiz_access(db: Session, user: User, quiz: Quiz, snapshot: Snapshot) -> dict:
    """Indique si l'apprenant peut tenter le quiz, et sinon pourquoi."""
    rules = snapshot.rules
    state = snapshot.states.get(quiz.chapter_id)
    attempts = user_attempts(db, user.id, quiz.id)
    info: dict = {"can_attempt": True, "reason": None, "attempts_remaining": None, "attempts_used": len(attempts)}
    if user.is_admin:
        return info
    if state is None or not state.accessible:
        return {**info, "can_attempt": False, "reason": "Ce chapitre est encore verrouillé."}
    if quiz.kind != "final" or state.status == "validated":
        return info

    if rules.require_all_lessons and not state.lessons_complete:
        info.update(
            can_attempt=False,
            reason=f"Terminez d'abord toutes les leçons du chapitre ({state.lessons_done}/{state.lessons_total}).",
        )
    if rules.max_attempts:
        remaining = max(0, rules.max_attempts - len(attempts))
        info["attempts_remaining"] = remaining
        if remaining == 0 and info["can_attempt"]:
            info.update(
                can_attempt=False,
                reason="Nombre maximal de tentatives atteint. Contactez votre formateur pour un déblocage.",
            )
    if rules.cooldown_minutes and attempts and not attempts[0].passed and info["can_attempt"]:
        retry_at = as_aware(attempts[0].submitted_at) + timedelta(minutes=rules.cooldown_minutes)
        if utcnow() < retry_at:
            minutes = math.ceil((retry_at - utcnow()).total_seconds() / 60)
            info.update(can_attempt=False, reason=f"Nouvelle tentative possible dans {minutes} min.")
    return info


def play_payload(quiz: Quiz, shuffle: bool) -> list[dict]:
    """Questions sans les bonnes réponses (jamais envoyées au client avant correction)."""
    questions = []
    for q in quiz.questions:
        choices = [{"id": c.id, "text": c.text} for c in q.choices]
        if shuffle and q.type != "truefalse":
            random.shuffle(choices)
        questions.append({"id": q.id, "type": q.type, "prompt_md": q.prompt_md, "code": q.code, "choices": choices})
    if shuffle:
        random.shuffle(questions)
    return questions


def normalize_answers(quiz: Quiz, raw: dict) -> dict[str, list[int]]:
    valid = {q.id: {c.id for c in q.choices} for q in quiz.questions}
    normalized: dict[str, list[int]] = {}
    for key, values in (raw or {}).items():
        try:
            qid = int(key)
            ids = {int(v) for v in (values if isinstance(values, list) else [values])}
        except (TypeError, ValueError):
            continue
        if qid in valid:
            normalized[str(qid)] = sorted(ids & valid[qid])
    return normalized


def grade(quiz: Quiz, answers: dict[str, list[int]]) -> tuple[float, int, int, dict[str, bool]]:
    total_points = sum(q.points for q in quiz.questions) or 1
    points = correct = 0
    results: dict[str, bool] = {}
    for q in quiz.questions:
        expected = sorted(c.id for c in q.choices if c.is_correct)
        ok = bool(expected) and answers.get(str(q.id), []) == expected
        results[str(q.id)] = ok
        if ok:
            points += q.points
            correct += 1
    return round(100 * points / total_points, 1), correct, len(quiz.questions), results


def build_corrections(quiz: Quiz, answers: dict, results: dict, reveal: bool) -> list[dict]:
    lessons = {lesson.kind: lesson for lesson in quiz.chapter.lessons}
    corrections = []
    for q in quiz.questions:
        review = lessons.get(q.review_kind) if q.review_kind else None
        corrections.append(
            {
                "question_id": q.id,
                "type": q.type,
                "prompt_md": q.prompt_md,
                "code": q.code,
                "choices": [{"id": c.id, "text": c.text} for c in q.choices],
                "selected": answers.get(str(q.id), []),
                "is_correct": bool(results.get(str(q.id))),
                "correct_choice_ids": [c.id for c in q.choices if c.is_correct] if reveal else None,
                "explanation_md": q.explanation_md if reveal else None,
                "review_lesson": {"id": review.id, "title": review.title} if review else None,
            }
        )
    return corrections


def submit_attempt(db: Session, user: User, quiz: Quiz, raw_answers: dict, duration_seconds: int | None) -> dict:
    before = compute_snapshot(db, user)
    access = quiz_access(db, user, quiz, before)
    if not access["can_attempt"]:
        raise QuizBlocked(access["reason"])

    chapter = quiz.chapter
    threshold = effective_threshold(chapter, before.rules)
    answers = normalize_answers(quiz, raw_answers)
    score, correct, total, results = grade(quiz, answers)
    passed = score >= threshold

    attempt = QuizAttempt(
        user_id=user.id,
        quiz_id=quiz.id,
        chapter_id=chapter.id,
        score=score,
        passed=passed,
        threshold=threshold,
        correct_count=correct,
        total_count=total,
        answers=answers,
        results=results,
        duration_seconds=duration_seconds,
    )
    db.add(attempt)
    progress = ensure_progress(db, user.id, chapter.id)
    new_badges: list[dict] = []
    chapter_validated = False

    if quiz.kind == "final":
        progress.attempts_count = (progress.attempts_count or 0) + 1
        progress.best_score = max(progress.best_score or 0.0, score)
        if passed:
            new_badges += badges.after_final_quiz(db, user.id, quiz.id, score, passed)
            chapter_validated = validate_chapter(db, user.id, chapter.id, score)
    else:
        # Le quiz formatif terminé coche automatiquement la leçon « Quiz de validation ».
        lesson = next((les for les in chapter.lessons if les.kind == "quiz"), None)
        if lesson and not db.scalar(
            select(LessonCompletion.id).where(LessonCompletion.user_id == user.id, LessonCompletion.lesson_id == lesson.id)
        ):
            db.add(LessonCompletion(user_id=user.id, lesson_id=lesson.id))
    db.flush()

    next_unlocked = None
    if chapter_validated:
        after = compute_snapshot(db, user)
        next_ch = newly_unlocked_next(before, after, chapter.id)
        if next_ch:
            next_unlocked = {"id": next_ch.id, "title": next_ch.title, "status": after.states[next_ch.id].status}
        new_badges += badges.after_validation(db, user.id, after)
    db.commit()

    reveal = quiz.kind != "final" or passed or before.rules.reveal_answers_on_fail
    if quiz.kind != "final":
        message = "Quiz formatif terminé : consultez la correction détaillée."
    elif passed:
        message = f"Bravo ! Chapitre validé avec {score:g} % (seuil : {threshold} %)."
    else:
        message = f"Score de {score:g} % : il faut au moins {threshold} %. Revoyez les sections indiquées puis réessayez."

    return {
        "attempt_id": attempt.id,
        "quiz_kind": quiz.kind,
        "score": score,
        "passed": passed,
        "threshold": threshold,
        "correct_count": correct,
        "total_count": total,
        "revealed": reveal,
        "corrections": build_corrections(quiz, answers, results, reveal),
        "chapter_validated": chapter_validated,
        "next_chapter": next_unlocked,
        "new_badges": new_badges,
        "message": message,
        "submitted_at": attempt.submitted_at,
    }
