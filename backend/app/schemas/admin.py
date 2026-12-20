"""Schémas d'entrée de l'espace administrateur (création et édition des contenus)."""

from typing import Literal

from pydantic import BaseModel, Field, model_validator

LessonKind = Literal[
    "objectifs", "theorie", "explications", "videos", "code", "demo",
    "exercices", "quiz", "tp", "correction", "projet", "evaluation",
]


class ModuleIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    slug: str | None = Field(default=None, max_length=120, pattern=r"^[a-z0-9-]+$")
    week: int = Field(default=1, ge=1, le=52)
    description_md: str = ""
    objectives: list[str] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
    icon: str = "book-open"
    color: str = Field(default="#2952E3", pattern=r"^#[0-9A-Fa-f]{6}$")
    duration_hours: int = Field(default=40, ge=1, le=400)


class ChapterIn(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    slug: str | None = Field(default=None, max_length=160, pattern=r"^[a-z0-9-]+$")
    summary: str = ""
    objectives: list[str] = Field(default_factory=list)
    duration_minutes: int = Field(default=240, ge=5, le=6000)
    status: Literal["draft", "published"] = "draft"
    pass_threshold: int | None = Field(default=None, ge=0, le=100)
    order: int | None = Field(default=None, ge=1)


class LessonIn(BaseModel):
    kind: LessonKind
    title: str = Field(min_length=2, max_length=255)
    body_md: str = ""
    duration_minutes: int = Field(default=10, ge=1, le=600)
    is_required: bool = True
    order: int | None = Field(default=None, ge=1)


class VideoIn(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    source: Literal["youtube", "upload", "placeholder"] = "youtube"
    url: str | None = Field(default=None, max_length=500)
    channel: str | None = Field(default=None, max_length=120)
    duration_label: str | None = Field(default=None, max_length=40)
    description: str = ""
    verified: bool = False

    @model_validator(mode="after")
    def _check_url(self):
        if self.source in ("youtube", "upload") and not self.url:
            raise ValueError("Une URL est requise pour une vidéo YouTube ou importée.")
        return self


class ExerciseIn(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    difficulty: Literal["facile", "intermediaire", "avance"] = "facile"
    objective: str = ""
    statement_md: str = ""
    starter_code: str = ""
    hints: list[str] = Field(default_factory=list)
    solution_code: str = ""
    solution_explanations: dict[str, str] = Field(default_factory=dict)
    check_code: str | None = None
    dataset_url: str | None = None
    dataset_name: str | None = None


class ChoiceIn(BaseModel):
    text: str = Field(min_length=1)
    is_correct: bool = False


class QuestionIn(BaseModel):
    type: Literal["single", "multiple", "truefalse"] = "single"
    prompt_md: str = Field(min_length=3)
    code: str | None = None
    explanation_md: str = ""
    review_kind: LessonKind | None = None
    points: int = Field(default=1, ge=1, le=10)
    choices: list[ChoiceIn] = Field(min_length=2, max_length=8)

    @model_validator(mode="after")
    def _check_choices(self):
        correct = sum(1 for c in self.choices if c.is_correct)
        if self.type in ("single", "truefalse") and correct != 1:
            raise ValueError("Une question à réponse unique doit avoir exactement une bonne réponse.")
        if self.type == "multiple" and correct < 1:
            raise ValueError("Une question à choix multiples doit avoir au moins une bonne réponse.")
        return self


class QuizIn(BaseModel):
    kind: Literal["validation", "final"] = "final"
    title: str = Field(min_length=2, max_length=255)
    description: str = ""
    questions: list[QuestionIn] = Field(default_factory=list)


class StepIn(BaseModel):
    title: str
    instructions: str = ""


class CriterionIn(BaseModel):
    label: str
    points: int = Field(default=1, ge=0, le=100)


class AssignmentIn(BaseModel):
    kind: Literal["tp", "projet"] = "tp"
    title: str = Field(min_length=2, max_length=255)
    context_md: str = ""
    objectives: list[str] = Field(default_factory=list)
    steps: list[StepIn] = Field(default_factory=list)
    deliverables: list[str] = Field(default_factory=list)
    criteria: list[CriterionIn] = Field(default_factory=list)
    dataset_url: str | None = None
    dataset_name: str | None = None
    solution_md: str = ""
    estimated_hours: int = Field(default=2, ge=1, le=200)


class UnlockIn(BaseModel):
    chapter_id: int


class SubmissionReviewIn(BaseModel):
    status: Literal["soumis", "a_revoir", "valide"]
    grade: int | None = Field(default=None, ge=0, le=100)
    feedback: str = Field(default="", max_length=5_000)


class UserAdminUpdate(BaseModel):
    role: Literal["learner", "admin"] | None = None
    is_active: bool | None = None
