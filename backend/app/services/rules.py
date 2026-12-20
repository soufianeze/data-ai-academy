"""Règles de validation des chapitres, modifiables depuis l'espace administrateur."""

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.models import AppSetting

RULES_KEY = "validation_rules"


class ValidationRules(BaseModel):
    pass_threshold: int = Field(80, ge=0, le=100, description="Score minimum (%) à l'évaluation finale")
    require_all_lessons: bool = Field(True, description="Toutes les leçons doivent être terminées avant l'évaluation")
    max_attempts: int = Field(0, ge=0, le=100, description="Nombre maximal de tentatives (0 = illimité)")
    cooldown_minutes: int = Field(0, ge=0, le=1440, description="Délai entre deux tentatives après un échec")
    reveal_answers_on_fail: bool = Field(False, description="Afficher les bonnes réponses même en cas d'échec")
    shuffle_questions: bool = Field(True, description="Mélanger questions et réponses à chaque tentative")
    sequential_unlock: bool = Field(True, description="Déblocage séquentiel des chapitres")


def get_rules(db: Session) -> ValidationRules:
    row = db.get(AppSetting, RULES_KEY)
    data = row.value if row and isinstance(row.value, dict) else {}
    return ValidationRules(**{**ValidationRules().model_dump(), **data})


def save_rules(db: Session, rules: ValidationRules) -> ValidationRules:
    row = db.get(AppSetting, RULES_KEY)
    if row is None:
        row = AppSetting(key=RULES_KEY, value=rules.model_dump())
        db.add(row)
    else:
        row.value = rules.model_dump()
    db.flush()
    return rules
