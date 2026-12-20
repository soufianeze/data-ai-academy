"""Gestion des contenus : modules, chapitres, leçons, vidéos, exercices, quiz, TP/projets, fichiers."""

import re
import unicodedata
import uuid
from datetime import date
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import audit, require_admin
from app.api.serializers import video_dict
from app.core.config import get_settings
from app.db import get_db
from app.models import Assignment, Chapter, Choice, Exercise, Lesson, Module, Question, Quiz, User, Video
from app.schemas.admin import AssignmentIn, ChapterIn, ExerciseIn, LessonIn, ModuleIn, QuizIn, VideoIn
from app.services.content_loader import youtube_id_from

router = APIRouter(prefix="/admin", tags=["Administration - contenus"])


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:100] or "element"


def unique_slug(db: Session, model, base: str) -> str:
    slug, n = base, 2
    while db.scalar(select(model.id).where(model.slug == slug)):
        slug, n = f"{base}-{n}", n + 1
    return slug


def move_to(items: list, item, position: int | None) -> None:
    """Place `item` à la position demandée (1-indexée) puis renumérote la liste."""
    ordered = [i for i in sorted(items, key=lambda x: (x.order or 0, x.id or 0)) if i is not item]
    index = len(ordered) if position is None else max(0, min(position - 1, len(ordered)))
    ordered.insert(index, item)
    for n, element in enumerate(ordered, start=1):
        element.order = n


def get_or_404(db: Session, model, obj_id: int, label: str):
    obj = db.get(model, obj_id)
    if obj is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"{label} introuvable.")
    return obj


# --- Arborescence -----------------------------------------------------------------------------


