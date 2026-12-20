"""Modèles ORM. L'import de ce package enregistre toutes les tables dans Base.metadata."""

from app.models.curriculum import Assignment, Chapter, Choice, Exercise, Lesson, Module, Question, Quiz, Video
from app.models.learning import (
    ActivityDay,
    Certificate,
    ChapterProgress,
    ExerciseProgress,
    LessonCompletion,
    QuizAttempt,
    Submission,
    UserBadge,
)
from app.models.system import AppSetting, AuditLog
from app.models.user import Role, User

__all__ = [
    "ActivityDay",
    "AppSetting",
    "Assignment",
    "AuditLog",
    "Certificate",
    "Chapter",
    "ChapterProgress",
    "Choice",
    "Exercise",
    "ExerciseProgress",
    "Lesson",
    "LessonCompletion",
    "Module",
    "Question",
    "Quiz",
    "QuizAttempt",
    "Role",
    "Submission",
    "User",
    "UserBadge",
    "Video",
]
