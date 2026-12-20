"""Contenus pédagogiques : modules, chapitres, leçons, vidéos, exercices, quiz, TP et projets."""

from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, JSONType, utcnow

# Les 12 sections obligatoires d'un chapitre (ordre canonique).
LESSON_KINDS = (
    "objectifs",
    "theorie",
    "explications",
    "videos",
    "code",
    "demo",
    "exercices",
    "quiz",
    "tp",
    "correction",
    "projet",
    "evaluation",
)


class Module(Base):
    __tablename__ = "modules"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    order: Mapped[int] = mapped_column(Integer, index=True)
    week: Mapped[int] = mapped_column(Integer, default=1)
    title: Mapped[str] = mapped_column(String(200))
    description_md: Mapped[str] = mapped_column(Text, default="")
    objectives: Mapped[list] = mapped_column(JSONType, default=list)
    skills: Mapped[list] = mapped_column(JSONType, default=list)
    icon: Mapped[str] = mapped_column(String(40), default="book-open")
    color: Mapped[str] = mapped_column(String(20), default="#4f46e5")
    duration_hours: Mapped[int] = mapped_column(Integer, default=40)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    chapters: Mapped[list["Chapter"]] = relationship(
        back_populates="module", order_by="Chapter.order", cascade="all, delete-orphan"
    )
    assignments: Mapped[list["Assignment"]] = relationship(
        back_populates="module", order_by="Assignment.order", cascade="all, delete-orphan"
    )


class Chapter(Base):
    __tablename__ = "chapters"

    id: Mapped[int] = mapped_column(primary_key=True)
    module_id: Mapped[int] = mapped_column(ForeignKey("modules.id", ondelete="CASCADE"), index=True)
    slug: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    order: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(255))
    summary: Mapped[str] = mapped_column(Text, default="")
    objectives: Mapped[list] = mapped_column(JSONType, default=list)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=240)
    status: Mapped[str] = mapped_column(String(20), default="draft")  # draft | published
    pass_threshold: Mapped[int | None] = mapped_column(Integer, nullable=True)  # surcharge du seuil global
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    module: Mapped[Module] = relationship(back_populates="chapters")
    lessons: Mapped[list["Lesson"]] = relationship(
        back_populates="chapter", order_by="Lesson.order", cascade="all, delete-orphan"
    )
    videos: Mapped[list["Video"]] = relationship(order_by="Video.order", cascade="all, delete-orphan")
    exercises: Mapped[list["Exercise"]] = relationship(order_by="Exercise.order", cascade="all, delete-orphan")
    quizzes: Mapped[list["Quiz"]] = relationship(back_populates="chapter", cascade="all, delete-orphan")
    assignments: Mapped[list["Assignment"]] = relationship(
        back_populates="chapter", order_by="Assignment.order", cascade="all, delete-orphan"
    )

    @property
    def is_published(self) -> bool:
        return self.status == "published"

    @property
    def final_quiz(self) -> "Quiz | None":
        return next((q for q in self.quizzes if q.kind == "final"), None)


