"""Mise en forme des réponses JSON partagée entre les routes."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Chapter,
    ExerciseProgress,
    LessonCompletion,
    Module,
    QuizAttempt,
    Submission,
    User,
)
from app.services.progression import ChapterState, Snapshot
from app.services.quiz import effective_threshold


def state_dict(state: ChapterState | None) -> dict:
    if state is None:
        return {"status": "locked", "lessons_total": 0, "lessons_done": 0, "progress_pct": 0}
    return {
        "status": state.status,
        "lessons_total": state.lessons_total,
        "lessons_done": state.lessons_done,
        "progress_pct": state.progress_pct,
        "best_score": state.best_score,
        "validation_score": state.validation_score,
        "validated_at": state.validated_at,
        "attempts": state.attempts,
        "manually_unlocked": state.manually_unlocked,
        "time_spent_seconds": state.time_spent_seconds,
    }


def chapter_nav(chapter: Chapter | None, snapshot: Snapshot) -> dict | None:
    if chapter is None:
        return None
    return {
        "id": chapter.id,
        "slug": chapter.slug,
        "order": chapter.order,
        "module_id": chapter.module_id,
        "title": chapter.title,
        "duration_minutes": chapter.duration_minutes,
        **state_dict(snapshot.states.get(chapter.id)),
    }


def module_summary(module: Module, snapshot: Snapshot, with_chapters: bool = True) -> dict:
    validated, total = snapshot.module_counts(module.id)
    data = {
        "id": module.id,
        "slug": module.slug,
        "order": module.order,
        "week": module.week,
        "title": module.title,
        "icon": module.icon,
        "color": module.color,
        "duration_hours": module.duration_hours,
        "description_md": module.description_md,
        "objectives": module.objectives,
        "skills": module.skills,
        "chapters_total": total,
        "chapters_validated": validated,
        "progress_pct": round(100 * validated / total) if total else 0,
        "status": snapshot.module_status(module.id),
    }
    if with_chapters:
        data["chapters"] = [chapter_nav(c, snapshot) for c in sorted(module.chapters, key=lambda c: c.order)]
    return data


def submission_dict(sub: Submission | None) -> dict | None:
    if sub is None:
        return None
    return {
        "id": sub.id,
        "repo_url": sub.repo_url,
        "demo_url": sub.demo_url,
        "notes": sub.notes,
        "status": sub.status,
        "grade": sub.grade,
        "feedback": sub.feedback,
        "submitted_at": sub.submitted_at,
        "reviewed_at": sub.reviewed_at,
    }


def assignment_dict(assignment, submission: Submission | None = None, include_solution: bool = False) -> dict:
    data = {
        "id": assignment.id,
        "kind": assignment.kind,
        "title": assignment.title,
        "chapter_id": assignment.chapter_id,
        "module_id": assignment.module_id,
        "context_md": assignment.context_md,
        "objectives": assignment.objectives,
        "steps": assignment.steps,
        "deliverables": assignment.deliverables,
        "criteria": assignment.criteria,
        "dataset_url": assignment.dataset_url,
        "dataset_name": assignment.dataset_name,
        "estimated_hours": assignment.estimated_hours,
        "has_solution": bool(assignment.solution_md),
        "submission": submission_dict(submission),
    }
    if include_solution:
        data["solution_md"] = assignment.solution_md
    return data


def video_dict(video) -> dict:
    return {
        "id": video.id,
        "title": video.title,
        "source": video.source,
        "url": video.url,
        "youtube_id": video.youtube_id,
        "channel": video.channel,
        "duration_label": video.duration_label,
        "language": video.language,
        "description": video.description,
        "verified_at": video.verified_at,
    }


def chapter_detail(db: Session, user: User, chapter: Chapter, snapshot: Snapshot) -> dict:
    state = snapshot.states.get(chapter.id)
    if user.is_admin or (state and state.accessible):
        access = "full"
    elif state and state.status == "coming_soon":
        access = "coming_soon"
    else:
        access = "locked"
    prev_ch, next_ch = snapshot.neighbors(chapter.id)
    threshold = effective_threshold(chapter, snapshot.rules)
    module = chapter.module
    data = {
        "id": chapter.id,
        "slug": chapter.slug,
        "order": chapter.order,
        "title": chapter.title,
        "summary": chapter.summary,
        "objectives": chapter.objectives,
        "duration_minutes": chapter.duration_minutes,
        "publication": chapter.status,
        "module": {"id": module.id, "title": module.title, "order": module.order, "week": module.week,
                   "color": module.color, "icon": module.icon},
        "access": access,
        "state": state_dict(state),
        "threshold": threshold,
        "has_final_quiz": chapter.final_quiz is not None,
        "prev": chapter_nav(prev_ch, snapshot),
        "next": chapter_nav(next_ch, snapshot),
    }
    if access != "full":
        if access == "locked" and prev_ch is not None:
            data["unlock_hint"] = (
                f"Validez le chapitre « {prev_ch.title} » (leçons terminées et évaluation finale "
                f"réussie avec au moins {effective_threshold(prev_ch, snapshot.rules)} %) pour débloquer celui-ci."
            )
        if access == "locked":
            # Chapitre où l'apprenant peut reprendre : le précédent peut lui-même être verrouillé.
            resume = snapshot.next_chapter()
            data["resume"] = chapter_nav(resume, snapshot) if resume is not None and resume.id != chapter.id else None
        elif access == "coming_soon":
            data["unlock_hint"] = "Ce chapitre est débloqué : son contenu détaillé est en cours de publication."
        return data

    lesson_ids = [lesson.id for lesson in chapter.lessons]
    completed = set(
        db.scalars(
            select(LessonCompletion.lesson_id).where(
                LessonCompletion.user_id == user.id, LessonCompletion.lesson_id.in_(lesson_ids or [0])
            )
        )
    )
    ex_progress = {
        p.exercise_id: p
        for p in db.scalars(
            select(ExerciseProgress).where(
                ExerciseProgress.user_id == user.id,
                ExerciseProgress.exercise_id.in_([e.id for e in chapter.exercises] or [0]),
            )
        )
    }
    attempts = list(
        db.scalars(select(QuizAttempt).where(QuizAttempt.user_id == user.id, QuizAttempt.chapter_id == chapter.id))
    )
    submissions = {
        s.assignment_id: s
        for s in db.scalars(
            select(Submission).where(
                Submission.user_id == user.id,
                Submission.assignment_id.in_([a.id for a in chapter.assignments] or [0]),
            )
        )
    }

    data["lessons"] = [
        {
            "id": lesson.id,
            "key": lesson.key,
            "kind": lesson.kind,
            "order": lesson.order,
            "title": lesson.title,
            "body_md": lesson.body_md,
            "duration_minutes": lesson.duration_minutes,
            "is_required": lesson.is_required,
            "completed": lesson.id in completed,
        }
        for lesson in chapter.lessons
    ]
    data["videos"] = [video_dict(v) for v in chapter.videos]
    data["exercises"] = [
        {
            "id": ex.id,
            "key": ex.key,
            "order": ex.order,
            "title": ex.title,
            "difficulty": ex.difficulty,
            "objective": ex.objective,
            "statement_md": ex.statement_md,
            "starter_code": ex.starter_code,
            "hints": ex.hints,
            "check_code": ex.check_code,
            "dataset_url": ex.dataset_url,
            "dataset_name": ex.dataset_name,
            "attempts": ex_progress[ex.id].attempts if ex.id in ex_progress else 0,
            "passed": ex_progress[ex.id].passed if ex.id in ex_progress else False,
        }
        for ex in chapter.exercises
    ]
    data["quizzes"] = []
    for quiz in chapter.quizzes:
        mine = [a for a in attempts if a.quiz_id == quiz.id]
        data["quizzes"].append(
            {
                "id": quiz.id,
                "kind": quiz.kind,
                "title": quiz.title,
                "description": quiz.description,
                "questions_count": len(quiz.questions),
                "attempts": len(mine),
                "best_score": max((a.score for a in mine), default=None),
                "passed": any(a.passed for a in mine),
            }
        )
    data["assignments"] = [assignment_dict(a, submissions.get(a.id)) for a in chapter.assignments]
    return data
