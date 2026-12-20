from pydantic import BaseModel, Field, HttpUrl


class HeartbeatIn(BaseModel):
    chapter_id: int
    seconds: int = Field(ge=1, le=600)


class ExerciseAttemptIn(BaseModel):
    code: str = Field(default="", max_length=50_000)
    passed: bool = False


class QuizSubmitIn(BaseModel):
    answers: dict[str, list[int]] = Field(default_factory=dict)
    duration_seconds: int | None = Field(default=None, ge=0, le=86_400)


class SubmissionIn(BaseModel):
    repo_url: HttpUrl | None = None
    demo_url: HttpUrl | None = None
    notes: str = Field(default="", max_length=5_000)
