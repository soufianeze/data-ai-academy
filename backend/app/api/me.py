"""Tableau de bord apprenant, badges, projets et certificat."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.serializers import assignment_dict, chapter_nav, submission_dict
from app.db import get_db, utcnow
from app.models import Assignment, Certificate, Chapter, Module, Quiz, QuizAttempt, Submission, User
from app.schemas.learning import SubmissionIn
from app.services import badges
from app.services.activity import activity_series
from app.services.certificate import get_or_issue, is_eligible, render_pdf
from app.services.progression import compute_snapshot

router = APIRouter(tags=["Espace apprenant"])


@router.get("/me/dashboard")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    snap = compute_snapshot(db, user)
    nxt = snap.next_chapter()
    rows = db.execute(
        select(QuizAttempt, Chapter.title, Quiz.kind, Module.order, Chapter.order)
        .join(Quiz, Quiz.id == QuizAttempt.quiz_id)
        .join(Chapter, Chapter.id == QuizAttempt.chapter_id)
        .join(Module, Module.id == Chapter.module_id)
        .where(QuizAttempt.user_id == user.id)
        .order_by(QuizAttempt.submitted_at.desc())
        .limit(20)
    ).all()
    recent = [
        {
            "id": a.id,
            "quiz_id": a.quiz_id,
            "chapter_id": a.chapter_id,
            "chapter_title": title,
            "label": f"M{m_order}.C{c_order}",
            "kind": kind,
            "score": a.score,
            "passed": a.passed,
            "threshold": a.threshold,
            "submitted_at": a.submitted_at,
        }
        for a, title, kind, m_order, c_order in rows
    ]
    subs = db.execute(
        select(Submission, Assignment.title, Assignment.kind)
        .join(Assignment, Assignment.id == Submission.assignment_id)
        .where(Submission.user_id == user.id)
        .order_by(Submission.submitted_at.desc())
    ).all()
    earned = badges.earned_codes(db, user.id)
    catalog = badges.badge_catalog(snap.modules)
    cert = db.scalar(select(Certificate).where(Certificate.user_id == user.id))
    next_state = snap.states.get(nxt.id) if nxt else None
    return {
        "user": {"id": user.id, "full_name": user.full_name, "role": user.role},
        "global_progress_pct": snap.global_pct,
        "chapters_validated": snap.validated_count,
        "chapters_total": snap.total,
        "modules_completed": snap.completed_modules,
        "modules_total": len(snap.modules),
        "total_time_seconds": snap.total_time_seconds,
        "streak_days": badges.current_streak(db, user.id),
        "next_chapter": (
            {
                **chapter_nav(nxt, snap),
                "summary": nxt.summary,
                "module_title": nxt.module.title,
                "module_order": nxt.module.order,
                "module_color": nxt.module.color,
            }
            if nxt and next_state
            else None
        ),
        "recent_attempts": [r for r in recent if r["kind"] == "final"][:6] or recent[:6],
        "score_trend": [
            {"label": r["label"], "score": r["score"], "date": r["submitted_at"]}
            for r in reversed([r for r in recent if r["kind"] == "final"][:10])
        ],
        "module_progress": [
            {
                "id": m.id,
                "order": m.order,
                "title": m.title,
                "color": m.color,
                "validated": snap.module_counts(m.id)[0],
                "total": snap.module_counts(m.id)[1],
                "status": snap.module_status(m.id),
            }
            for m in snap.modules
        ],
        "activity": activity_series(db, [user.id], days=14),
        "projects": {
            "submitted": len(subs),
            "validated": sum(1 for s, _, _ in subs if s.status == "valide"),
            "items": [
                {**submission_dict(s), "assignment_title": title, "assignment_kind": kind} for s, title, kind in subs[:5]
            ],
        },
        "badges": [
            {**b, "earned": b["code"] in earned, "awarded_at": earned.get(b["code"])} for b in catalog
        ],
        "certificate": {
            "eligible": is_eligible(snap),
            "issued": cert is not None,
            "code": cert.code if cert else None,
            "remaining_chapters": snap.total - snap.validated_count,
        },
    }


@router.get("/projects")
def my_projects(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    snap = compute_snapshot(db, user)
    subs = {s.assignment_id: s for s in db.scalars(select(Submission).where(Submission.user_id == user.id))}
    module_projects, chapter_work = [], []
    for module in snap.modules:
        started = snap.module_status(module.id) != "locked"
        for a in module.assignments:
            module_projects.append(
                {**assignment_dict(a, subs.get(a.id)), "module_title": module.title, "module_order": module.order,
                 "available": started}
            )
        for chapter in sorted(module.chapters, key=lambda c: c.order):
            state = snap.states[chapter.id]
            if not state.accessible:
                continue
            for a in chapter.assignments:
                chapter_work.append(
                    {**assignment_dict(a, subs.get(a.id)), "chapter_title": chapter.title,
                     "module_order": module.order, "available": True}
                )
    return {"module_projects": module_projects, "chapter_assignments": chapter_work}


@router.post("/assignments/{assignment_id}/submissions")
def submit_assignment(
    assignment_id: int, data: SubmissionIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    assignment = db.get(Assignment, assignment_id)
    if assignment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Projet introuvable.")
    if not (data.repo_url or data.demo_url or data.notes.strip()):
        raise HTTPException(422, "Indiquez au moins un lien ou une note de rendu.")
    snap = compute_snapshot(db, user)
    if assignment.chapter_id:
        allowed = snap.states.get(assignment.chapter_id) and snap.states[assignment.chapter_id].accessible
    else:
        allowed = snap.module_status(assignment.module_id) != "locked"
    if not (allowed or user.is_admin):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ce projet n'est pas encore accessible.")
    sub = db.scalar(select(Submission).where(Submission.user_id == user.id, Submission.assignment_id == assignment.id))
    if sub is None:
        sub = Submission(user_id=user.id, assignment_id=assignment.id)
        db.add(sub)
    sub.repo_url = str(data.repo_url) if data.repo_url else None
    sub.demo_url = str(data.demo_url) if data.demo_url else None
    sub.notes = data.notes.strip()
    sub.status = "soumis"
    sub.grade = None
    sub.reviewed_at = None
    sub.submitted_at = utcnow()
    db.flush()
    new_badges = badges.after_submission(db, user.id)
    db.commit()
    return {"submission": submission_dict(sub), "new_badges": new_badges}


@router.get("/certificates/me")
def my_certificate(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    snap = compute_snapshot(db, user)
    cert = db.scalar(select(Certificate).where(Certificate.user_id == user.id))
    return {
        "eligible": is_eligible(snap),
        "progress_pct": snap.global_pct,
        "remaining_chapters": snap.total - snap.validated_count,
        "certificate": {"code": cert.code, "issued_at": cert.issued_at} if cert else None,
    }


@router.get("/certificates/me/pdf")
def my_certificate_pdf(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Response:
    snap = compute_snapshot(db, user)
    if not is_eligible(snap):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            f"Certificat disponible après validation de tous les chapitres ({snap.total - snap.validated_count} restants).",
        )
    cert = get_or_issue(db, user, snap)
    pdf = render_pdf(user.full_name, [m.title for m in snap.modules], snap.total, cert.issued_at, cert.code)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="certificat-data-ai-academy.pdf"'},
    )


@router.get("/certificates/verify/{code}")
def verify_certificate(code: str, db: Session = Depends(get_db)) -> dict:
    cert = db.scalar(select(Certificate).where(Certificate.code == code.upper()))
    if cert is None:
        return {"valid": False}
    user = db.get(User, cert.user_id)
    return {"valid": True, "full_name": user.full_name if user else None, "issued_at": cert.issued_at}
