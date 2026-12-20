"""Programme : modules, chapitres (avec verrouillage) et corrections."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.serializers import assignment_dict, chapter_detail, module_summary
from app.db import get_db
from app.models import Assignment, Chapter, Module, Submission, User
from app.services.progression import compute_snapshot, load_modules

router = APIRouter(tags=["Programme"])


@router.get("/public/programme")
def public_programme(db: Session = Depends(get_db)) -> list[dict]:
    """Programme public (page d'accueil) : aucune donnée personnelle, aucun contenu de cours."""
    return [
        {
            "order": m.order,
            "week": m.week,
            "title": m.title,
            "icon": m.icon,
            "color": m.color,
            "description_md": m.description_md,
            "duration_hours": m.duration_hours,
            "skills": m.skills,
            "chapters_count": len(m.chapters),
            "project": next((a.title for a in m.assignments if a.kind == "projet_module"), None),
        }
        for m in load_modules(db)
    ]


@router.get("/modules")
def list_modules(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    snapshot = compute_snapshot(db, user)
    return [module_summary(m, snapshot) for m in snapshot.modules]


@router.get("/modules/{module_id}")
def get_module(module_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    module = db.get(Module, module_id)
    if module is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Module introuvable.")
    snapshot = compute_snapshot(db, user)
    data = module_summary(module, snapshot)
    for nav, chapter in zip(data["chapters"], sorted(module.chapters, key=lambda c: c.order)):
        nav["summary"] = chapter.summary
        nav["objectives"] = chapter.objectives
        nav["publication"] = chapter.status
    projects = [a for a in module.assignments if a.kind == "projet_module"]
    subs = {
        s.assignment_id: s
        for s in db.scalars(
            select(Submission).where(Submission.user_id == user.id,
                                     Submission.assignment_id.in_([p.id for p in projects] or [0]))
        )
    }
    data["projects"] = [assignment_dict(p, subs.get(p.id)) for p in projects]
    return data


def _accessible_chapter(db: Session, user: User, chapter_id: int):
    chapter = db.get(Chapter, chapter_id)
    if chapter is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Chapitre introuvable.")
    snapshot = compute_snapshot(db, user)
    state = snapshot.states.get(chapter.id)
    if not user.is_admin and not (state and state.accessible):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ce chapitre est verrouillé.")
    return chapter, snapshot


@router.get("/chapters/{chapter_id}")
def get_chapter(chapter_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    chapter = db.get(Chapter, chapter_id)
    if chapter is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Chapitre introuvable.")
    return chapter_detail(db, user, chapter, compute_snapshot(db, user))


@router.get("/chapters/{chapter_id}/corrections")
def get_corrections(chapter_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    chapter, _ = _accessible_chapter(db, user, chapter_id)
    return {
        "exercises": [
            {
                "id": ex.id,
                "title": ex.title,
                "difficulty": ex.difficulty,
                "solution_code": ex.solution_code,
                "explanations": ex.solution_explanations,
            }
            for ex in chapter.exercises
        ],
        "assignments": [
            {"id": a.id, "kind": a.kind, "title": a.title, "solution_md": a.solution_md}
            for a in chapter.assignments
            if a.solution_md
        ],
    }


@router.get("/assignments/{assignment_id}/solution")
def get_assignment_solution(
    assignment_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    assignment = db.get(Assignment, assignment_id)
    if assignment is None or not assignment.solution_md:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Corrigé introuvable.")
    if assignment.chapter_id:
        _accessible_chapter(db, user, assignment.chapter_id)
    return {"id": assignment.id, "title": assignment.title, "solution_md": assignment.solution_md}
