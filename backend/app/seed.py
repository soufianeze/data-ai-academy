"""Initialisation : compte administrateur et données de démonstration réalistes."""

import random
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.db import utcnow
from app.models import (
    ActivityDay,
    AppSetting,
    Assignment,
    ChapterProgress,
    LessonCompletion,
    QuizAttempt,
    Role,
    Submission,
    User,
)
from app.services import badges
from app.services.progression import compute_snapshot, load_modules
from app.services.quiz import grade
from app.services.rules import RULES_KEY, ValidationRules, get_rules, save_rules

DEMO_PASSWORD = "Demo123!"

# (e-mail, nom, inscrit il y a N jours, leçons terminées, bonnes réponses par tentative à l'évaluation finale)
DEMO_LEARNERS = [
    ("apprenant@academy.example", "Apprenant Démo", 0, 0, []),
    ("yasmine@academy.example", "Yasmine El Idrissi", 14, "all", [8, 11]),
    ("sara@academy.example", "Sara Moujahid", 12, "all", [12]),
    ("ines@academy.example", "Inès Tazi", 11, "all", [6, 9, 10]),
    ("karim@academy.example", "Karim Benali", 9, 6, []),
    ("mehdi@academy.example", "Mehdi Alaoui", 3, 2, []),
    ("salma@academy.example", "Salma Berrada", 6, "all", [7]),
]


def ensure_rules(db: Session) -> None:
    if db.get(AppSetting, RULES_KEY) is None:
        save_rules(db, ValidationRules())


def ensure_admin(db: Session, email: str | None = None, password: str | None = None, name: str | None = None) -> User:
    settings = get_settings()
    email = (email or settings.ADMIN_EMAIL).lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(
            email=email,
            full_name=name or settings.ADMIN_NAME,
            password_hash=hash_password(password or settings.ADMIN_PASSWORD),
            role=Role.ADMIN,
        )
        db.add(user)
    elif password:
        user.password_hash = hash_password(password)
        user.role = Role.ADMIN
    db.flush()
    return user


def _answers_with(quiz, n_correct: int, rng: random.Random) -> dict[str, list[int]]:
    questions = list(quiz.questions)
    good = set(rng.sample(range(len(questions)), min(n_correct, len(questions))))
    answers = {}
    for i, q in enumerate(questions):
        correct = sorted(c.id for c in q.choices if c.is_correct)
        wrong = [c.id for c in q.choices if not c.is_correct]
        answers[str(q.id)] = correct if i in good else [rng.choice(wrong)] if wrong else []
    return answers


def seed_demo(db: Session) -> int:
    modules = load_modules(db)
    if not modules or not modules[0].chapters:
        return 0
    chapter = sorted(modules[0].chapters, key=lambda c: c.order)[0]
    quiz = chapter.final_quiz
    if quiz is None:
        return 0
    rules = get_rules(db)
    required = [lesson for lesson in chapter.lessons if lesson.is_required]
    rng = random.Random(2026)
    now = utcnow()
    created = 0

    for email, name, days, lessons, attempts in DEMO_LEARNERS:
        if db.scalar(select(User.id).where(User.email == email)):
            continue
        registered = now - timedelta(days=days, hours=rng.randint(1, 6))
        user = User(
            email=email,
            full_name=name,
            password_hash=hash_password(DEMO_PASSWORD),
            role=Role.LEARNER,
            created_at=registered,
            last_seen_at=now - timedelta(hours=rng.randint(1, 30)) if days else None,
        )
        db.add(user)
        db.flush()
        created += 1
        if not days:
            continue

        count = len(required) if lessons == "all" else lessons
        start = registered + timedelta(hours=1)
        for i, lesson in enumerate(required[:count]):
            db.add(LessonCompletion(user_id=user.id, lesson_id=lesson.id, completed_at=start + timedelta(hours=2 * i)))
        progress = ChapterProgress(user_id=user.id, chapter_id=chapter.id, started_at=start, attempts_count=0,
                                   time_spent_seconds=0)
        db.add(progress)

        for k, n_correct in enumerate(attempts):
            answers = _answers_with(quiz, n_correct, rng)
            score, correct, total, results = grade(quiz, answers)
            passed = score >= rules.pass_threshold
            when = start + timedelta(hours=2 * count + 18 * k + 1)
            db.add(QuizAttempt(user_id=user.id, quiz_id=quiz.id, chapter_id=chapter.id, score=score, passed=passed,
                               threshold=rules.pass_threshold, correct_count=correct, total_count=total,
                               answers=answers, results=results, duration_seconds=rng.randint(420, 1100),
                               submitted_at=when))
            progress.attempts_count += 1
            progress.best_score = max(progress.best_score or 0.0, score)
            if passed and progress.validated_at is None:
                progress.validated_at = when
                progress.validation_score = score

        seconds = 0
        for d in range(days + 1):
            if rng.random() < 0.8:
                minutes = rng.randint(20, 150)
                seconds += minutes * 60
                db.add(ActivityDay(user_id=user.id, day=date.today() - timedelta(days=d), seconds=minutes * 60))
        progress.time_spent_seconds = seconds
        db.flush()

        snap = compute_snapshot(db, user)
        badges.after_lesson(db, user.id)
        badges.after_validation(db, user.id, snap)
        badges.after_activity(db, user.id)
        if progress.validated_at:
            badges.after_final_quiz(db, user.id, quiz.id, progress.validation_score or 0, True)

    # Rendus de projets pour alimenter l'espace administrateur
    project = db.scalar(select(Assignment).where(Assignment.chapter_id == chapter.id, Assignment.kind == "projet"))
    if project:
        for email, status_, grade_, feedback in [
            ("yasmine@academy.example", "valide", 17, "Analyse claire, code lisible. Pensez à factoriser l'affichage."),
            ("sara@academy.example", "soumis", None, ""),
        ]:
            user = db.scalar(select(User).where(User.email == email))
            if user and not db.scalar(select(Submission.id).where(Submission.user_id == user.id,
                                                                    Submission.assignment_id == project.id)):
                db.add(Submission(user_id=user.id, assignment_id=project.id,
                                  repo_url=f"https://git.example.com/{email.split('@')[0]}/analyseur-performances",
                                  notes="Rendu du mini-projet du chapitre 1.", status=status_, grade=grade_,
                                  feedback=feedback, submitted_at=now - timedelta(days=rng.randint(1, 4)),
                                  reviewed_at=now - timedelta(days=1) if status_ == "valide" else None))
                badges.after_submission(db, user.id)
    db.flush()
    return created