@router.get("/content/tree")
def content_tree(_: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    lesson_counts = dict(db.execute(select(Lesson.chapter_id, func.count(Lesson.id)).group_by(Lesson.chapter_id)).all())
    modules = db.scalars(select(Module).order_by(Module.order)).all()
    return [
        {
            "id": m.id,
            "order": m.order,
            "week": m.week,
            "title": m.title,
            "slug": m.slug,
            "color": m.color,
            "icon": m.icon,
            "description_md": m.description_md,
            "objectives": m.objectives,
            "skills": m.skills,
            "duration_hours": m.duration_hours,
            "chapters": [
                {
                    "id": c.id,
                    "order": c.order,
                    "title": c.title,
                    "slug": c.slug,
                    "status": c.status,
                    "pass_threshold": c.pass_threshold,
                    "lessons": lesson_counts.get(c.id, 0),
                    "has_final_quiz": c.final_quiz is not None,
                }
                for c in m.chapters
            ],
        }
        for m in modules
    ]


# --- Modules ----------------------------------------------------------------------------------


@router.post("/modules", status_code=status.HTTP_201_CREATED)
def create_module(data: ModuleIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    order = (db.scalar(select(func.max(Module.order))) or 0) + 1
    module = Module(
        slug=unique_slug(db, Module, data.slug or slugify(data.title)),
        order=order,
        **data.model_dump(exclude={"slug"}),
    )
    db.add(module)
    audit(db, admin, "module.create", title=data.title)
    db.commit()
    return {"id": module.id, "slug": module.slug, "order": module.order}


@router.put("/modules/{module_id}")
def update_module(
    module_id: int, data: ModuleIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    module = get_or_404(db, Module, module_id, "Module")
    for field, value in data.model_dump(exclude={"slug"}).items():
        setattr(module, field, value)
    if data.slug and data.slug != module.slug:
        module.slug = unique_slug(db, Module, data.slug)
    audit(db, admin, "module.update", module_id=module.id)
    db.commit()
    return {"id": module.id, "slug": module.slug}


@router.delete("/modules/{module_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_module(module_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    module = get_or_404(db, Module, module_id, "Module")
    audit(db, admin, "module.delete", title=module.title)
    db.delete(module)
    db.flush()
    for n, m in enumerate(db.scalars(select(Module).order_by(Module.order)), start=1):
        m.order = n
    db.commit()


# --- Chapitres --------------------------------------------------------------------------------


def _chapter_full(chapter: Chapter) -> dict:
    return {
        "id": chapter.id,
        "module_id": chapter.module_id,
        "module_title": chapter.module.title,
        "order": chapter.order,
        "slug": chapter.slug,
        "title": chapter.title,
        "summary": chapter.summary,
        "objectives": chapter.objectives,
        "duration_minutes": chapter.duration_minutes,
        "status": chapter.status,
        "pass_threshold": chapter.pass_threshold,
        "lessons": [
            {"id": les.id, "order": les.order, "kind": les.kind, "title": les.title, "body_md": les.body_md,
             "duration_minutes": les.duration_minutes, "is_required": les.is_required}
            for les in chapter.lessons
        ],
        "videos": [{**video_dict(v), "order": v.order} for v in chapter.videos],
        "exercises": [
            {"id": e.id, "order": e.order, "title": e.title, "difficulty": e.difficulty, "objective": e.objective,
             "statement_md": e.statement_md, "starter_code": e.starter_code, "hints": e.hints,
             "solution_code": e.solution_code, "solution_explanations": e.solution_explanations,
             "check_code": e.check_code, "dataset_url": e.dataset_url, "dataset_name": e.dataset_name}
            for e in chapter.exercises
        ],
        "quizzes": [
            {
                "id": q.id,
                "kind": q.kind,
                "title": q.title,
                "description": q.description,
                "questions": [
                    {"id": qu.id, "order": qu.order, "type": qu.type, "prompt_md": qu.prompt_md, "code": qu.code,
                     "explanation_md": qu.explanation_md, "review_kind": qu.review_kind, "points": qu.points,
                     "choices": [{"id": c.id, "text": c.text, "is_correct": c.is_correct} for c in qu.choices]}
                    for qu in q.questions
                ],
            }
            for q in chapter.quizzes
        ],
        "assignments": [
            {"id": a.id, "order": a.order, "kind": a.kind, "title": a.title, "context_md": a.context_md,
             "objectives": a.objectives, "steps": a.steps, "deliverables": a.deliverables, "criteria": a.criteria,
             "dataset_url": a.dataset_url, "dataset_name": a.dataset_name, "solution_md": a.solution_md,
             "estimated_hours": a.estimated_hours}
            for a in chapter.assignments
        ],
    }


@router.get("/chapters/{chapter_id}")
def get_chapter_full(chapter_id: int, _: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return _chapter_full(get_or_404(db, Chapter, chapter_id, "Chapitre"))


@router.post("/modules/{module_id}/chapters", status_code=status.HTTP_201_CREATED)
def create_chapter(
    module_id: int, data: ChapterIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    module = get_or_404(db, Module, module_id, "Module")
    chapter = Chapter(
        module_id=module.id,
        slug=unique_slug(db, Chapter, data.slug or slugify(f"m{module.order}-{data.title}")),
        order=0,
        **data.model_dump(exclude={"slug", "order"}),
    )
    db.add(chapter)
    module.chapters.append(chapter)
    move_to(module.chapters, chapter, data.order)
    audit(db, admin, "chapter.create", title=data.title, module_id=module.id)
    db.commit()
    return {"id": chapter.id, "slug": chapter.slug, "order": chapter.order}


@router.put("/chapters/{chapter_id}")
def update_chapter(
    chapter_id: int, data: ChapterIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    chapter = get_or_404(db, Chapter, chapter_id, "Chapitre")
    previous_threshold = chapter.pass_threshold
    for field, value in data.model_dump(exclude={"slug", "order"}).items():
        setattr(chapter, field, value)
    if data.slug and data.slug != chapter.slug:
        chapter.slug = unique_slug(db, Chapter, data.slug)
    if data.order is not None and data.order != chapter.order:
        move_to(chapter.module.chapters, chapter, data.order)
    if previous_threshold != chapter.pass_threshold:
        audit(db, admin, "chapter.threshold", chapter_id=chapter.id, old=previous_threshold, new=chapter.pass_threshold)
    audit(db, admin, "chapter.update", chapter_id=chapter.id)
    db.commit()
    return _chapter_full(chapter)


@router.delete("/chapters/{chapter_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_chapter(chapter_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    chapter = get_or_404(db, Chapter, chapter_id, "Chapitre")
    module = chapter.module
    audit(db, admin, "chapter.delete", title=chapter.title)
    module.chapters.remove(chapter)
    for n, c in enumerate(sorted(module.chapters, key=lambda c: c.order), start=1):
        c.order = n
    db.commit()


# --- Leçons -----------------------------------------------------------------------------------


@router.post("/chapters/{chapter_id}/lessons", status_code=status.HTTP_201_CREATED)
def create_lesson(
    chapter_id: int, data: LessonIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    chapter = get_or_404(db, Chapter, chapter_id, "Chapitre")
    lesson = Lesson(key=f"admin-{uuid.uuid4().hex[:8]}", order=0, **data.model_dump(exclude={"order"}))
    chapter.lessons.append(lesson)
    move_to(chapter.lessons, lesson, data.order)
    audit(db, admin, "lesson.create", chapter_id=chapter.id, title=data.title)
    db.commit()
    return {"id": lesson.id, "order": lesson.order}


@router.put("/lessons/{lesson_id}")
def update_lesson(
    lesson_id: int, data: LessonIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    lesson = get_or_404(db, Lesson, lesson_id, "Leçon")
    for field, value in data.model_dump(exclude={"order"}).items():
        setattr(lesson, field, value)
    if data.order is not None and data.order != lesson.order:
        move_to(lesson.chapter.lessons, lesson, data.order)
    audit(db, admin, "lesson.update", lesson_id=lesson.id)
    db.commit()
    return {"id": lesson.id, "order": lesson.order}


@router.delete("/lessons/{lesson_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_lesson(lesson_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    lesson = get_or_404(db, Lesson, lesson_id, "Leçon")
    chapter = lesson.chapter
    chapter.lessons.remove(lesson)
    for n, les in enumerate(sorted(chapter.lessons, key=lambda x: x.order), start=1):
        les.order = n
    audit(db, admin, "lesson.delete", chapter_id=chapter.id)
    db.commit()


# --- Vidéos -----------------------------------------------------------------------------------


def _apply_video(video: Video, data: VideoIn) -> None:
    video.title = data.title
    video.source = data.source
    video.url = data.url
    video.youtube_id = youtube_id_from(data.url) if data.source == "youtube" else None
    if data.source == "youtube" and not video.youtube_id:
        raise HTTPException(422, "Lien YouTube invalide : utilisez l'adresse de la vidéo (youtube.com/watch?v=...).")
    video.channel = data.channel
    video.duration_label = data.duration_label
    video.description = data.description
    video.verified_at = date.today() if data.verified else None


@router.post("/chapters/{chapter_id}/videos", status_code=status.HTTP_201_CREATED)
def create_video(
    chapter_id: int, data: VideoIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    chapter = get_or_404(db, Chapter, chapter_id, "Chapitre")
    video = Video(order=len(chapter.videos) + 1, language="fr")
    _apply_video(video, data)
    chapter.videos.append(video)
    audit(db, admin, "video.create", chapter_id=chapter.id, title=data.title)
    db.commit()
    return video_dict(video)


@router.put("/videos/{video_id}")
def update_video(video_id: int, data: VideoIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    video = get_or_404(db, Video, video_id, "Vidéo")
    _apply_video(video, data)
    audit(db, admin, "video.update", video_id=video.id)
    db.commit()
    return video_dict(video)


@router.delete("/videos/{video_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_video(video_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    video = get_or_404(db, Video, video_id, "Vidéo")
    audit(db, admin, "video.delete", video_id=video.id)
    db.delete(video)
    db.commit()


# --- Exercices --------------------------------------------------------------------------------


@router.post("/chapters/{chapter_id}/exercises", status_code=status.HTTP_201_CREATED)
def create_exercise(
    chapter_id: int, data: ExerciseIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    chapter = get_or_404(db, Chapter, chapter_id, "Chapitre")
    exercise = Exercise(key=f"admin-{uuid.uuid4().hex[:8]}", order=len(chapter.exercises) + 1, **data.model_dump())
    chapter.exercises.append(exercise)
    audit(db, admin, "exercise.create", chapter_id=chapter.id, title=data.title)
    db.commit()
    return {"id": exercise.id}


@router.put("/exercises/{exercise_id}")
def update_exercise(
    exercise_id: int, data: ExerciseIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    exercise = get_or_404(db, Exercise, exercise_id, "Exercice")
    for field, value in data.model_dump().items():
        setattr(exercise, field, value)
    audit(db, admin, "exercise.update", exercise_id=exercise.id)
    db.commit()
    return {"id": exercise.id}


@router.delete("/exercises/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_exercise(exercise_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    exercise = get_or_404(db, Exercise, exercise_id, "Exercice")
    audit(db, admin, "exercise.delete", exercise_id=exercise.id)
    db.delete(exercise)
    db.commit()


# --- Quiz -------------------------------------------------------------------------------------


def _fill_quiz(quiz: Quiz, data: QuizIn) -> None:
    quiz.kind = data.kind
    quiz.title = data.title
    quiz.description = data.description
    quiz.questions.clear()
    for order, q in enumerate(data.questions, start=1):
        question = Question(order=order, type=q.type, prompt_md=q.prompt_md, code=q.code or None,
                            explanation_md=q.explanation_md, review_kind=q.review_kind, points=q.points)
        for c_order, c in enumerate(q.choices, start=1):
            question.choices.append(Choice(order=c_order, text=c.text, is_correct=c.is_correct))
        quiz.questions.append(question)


@router.post("/chapters/{chapter_id}/quizzes", status_code=status.HTTP_201_CREATED)
def create_quiz(chapter_id: int, data: QuizIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    chapter = get_or_404(db, Chapter, chapter_id, "Chapitre")
    if any(q.kind == data.kind for q in chapter.quizzes):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ce chapitre possède déjà un quiz de ce type : modifiez-le.")
    quiz = Quiz(kind=data.kind, title=data.title)
    _fill_quiz(quiz, data)
    chapter.quizzes.append(quiz)
    audit(db, admin, "quiz.create", chapter_id=chapter.id, kind=data.kind)
    db.commit()
    return {"id": quiz.id}


@router.put("/quizzes/{quiz_id}")
def update_quiz(quiz_id: int, data: QuizIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    quiz = get_or_404(db, Quiz, quiz_id, "Quiz")
    if data.kind != quiz.kind and any(q.kind == data.kind for q in quiz.chapter.quizzes if q.id != quiz.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Un autre quiz de ce type existe déjà pour ce chapitre.")
    _fill_quiz(quiz, data)
    audit(db, admin, "quiz.update", quiz_id=quiz.id, questions=len(data.questions))
    db.commit()
    return {"id": quiz.id}


@router.delete("/quizzes/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quiz(quiz_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    quiz = get_or_404(db, Quiz, quiz_id, "Quiz")
    audit(db, admin, "quiz.delete", quiz_id=quiz.id)
    db.delete(quiz)
    db.commit()


# --- TP et projets ----------------------------------------------------------------------------


@router.post("/chapters/{chapter_id}/assignments", status_code=status.HTTP_201_CREATED)
def create_assignment(
    chapter_id: int, data: AssignmentIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    chapter = get_or_404(db, Chapter, chapter_id, "Chapitre")
    assignment = Assignment(
        key=f"admin-{uuid.uuid4().hex[:8]}", order=len(chapter.assignments) + 1, **data.model_dump()
    )
    chapter.assignments.append(assignment)
    audit(db, admin, "assignment.create", chapter_id=chapter.id, title=data.title)
    db.commit()
    return {"id": assignment.id}


@router.put("/assignments/{assignment_id}")
def update_assignment(
    assignment_id: int, data: AssignmentIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    assignment = get_or_404(db, Assignment, assignment_id, "Projet")
    for field, value in data.model_dump().items():
        if assignment.kind == "projet_module" and field == "kind":
            continue
        setattr(assignment, field, value)
    audit(db, admin, "assignment.update", assignment_id=assignment.id)
    db.commit()
    return {"id": assignment.id}


@router.delete("/assignments/{assignment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_assignment(assignment_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    assignment = get_or_404(db, Assignment, assignment_id, "Projet")
    audit(db, admin, "assignment.delete", assignment_id=assignment.id)
    db.delete(assignment)
    db.commit()


# --- Fichiers (vidéos originales, datasets) ---------------------------------------------------

UPLOAD_RULES = {
    "video": ({".mp4", ".webm", ".mov"}, "MAX_VIDEO_MB"),
    "dataset": ({".csv", ".xlsx", ".json", ".parquet", ".txt", ".zip"}, "MAX_DATASET_MB"),
}


@router.post("/uploads", status_code=status.HTTP_201_CREATED)
async def upload_file(
    kind: str = Query(..., pattern="^(video|dataset)$"),
    file: UploadFile = File(...),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    settings = get_settings()
    extensions, limit_attr = UPLOAD_RULES[kind]
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in extensions:
        raise HTTPException(422, f"Format non accepté. Formats autorisés : {', '.join(sorted(extensions))}.")
    limit = getattr(settings, limit_attr) * 1024 * 1024
    folder = settings.MEDIA_DIR / f"{kind}s"
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{suffix}"
    target = folder / name
    size = 0
    with target.open("wb") as out:
        while chunk := await file.read(1024 * 1024):
            size += len(chunk)
            if size > limit:
                out.close()
                target.unlink(missing_ok=True)
                raise HTTPException(413, f"Fichier trop volumineux (maximum {getattr(settings, limit_attr)} Mo).")
            out.write(chunk)
    audit(db, admin, "upload", kind=kind, name=file.filename, size=size)
    db.commit()
    return {"url": f"/api/media/{kind}s/{name}", "name": file.filename, "size": size}
