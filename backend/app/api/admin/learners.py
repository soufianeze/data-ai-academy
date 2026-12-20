"""Suivi des apprenants, déblocage manuel, règles de validation, statistiques et exports."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.deps import audit, require_admin
from app.api.serializers import chapter_nav, submission_dict
from app.db import get_db, utcnow
from app.models import (
    Assignment,
    AuditLog,
    Certificate,
    Chapter,
    ChapterProgress,
    Module,
    Quiz,
    QuizAttempt,
    Submission,
    User,
)
from app.schemas.admin import SubmissionReviewIn, UnlockIn, UserAdminUpdate
from app.services import badges, stats
from app.services.certificate import is_eligible, render_pdf
from app.services.progression import compute_snapshot, ensure_progress
from app.services.rules import ValidationRules, get_rules, save_rules

router = APIRouter(prefix="/admin", tags=["Administration - suivi"])


@router.get("/stats")
def admin_stats(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return stats.overview(db)


@router.get("/rules", response_model=ValidationRules)
def read_rules(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> ValidationRules:
    return get_rules(db)


@router.put("/rules", response_model=ValidationRules)
def update_rules(
    data: ValidationRules, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> ValidationRules:
    old = get_rules(db).model_dump()
    save_rules(db, data)
    changes = {k: {"old": old[k], "new": v} for k, v in data.model_dump().items() if old.get(k) != v}
    if changes:
        audit(db, admin, "rules.update", changes=changes)
    db.commit()
    return data


@router.get("/audit")
def audit_log(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    rows = db.execute(
        select(AuditLog, User.full_name).outerjoin(User, User.id == AuditLog.actor_id)
        .order_by(desc(AuditLog.created_at)).limit(100)
    ).all()
    return [
        {"id": log.id, "action": log.action, "actor": name, "target_user_id": log.target_user_id,
         "payload": log.payload, "created_at": log.created_at}
        for log, name in rows
    ]


@router.get("/learners")
def list_learners(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    return stats.learner_rows(db)


@router.get("/learners/{user_id}")
def learner_detail(user_id: int, _: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Apprenant introuvable.")
    snap = compute_snapshot(db, user)
    attempts = db.execute(
        select(QuizAttempt, Chapter.title, Quiz.kind)
        .join(Chapter, Chapter.id == QuizAttempt.chapter_id)
        .join(Quiz, Quiz.id == QuizAttempt.quiz_id)
        .where(QuizAttempt.user_id == user.id)
        .order_by(desc(QuizAttempt.submitted_at))
        .limit(50)
    ).all()
    subs = db.execute(
        select(Submission, Assignment.title).join(Assignment, Assignment.id == Submission.assignment_id)
        .where(Submission.user_id == user.id)
    ).all()
    earned = badges.earned_codes(db, user.id)
    return {
        "user": {"id": user.id, "full_name": user.full_name, "email": user.email, "role": user.role,
                 "is_active": user.is_active, "created_at": user.created_at, "last_seen_at": user.last_seen_at},
        "progress_pct": snap.global_pct,
        "chapters_validated": snap.validated_count,
        "chapters_total": snap.total,
        "time_spent_seconds": snap.total_time_seconds,
        "modules": [
            {"id": m.id, "order": m.order, "title": m.title, "status": snap.module_status(m.id),
             "chapters": [chapter_nav(c, snap) for c in sorted(m.chapters, key=lambda c: c.order)]}
            for m in snap.modules
        ],
        "attempts": [
            {"id": a.id, "chapter_title": title, "kind": kind, "score": a.score, "passed": a.passed,
             "threshold": a.threshold, "submitted_at": a.submitted_at}
            for a, title, kind in attempts
        ],
        "submissions": [{**submission_dict(s), "assignment_title": title} for s, title in subs],
        "badges": [b for b in badges.badge_catalog(snap.modules) if b["code"] in earned],
    }


@router.post("/learners/{user_id}/unlock")
def unlock_chapter(
    user_id: int, data: UnlockIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    user = db.get(User, user_id)
    chapter = db.get(Chapter, data.chapter_id)
    if user is None or chapter is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Apprenant ou chapitre introuvable.")
    progress = ensure_progress(db, user.id, chapter.id)
    progress.manually_unlocked = True
    progress.unlocked_by_id = admin.id
    progress.unlocked_at = utcnow()
    audit(db, admin, "chapter.unlock", target_user_id=user.id, chapter_id=chapter.id, chapter=chapter.title)
    db.commit()
    snap = compute_snapshot(db, user)
    return chapter_nav(chapter, snap)


@router.delete("/learners/{user_id}/unlock/{chapter_id}")
def relock_chapter(
    user_id: int, chapter_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    user = db.get(User, user_id)
    chapter = db.get(Chapter, chapter_id)
    if user is None or chapter is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Apprenant ou chapitre introuvable.")
    progress = db.scalar(
        select(ChapterProgress).where(ChapterProgress.user_id == user.id, ChapterProgress.chapter_id == chapter.id)
    )
    if progress and progress.manually_unlocked:
        progress.manually_unlocked = False
        audit(db, admin, "chapter.relock", target_user_id=user.id, chapter_id=chapter.id)
        db.commit()
    return chapter_nav(chapter, compute_snapshot(db, user))


@router.patch("/users/{user_id}")
def update_user(
    user_id: int, data: UserAdminUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Utilisateur introuvable.")
    if user.id == admin.id and (data.role == "learner" or data.is_active is False):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vous ne pouvez pas retirer vos propres droits.")
    if data.role is not None:
        user.role = data.role
    if data.is_active is not None:
        user.is_active = data.is_active
    audit(db, admin, "user.update", target_user_id=user.id, **data.model_dump(exclude_none=True))
    db.commit()
    return {"id": user.id, "role": user.role, "is_active": user.is_active}


@router.get("/learners/{user_id}/certificate.pdf")
def learner_certificate(user_id: int, _: User = Depends(require_admin), db: Session = Depends(get_db)) -> Response:
    """Certificat de l'apprenant ; filigrane « APERÇU » s'il n'a pas encore tout validé."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Apprenant introuvable.")
    snap = compute_snapshot(db, user)
    cert = db.scalar(select(Certificate).where(Certificate.user_id == user.id))
    eligible = is_eligible(snap)
    pdf = render_pdf(
        user.full_name,
        [m.title for m in snap.modules],
        snap.total,
        cert.issued_at if cert else utcnow(),
        cert.code if cert else "APERCU-NON-VALIDE",
        preview=not eligible,
    )
    return Response(content=pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="certificat-{user.id}.pdf"'})


@router.get("/submissions")
def list_submissions(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    rows = db.execute(
        select(Submission, User.full_name, User.email, Assignment.title, Assignment.kind, Module.title)
        .join(User, User.id == Submission.user_id)
        .join(Assignment, Assignment.id == Submission.assignment_id)
        .outerjoin(Chapter, Chapter.id == Assignment.chapter_id)
        .outerjoin(Module, (Module.id == Assignment.module_id) | (Module.id == Chapter.module_id))
        .order_by(desc(Submission.submitted_at))
    ).all()
    return [
        {**submission_dict(s), "learner": name, "email": email, "assignment_title": title, "assignment_kind": kind,
         "module_title": module_title}
        for s, name, email, title, kind, module_title in rows
    ]


@router.patch("/submissions/{submission_id}")
def review_submission(
    submission_id: int, data: SubmissionReviewIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    sub = db.get(Submission, submission_id)
    if sub is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Rendu introuvable.")
    sub.status = data.status
    sub.grade = data.grade
    sub.feedback = data.feedback
    sub.reviewed_at = utcnow()
    sub.reviewed_by_id = admin.id
    audit(db, admin, "submission.review", target_user_id=sub.user_id, submission_id=sub.id, status=data.status)
    db.commit()
    return submission_dict(sub)


@router.get("/export/progress.csv")
def export_progress(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> Response:
    return Response(
        content=stats.progress_csv(db),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="progression-apprenants.csv"'},
    )


@router.get("/export/attempts.csv")
def export_attempts(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> Response:
    return Response(
        content=stats.attempts_csv(db),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="resultats-quiz.csv"'},
    )
