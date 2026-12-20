"""Statistiques pour l'espace administrateur et exports CSV."""

import csv
import io
from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import as_aware, utcnow
from app.models import Chapter, ChapterProgress, Module, Quiz, QuizAttempt, Role, User
from app.services.activity import activity_series
from app.services.progression import compute_snapshot, load_modules, required_lesson_counts
from app.services.rules import get_rules


def learner_rows(db: Session) -> list[dict]:
    modules = load_modules(db)
    rules = get_rules(db)
    counts = required_lesson_counts(db)
    learners = db.scalars(select(User).where(User.role == Role.LEARNER).order_by(User.created_at.desc())).all()
    last_scores = {
        user_id: score
        for user_id, score in db.execute(
            select(QuizAttempt.user_id, QuizAttempt.score)
            .join(Quiz, Quiz.id == QuizAttempt.quiz_id)
            .where(Quiz.kind == "final")
            .order_by(QuizAttempt.submitted_at.asc())
        )
    }
    rows = []
    for user in learners:
        snap = compute_snapshot(db, user, modules=modules, rules=rules, lesson_counts=counts)
        nxt = snap.next_chapter()
        rows.append(
            {
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "is_active": user.is_active,
                "created_at": user.created_at,
                "last_seen_at": user.last_seen_at,
                "progress_pct": snap.global_pct,
                "chapters_validated": snap.validated_count,
                "chapters_total": snap.total,
                "modules_completed": snap.completed_modules,
                "time_spent_seconds": snap.total_time_seconds,
                "current_chapter": nxt.title if nxt else None,
                "last_score": last_scores.get(user.id),
            }
        )
    return rows


def overview(db: Session) -> dict:
    rows = learner_rows(db)
    learner_ids = [r["id"] for r in rows]
    week_ago = utcnow() - timedelta(days=7)
    active = sum(1 for r in rows if r["last_seen_at"] and as_aware(r["last_seen_at"]) >= week_ago)

    final_attempts = db.execute(
        select(QuizAttempt.chapter_id, QuizAttempt.score, QuizAttempt.passed)
        .join(Quiz, Quiz.id == QuizAttempt.quiz_id)
        .join(User, User.id == QuizAttempt.user_id)
        .where(Quiz.kind == "final", User.role == Role.LEARNER)
    ).all()
    per_chapter: dict[int, dict] = {}
    for chapter_id, score, passed in final_attempts:
        item = per_chapter.setdefault(chapter_id, {"attempts": 0, "passed": 0, "scores": []})
        item["attempts"] += 1
        item["passed"] += int(passed)
        item["scores"].append(score)

    validated_by_chapter: dict[int, int] = {}
    if learner_ids:
        for chapter_id, count in db.execute(
            select(ChapterProgress.chapter_id, func.count(ChapterProgress.id))
            .where(ChapterProgress.validated_at.is_not(None), ChapterProgress.user_id.in_(learner_ids))
            .group_by(ChapterProgress.chapter_id)
        ):
            validated_by_chapter[chapter_id] = count

    chapters = db.execute(
        select(Chapter.id, Chapter.title, Module.order, Chapter.order)
        .join(Module, Module.id == Chapter.module_id)
        .where(Chapter.status == "published")
        .order_by(Module.order, Chapter.order)
    ).all()
    chapter_stats = []
    for chapter_id, title, module_order, chapter_order in chapters:
        item = per_chapter.get(chapter_id, {"attempts": 0, "passed": 0, "scores": []})
        chapter_stats.append(
            {
                "chapter_id": chapter_id,
                "label": f"M{module_order}.C{chapter_order}",
                "title": title,
                "validated": validated_by_chapter.get(chapter_id, 0),
                "attempts": item["attempts"],
                "pass_rate": round(100 * item["passed"] / item["attempts"], 1) if item["attempts"] else None,
                "avg_score": round(sum(item["scores"]) / len(item["scores"]), 1) if item["scores"] else None,
            }
        )

    buckets = [0] * 5  # 0-20, 20-40, 40-60, 60-80, 80-100
    for _, score, _ in final_attempts:
        buckets[min(4, int(score // 20))] += 1

    total_attempts = len(final_attempts)
    return {
        "learners": len(rows),
        "active_7d": active,
        "avg_progress_pct": round(sum(r["progress_pct"] for r in rows) / len(rows), 1) if rows else 0.0,
        "chapters_validated": sum(r["chapters_validated"] for r in rows),
        "final_attempts": total_attempts,
        "pass_rate": round(100 * sum(1 for a in final_attempts if a[2]) / total_attempts, 1) if total_attempts else None,
        "total_hours": round(sum(r["time_spent_seconds"] for r in rows) / 3600, 1),
        "chapters": chapter_stats,
        "score_distribution": [
            {"range": label, "count": count}
            for label, count in zip(["0-20", "20-40", "40-60", "60-80", "80-100"], buckets)
        ],
        "activity": activity_series(db, learner_ids, days=14),
    }


def _csv(rows: list[list], header: list[str]) -> str:
    buffer = io.StringIO()
    buffer.write("\ufeff")  # BOM : ouverture correcte des accents dans Excel
    writer = csv.writer(buffer, delimiter=";")
    writer.writerow(header)
    writer.writerows(rows)
    return buffer.getvalue()


def progress_csv(db: Session) -> str:
    rows = [
        [
            r["full_name"],
            r["email"],
            str(r["progress_pct"]).replace(".", ","),
            r["chapters_validated"],
            r["chapters_total"],
            r["modules_completed"],
            str(round(r["time_spent_seconds"] / 3600, 2)).replace(".", ","),
            r["current_chapter"] or "",
            "" if r["last_score"] is None else str(r["last_score"]).replace(".", ","),
            r["created_at"].strftime("%Y-%m-%d") if r["created_at"] else "",
        ]
        for r in learner_rows(db)
    ]
    header = [
        "Apprenant", "E-mail", "Progression (%)", "Chapitres validés", "Chapitres au total",
        "Modules terminés", "Temps (h)", "Prochain chapitre", "Dernier score (%)", "Inscription",
    ]
    return _csv(rows, header)


def attempts_csv(db: Session) -> str:
    stmt = (
        select(User.full_name, User.email, Module.order, Chapter.order, Chapter.title, Quiz.kind, QuizAttempt)
        .join(QuizAttempt, QuizAttempt.user_id == User.id)
        .join(Quiz, Quiz.id == QuizAttempt.quiz_id)
        .join(Chapter, Chapter.id == QuizAttempt.chapter_id)
        .join(Module, Module.id == Chapter.module_id)
        .order_by(QuizAttempt.submitted_at.desc())
    )
    rows = [
        [
            name,
            email,
            f"M{m_order}.C{c_order}",
            title,
            "Évaluation finale" if kind == "final" else "Quiz formatif",
            str(a.score).replace(".", ","),
            a.threshold,
            "oui" if a.passed else "non",
            as_aware(a.submitted_at).strftime("%Y-%m-%d %H:%M"),
        ]
        for name, email, m_order, c_order, title, kind, a in db.execute(stmt)
    ]
    header = ["Apprenant", "E-mail", "Chapitre", "Titre", "Type", "Score (%)", "Seuil (%)", "Réussi", "Date (UTC)"]
    return _csv(rows, header)
