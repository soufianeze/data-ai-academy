"""Chargement du contenu pédagogique versionné (YAML + Markdown) dans la base.

Le contenu vit dans `backend/content/` :
- `curriculum.yaml` décrit les 12 modules, leurs chapitres et le projet majeur de chaque module ;
- `modules/mXX/cYY/chapter.yaml` + `lessons/*.md` décrivent un chapitre complet.

Les éléments portant une clé stable (leçons, exercices, TP/projets) sont mis à jour sur place :
recharger le contenu ne fait donc pas perdre la progression des apprenants.
"""

import re
from pathlib import Path

import yaml
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Assignment, Chapter, Choice, Exercise, Lesson, Module, Question, Quiz, Video
from app.models.curriculum import LESSON_KINDS

FRONT_MATTER = re.compile(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", re.S)
YOUTUBE_ID = re.compile(r"(?:v=|youtu\.be/|embed/)([A-Za-z0-9_-]{11})")


class ContentError(ValueError):
    pass


def read_markdown(path: Path) -> tuple[dict, str]:
    text = path.read_text(encoding="utf-8")
    match = FRONT_MATTER.match(text)
    if not match:
        return {}, text.strip()
    return yaml.safe_load(match.group(1)) or {}, match.group(2).strip()


def youtube_id_from(url: str | None) -> str | None:
    if not url:
        return None
    match = YOUTUBE_ID.search(url)
    return match.group(1) if match else None


def load_all(db: Session, content_dir: Path, force: bool = False) -> dict:
    """Charge (ou met à jour) l'ensemble du programme. Renvoie un résumé."""
    spec = yaml.safe_load((content_dir / "curriculum.yaml").read_text(encoding="utf-8"))
    summary = {"modules": 0, "chapters": 0, "full_chapters": 0}
    for m_order, mdata in enumerate(spec["modules"], start=1):
        module = _upsert_module(db, mdata, m_order)
        summary["modules"] += 1
        if mdata.get("project"):
            _upsert_assignment(db, {**mdata["project"], "kind": "projet_module"}, module_id=module.id,
                               key=f"{module.slug}-projet", order=1)
        for c_order, cdata in enumerate(mdata.get("chapters", []), start=1):
            chapter = _upsert_chapter(db, module, cdata, c_order)
            summary["chapters"] += 1
            if cdata.get("content"):
                folder = content_dir / cdata["content"]
                if force or not chapter.lessons:
                    load_chapter_content(db, chapter, folder)
                summary["full_chapters"] += 1
    db.commit()
    return summary


def _upsert_module(db: Session, data: dict, order: int) -> Module:
    module = db.scalar(select(Module).where(Module.slug == data["slug"]))
    if module is None:
        module = Module(slug=data["slug"])
        db.add(module)
    module.order = order
    module.week = data.get("week", order)
    module.title = data["title"]
    module.description_md = (data.get("description") or "").strip()
    module.objectives = data.get("objectives", [])
    module.skills = data.get("skills", [])
    module.icon = data.get("icon", "book-open")
    module.color = data.get("color", "#2952E3")
    module.duration_hours = data.get("duration_hours", 40)
    db.flush()
    return module


def _upsert_chapter(db: Session, module: Module, data: dict, order: int) -> Chapter:
    chapter = db.scalar(select(Chapter).where(Chapter.slug == data["slug"]))
    if chapter is None:
        chapter = Chapter(slug=data["slug"], status="draft")
        db.add(chapter)
    chapter.module_id = module.id
    chapter.order = order
    chapter.title = data["title"]
    chapter.summary = (data.get("summary") or "").strip()
    chapter.objectives = data.get("objectives", [])
    chapter.duration_minutes = data.get("duration_minutes", 240)
    if data.get("status"):
        chapter.status = data["status"]
    elif data.get("content"):
        chapter.status = "published"
    db.flush()
    return chapter


def load_chapter_content(db: Session, chapter: Chapter, folder: Path) -> None:
    spec = yaml.safe_load((folder / "chapter.yaml").read_text(encoding="utf-8"))
    _load_lessons(db, chapter, folder, spec.get("lessons", []))
    _load_videos(db, chapter, spec.get("videos", []))
    _load_exercises(db, chapter, spec.get("exercises", []))
    _load_quizzes(db, chapter, spec.get("quizzes", []))
    keys = []
    for i, data in enumerate(spec.get("assignments", []), start=1):
        key = data.get("key") or f"{chapter.slug}-{data['kind']}-{i}"
        keys.append(key)
        _upsert_assignment(db, data, chapter_id=chapter.id, key=key, order=i)
    db.expire(chapter, ["assignments"])
    for assignment in list(chapter.assignments):
        if assignment.key and assignment.key not in keys:
            chapter.assignments.remove(assignment)
    db.flush()


def _load_lessons(db: Session, chapter: Chapter, folder: Path, entries: list[dict]) -> None:
    existing = {lesson.key: lesson for lesson in chapter.lessons if lesson.key}
    keys = []
    for order, entry in enumerate(entries, start=1):
        path = folder / "lessons" / entry["file"]
        meta, body = read_markdown(path)
        kind = entry.get("kind") or meta.get("kind")
        if kind not in LESSON_KINDS:
            raise ContentError(f"{path}: type de leçon inconnu « {kind} »")
        key = path.stem
        keys.append(key)
        lesson = existing.get(key)
        if lesson is None:
            lesson = Lesson(key=key)
            chapter.lessons.append(lesson)
        lesson.order = order
        lesson.kind = kind
        lesson.title = meta.get("title") or entry.get("title") or kind.capitalize()
        lesson.body_md = body
        lesson.duration_minutes = int(meta.get("duration", 10))
        lesson.is_required = bool(meta.get("required", kind != "evaluation"))
    for key, lesson in existing.items():
        if key not in keys:
            chapter.lessons.remove(lesson)
    db.flush()


def _load_videos(db: Session, chapter: Chapter, entries: list[dict]) -> None:
    chapter.videos.clear()
    for order, data in enumerate(entries, start=1):
        source = data.get("source", "youtube")
        if source == "youtube" and not (data.get("youtube_id") or youtube_id_from(data.get("url"))):
            raise ContentError(f"Vidéo « {data.get('title')} » : identifiant YouTube introuvable")
        chapter.videos.append(
            Video(
                order=order,
                title=data["title"],
                source=source,
                url=data.get("url"),
                youtube_id=data.get("youtube_id") or youtube_id_from(data.get("url")),
                channel=data.get("channel"),
                duration_label=data.get("duration"),
                language=data.get("language", "fr"),
                description=(data.get("description") or "").strip(),
                verified_at=data.get("verified_at"),
            )
        )
    db.flush()


def _load_exercises(db: Session, chapter: Chapter, entries: list[dict]) -> None:
    existing = {ex.key: ex for ex in chapter.exercises if ex.key}
    keys = []
    for order, data in enumerate(entries, start=1):
        key = data["key"]
        keys.append(key)
        ex = existing.get(key)
        if ex is None:
            ex = Exercise(key=key)
            chapter.exercises.append(ex)
        ex.order = order
        ex.title = data["title"]
        ex.difficulty = data.get("difficulty", "facile")
        ex.objective = (data.get("objective") or "").strip()
        ex.statement_md = (data.get("statement") or "").strip()
        ex.starter_code = (data.get("starter_code") or "").rstrip() + "\n"
        ex.hints = data.get("hints", [])
        ex.solution_code = (data.get("solution") or "").rstrip() + "\n"
        ex.solution_explanations = {str(k): v for k, v in (data.get("explanations") or {}).items()}
        ex.check_code = (data.get("check") or "").strip() or None
        ex.dataset_url = data.get("dataset_url")
        ex.dataset_name = data.get("dataset_name")
    for key, ex in existing.items():
        if key not in keys:
            chapter.exercises.remove(ex)
    db.flush()


def _load_quizzes(db: Session, chapter: Chapter, entries: list[dict]) -> None:
    by_kind = {quiz.kind: quiz for quiz in chapter.quizzes}
    kinds = []
    for data in entries:
        kind = data.get("kind", "final")
        kinds.append(kind)
        quiz = by_kind.get(kind)
        if quiz is None:
            quiz = Quiz(kind=kind, title=data["title"])
            chapter.quizzes.append(quiz)
        quiz.questions.clear()
        quiz.title = data["title"]
        quiz.description = (data.get("description") or "").strip()
        for q_order, qdata in enumerate(data.get("questions", []), start=1):
            _validate_question(chapter, qdata)
            question = Question(
                order=q_order,
                type=qdata.get("type", "single"),
                prompt_md=qdata["prompt"].strip(),
                code=(qdata.get("code") or "").rstrip() or None,
                explanation_md=(qdata.get("explanation") or "").strip(),
                review_kind=qdata.get("review"),
                points=qdata.get("points", 1),
            )
            for c_order, cdata in enumerate(qdata["choices"], start=1):
                question.choices.append(
                    Choice(order=c_order, text=str(cdata["text"]), is_correct=bool(cdata.get("correct", False)))
                )
            quiz.questions.append(question)
    for kind, quiz in by_kind.items():
        if kind not in kinds:
            chapter.quizzes.remove(quiz)
    db.flush()


def _validate_question(chapter: Chapter, qdata: dict) -> None:
    correct = sum(1 for c in qdata.get("choices", []) if c.get("correct"))
    qtype = qdata.get("type", "single")
    label = f"{chapter.slug} / « {qdata.get('prompt', '')[:50]} »"
    if len(qdata.get("choices", [])) < 2:
        raise ContentError(f"{label} : au moins deux réponses sont nécessaires")
    if qtype in ("single", "truefalse") and correct != 1:
        raise ContentError(f"{label} : une question à réponse unique doit avoir exactement une bonne réponse")
    if qtype == "multiple" and correct < 1:
        raise ContentError(f"{label} : au moins une bonne réponse est nécessaire")
    if qdata.get("review") and qdata["review"] not in LESSON_KINDS:
        raise ContentError(f"{label} : section à revoir inconnue « {qdata['review']} »")


def _upsert_assignment(db: Session, data: dict, *, key: str, order: int, chapter_id: int | None = None,
                       module_id: int | None = None) -> Assignment:
    assignment = db.scalar(select(Assignment).where(Assignment.key == key))
    if assignment is None:
        assignment = Assignment(key=key)
        db.add(assignment)
    assignment.chapter_id = chapter_id
    assignment.module_id = module_id
    assignment.order = order
    assignment.kind = data["kind"]
    assignment.title = data["title"]
    assignment.context_md = (data.get("context") or "").strip()
    assignment.objectives = data.get("objectives", [])
    assignment.steps = [
        {"title": s["title"], "instructions": (s.get("instructions") or "").strip()} for s in data.get("steps", [])
    ]
    assignment.deliverables = data.get("deliverables", [])
    assignment.criteria = data.get("criteria", [])
    assignment.dataset_url = data.get("dataset_url")
    assignment.dataset_name = data.get("dataset_name")
    assignment.solution_md = (data.get("solution") or "").strip()
    assignment.estimated_hours = data.get("estimated_hours", 2)
    db.flush()
    return assignment
