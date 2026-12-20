"""Moteur de progression : calcule l'état (verrouillé, disponible, validé...) de chaque chapitre.

Principe : l'état est recalculé à partir des données brutes (leçons terminées, validations,
déblocages manuels) plutôt que stocké, ce qui reste cohérent quand l'administrateur ajoute,
réordonne ou publie des chapitres.
"""

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db import utcnow
from app.models import Chapter, ChapterProgress, Lesson, LessonCompletion, Module, User
from app.services.rules import ValidationRules, get_rules

ACCESSIBLE_STATUSES = {"available", "in_progress", "validated"}


@dataclass
class ChapterState:
    chapter_id: int
    module_id: int
    position: int
    status: str  # locked | coming_soon | available | in_progress | validated
    lessons_total: int
    lessons_done: int
    best_score: float | None
    validation_score: float | None
    validated_at: datetime | None
    attempts: int
    manually_unlocked: bool
    time_spent_seconds: int

    @property
    def accessible(self) -> bool:
        return self.status in ACCESSIBLE_STATUSES

    @property
    def lessons_complete(self) -> bool:
        return self.lessons_done >= self.lessons_total

    @property
    def progress_pct(self) -> int:
        if self.status == "validated":
            return 100
        if not self.lessons_total:
            return 0
        # Les leçons comptent pour 90 % : les 10 % restants correspondent à l'évaluation finale.
        return min(90, round(90 * self.lessons_done / self.lessons_total))


@dataclass
class Snapshot:
    modules: list[Module]
    chapters: list[Chapter]
    states: dict[int, ChapterState]
    rules: ValidationRules

    @property
    def total(self) -> int:
        return len(self.chapters)

    @property
    def validated_count(self) -> int:
        return sum(1 for s in self.states.values() if s.status == "validated")

    @property
    def global_pct(self) -> float:
        return round(100 * self.validated_count / self.total, 1) if self.total else 0.0

    @property
    def total_time_seconds(self) -> int:
        return sum(s.time_spent_seconds for s in self.states.values())

    def module_counts(self, module_id: int) -> tuple[int, int]:
        states = [s for s in self.states.values() if s.module_id == module_id]
        return sum(1 for s in states if s.status == "validated"), len(states)

    def module_status(self, module_id: int) -> str:
        states = [s for s in self.states.values() if s.module_id == module_id]
        if not states:
            return "locked"
        if all(s.status == "validated" for s in states):
            return "completed"
        if any(s.status in ("validated", "in_progress") for s in states):
            return "in_progress"
        if any(s.status in ("available", "coming_soon") for s in states):
            return "available"
        return "locked"

    @property
    def completed_modules(self) -> int:
        return sum(1 for m in self.modules if self.module_status(m.id) == "completed")

    def next_chapter(self) -> Chapter | None:
        pending = [c for c in self.chapters if self.states[c.id].status != "validated"]
        for chapter in pending:
            if self.states[chapter.id].status != "locked":
                return chapter
        return pending[0] if pending else None

    def neighbors(self, chapter_id: int) -> tuple[Chapter | None, Chapter | None]:
        ids = [c.id for c in self.chapters]
        if chapter_id not in ids:
            return None, None
        i = ids.index(chapter_id)
        prev_ch = self.chapters[i - 1] if i > 0 else None
        next_ch = self.chapters[i + 1] if i + 1 < len(self.chapters) else None
        return prev_ch, next_ch


def load_modules(db: Session) -> list[Module]:
    stmt = select(Module).order_by(Module.order).options(selectinload(Module.chapters))
    return list(db.scalars(stmt).unique().all())


def required_lesson_counts(db: Session) -> dict[int, int]:
    rows = db.execute(
        select(Lesson.chapter_id, func.count(Lesson.id)).where(Lesson.is_required.is_(True)).group_by(Lesson.chapter_id)
    ).all()
    return {chapter_id: count for chapter_id, count in rows}


def compute_snapshot(
    db: Session,
    user: User,
    *,
    modules: list[Module] | None = None,
    rules: ValidationRules | None = None,
    lesson_counts: dict[int, int] | None = None,
) -> Snapshot:
    modules = modules if modules is not None else load_modules(db)
    rules = rules or get_rules(db)
    lesson_counts = lesson_counts if lesson_counts is not None else required_lesson_counts(db)
    chapters = [c for m in modules for c in sorted(m.chapters, key=lambda c: c.order)]

    done_rows = db.execute(
        select(Lesson.chapter_id, func.count(LessonCompletion.id))
        .join(LessonCompletion, LessonCompletion.lesson_id == Lesson.id)
        .where(LessonCompletion.user_id == user.id, Lesson.is_required.is_(True))
        .group_by(Lesson.chapter_id)
    ).all()
    done = {chapter_id: count for chapter_id, count in done_rows}
    progress = {p.chapter_id: p for p in db.scalars(select(ChapterProgress).where(ChapterProgress.user_id == user.id))}

    states: dict[int, ChapterState] = {}
    previous_validated = True  # le premier chapitre est accessible dès l'inscription
    for position, chapter in enumerate(chapters):
        p = progress.get(chapter.id)
        validated = bool(p and p.validated_at)
        manually = bool(p and p.manually_unlocked)
        unlocked = validated or previous_validated or manually or not rules.sequential_unlock
        lessons_done = done.get(chapter.id, 0)
        attempts = p.attempts_count if p else 0

        if validated:
            status = "validated"
        elif not unlocked:
            status = "locked"
        elif not chapter.is_published:
            status = "coming_soon"
        elif lessons_done > 0 or attempts > 0:
            status = "in_progress"
        else:
            status = "available"

        states[chapter.id] = ChapterState(
            chapter_id=chapter.id,
            module_id=chapter.module_id,
            position=position,
            status=status,
            lessons_total=lesson_counts.get(chapter.id, 0),
            lessons_done=lessons_done,
            best_score=p.best_score if p else None,
            validation_score=p.validation_score if p else None,
            validated_at=p.validated_at if p else None,
            attempts=attempts,
            manually_unlocked=manually,
            time_spent_seconds=p.time_spent_seconds if p else 0,
        )
        previous_validated = validated

    return Snapshot(modules=modules, chapters=chapters, states=states, rules=rules)


def ensure_progress(db: Session, user_id: int, chapter_id: int) -> ChapterProgress:
    progress = db.scalar(
        select(ChapterProgress).where(ChapterProgress.user_id == user_id, ChapterProgress.chapter_id == chapter_id)
    )
    if progress is None:
        progress = ChapterProgress(user_id=user_id, chapter_id=chapter_id, attempts_count=0, time_spent_seconds=0)
        db.add(progress)
        db.flush()
    return progress


def validate_chapter(db: Session, user_id: int, chapter_id: int, score: float | None) -> bool:
    """Valide le chapitre. Renvoie True s'il vient d'être validé (première validation)."""
    progress = ensure_progress(db, user_id, chapter_id)
    if progress.validated_at:
        return False
    progress.validated_at = utcnow()
    progress.validation_score = score
    db.flush()
    return True


def newly_unlocked_next(before: Snapshot, after: Snapshot, chapter_id: int) -> Chapter | None:
    """Chapitre suivant qui vient d'être débloqué par la validation de `chapter_id`."""
    _, next_ch = after.neighbors(chapter_id)
    if next_ch is None:
        return None
    was_locked = before.states[next_ch.id].status == "locked"
    is_open = after.states[next_ch.id].status != "locked"
    return next_ch if was_locked and is_open else None