class Lesson(Base):
    __tablename__ = "lessons"
    __table_args__ = (UniqueConstraint("chapter_id", "key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    chapter_id: Mapped[int] = mapped_column(ForeignKey("chapters.id", ondelete="CASCADE"), index=True)
    key: Mapped[str | None] = mapped_column(String(80), nullable=True)
    order: Mapped[int] = mapped_column(Integer)
    kind: Mapped[str] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(String(255))
    body_md: Mapped[str] = mapped_column(Text, default="")
    duration_minutes: Mapped[int] = mapped_column(Integer, default=10)
    is_required: Mapped[bool] = mapped_column(Boolean, default=True)

    chapter: Mapped[Chapter] = relationship(back_populates="lessons")


class Video(Base):
    __tablename__ = "videos"

    id: Mapped[int] = mapped_column(primary_key=True)
    chapter_id: Mapped[int] = mapped_column(ForeignKey("chapters.id", ondelete="CASCADE"), index=True)
    order: Mapped[int] = mapped_column(Integer, default=1)
    title: Mapped[str] = mapped_column(String(255))
    source: Mapped[str] = mapped_column(String(20), default="youtube")  # youtube | upload | placeholder
    url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    youtube_id: Mapped[str | None] = mapped_column(String(20), nullable=True)
    channel: Mapped[str | None] = mapped_column(String(120), nullable=True)
    duration_label: Mapped[str | None] = mapped_column(String(40), nullable=True)
    language: Mapped[str] = mapped_column(String(10), default="fr")
    description: Mapped[str] = mapped_column(Text, default="")
    verified_at: Mapped[date | None] = mapped_column(Date, nullable=True)


class Exercise(Base):
    __tablename__ = "exercises"
    __table_args__ = (UniqueConstraint("chapter_id", "key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    chapter_id: Mapped[int] = mapped_column(ForeignKey("chapters.id", ondelete="CASCADE"), index=True)
    key: Mapped[str | None] = mapped_column(String(80), nullable=True)
    order: Mapped[int] = mapped_column(Integer, default=1)
    title: Mapped[str] = mapped_column(String(255))
    difficulty: Mapped[str] = mapped_column(String(20), default="facile")  # facile | intermediaire | avance
    objective: Mapped[str] = mapped_column(Text, default="")
    statement_md: Mapped[str] = mapped_column(Text, default="")
    starter_code: Mapped[str] = mapped_column(Text, default="")
    hints: Mapped[list] = mapped_column(JSONType, default=list)
    solution_code: Mapped[str] = mapped_column(Text, default="")
    solution_explanations: Mapped[dict] = mapped_column(JSONType, default=dict)  # {"numéro de ligne": "explication"}
    check_code: Mapped[str | None] = mapped_column(Text, nullable=True)  # asserts exécutés après le code
    dataset_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    dataset_name: Mapped[str | None] = mapped_column(String(160), nullable=True)


class Quiz(Base):
    __tablename__ = "quizzes"

    id: Mapped[int] = mapped_column(primary_key=True)
    chapter_id: Mapped[int] = mapped_column(ForeignKey("chapters.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(20), default="final")  # validation (formatif) | final (bloquant)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text, default="")

    chapter: Mapped[Chapter] = relationship(back_populates="quizzes")
    questions: Mapped[list["Question"]] = relationship(
        back_populates="quiz", order_by="Question.order", cascade="all, delete-orphan"
    )


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[int] = mapped_column(primary_key=True)
    quiz_id: Mapped[int] = mapped_column(ForeignKey("quizzes.id", ondelete="CASCADE"), index=True)
    order: Mapped[int] = mapped_column(Integer, default=1)
    type: Mapped[str] = mapped_column(String(20), default="single")  # single | multiple | truefalse
    prompt_md: Mapped[str] = mapped_column(Text)
    code: Mapped[str | None] = mapped_column(Text, nullable=True)
    explanation_md: Mapped[str] = mapped_column(Text, default="")
    review_kind: Mapped[str | None] = mapped_column(String(20), nullable=True)  # section à revoir
    points: Mapped[int] = mapped_column(Integer, default=1)

    quiz: Mapped[Quiz] = relationship(back_populates="questions")
    choices: Mapped[list["Choice"]] = relationship(
        back_populates="question", order_by="Choice.order", cascade="all, delete-orphan"
    )


class Choice(Base):
    __tablename__ = "choices"

    id: Mapped[int] = mapped_column(primary_key=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"), index=True)
    order: Mapped[int] = mapped_column(Integer, default=1)
    text: Mapped[str] = mapped_column(Text)
    is_correct: Mapped[bool] = mapped_column(Boolean, default=False)

    question: Mapped[Question] = relationship(back_populates="choices")


class Assignment(Base):
    """TP, projet de chapitre ou projet majeur de module."""

    __tablename__ = "assignments"

    id: Mapped[int] = mapped_column(primary_key=True)
    chapter_id: Mapped[int | None] = mapped_column(
        ForeignKey("chapters.id", ondelete="CASCADE"), nullable=True, index=True
    )
    module_id: Mapped[int | None] = mapped_column(ForeignKey("modules.id", ondelete="CASCADE"), nullable=True, index=True)
    key: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    order: Mapped[int] = mapped_column(Integer, default=1)
    kind: Mapped[str] = mapped_column(String(20))  # tp | projet | projet_module
    title: Mapped[str] = mapped_column(String(255))
    context_md: Mapped[str] = mapped_column(Text, default="")
    objectives: Mapped[list] = mapped_column(JSONType, default=list)
    steps: Mapped[list] = mapped_column(JSONType, default=list)  # [{"title": str, "instructions": md}]
    deliverables: Mapped[list] = mapped_column(JSONType, default=list)
    criteria: Mapped[list] = mapped_column(JSONType, default=list)  # [{"label": str, "points": int}]
    dataset_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    dataset_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    solution_md: Mapped[str] = mapped_column(Text, default="")
    estimated_hours: Mapped[int] = mapped_column(Integer, default=2)

    chapter: Mapped[Chapter | None] = relationship(back_populates="assignments")
    module: Mapped[Module | None] = relationship(back_populates="assignments")
