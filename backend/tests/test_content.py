"""Qualité du contenu pédagogique : structure, exercices exécutables, corrections complètes."""

import contextlib
import io
import re
from pathlib import Path

import pytest
import yaml
from sqlalchemy import select

from app.core.config import get_settings
from app.models import Chapter, LessonCompletion, Module, User
from app.models.curriculum import LESSON_KINDS
from app.services.content_loader import load_all

CHAPTER_DIR = get_settings().CONTENT_DIR / "modules" / "m01" / "c01"
SPEC = yaml.safe_load((CHAPTER_DIR / "chapter.yaml").read_text(encoding="utf-8"))


def _run(code: str) -> tuple[dict, str]:
    namespace: dict = {"__name__": "__main__"}
    buffer = io.StringIO()
    with contextlib.redirect_stdout(buffer):
        exec(compile(code, "<code>", "exec"), namespace)  # noqa: S102 - contenu pédagogique de confiance
    return namespace, buffer.getvalue()


def test_programme_complet(db):
    modules = db.scalars(select(Module).order_by(Module.order)).all()
    assert len(modules) == 12
    assert [m.week for m in modules] == list(range(1, 13))
    assert sum(len(m.chapters) for m in modules) == 81
    assert all(m.objectives and m.assignments for m in modules)
    published = db.scalars(select(Chapter).where(Chapter.status == "published")).all()
    assert [c.slug for c in published] == ["m01-c01-fondamentaux-python"]


def test_structure_du_chapitre_1(db):
    chapter = db.scalar(select(Chapter).where(Chapter.slug == "m01-c01-fondamentaux-python"))
    assert [lesson.kind for lesson in chapter.lessons] == list(LESSON_KINDS)
    assert {q.kind: len(q.questions) for q in chapter.quizzes} == {"validation": 6, "final": 12}
    assert len(chapter.exercises) == 8
    assert {e.difficulty for e in chapter.exercises} == {"facile", "intermediaire", "avance"}
    assert sorted(a.kind for a in chapter.assignments) == ["projet", "tp"]
    youtube = [v for v in chapter.videos if v.source == "youtube"]
    assert len(youtube) == 4 and all(v.youtube_id and v.verified_at for v in youtube)
    assert any(v.source == "placeholder" for v in chapter.videos)


@pytest.mark.parametrize("exercise", SPEC["exercises"], ids=[e["key"] for e in SPEC["exercises"]])
def test_exercice_solution_valide_et_commentee(exercise):
    namespace, output = _run(exercise["solution"])
    namespace.update(_sortie_=output, _code_=exercise["solution"])
    exec(exercise["check"], namespace)  # noqa: S102

    lines = exercise["solution"].rstrip("\n").split("\n")
    explained = {int(k) for k in exercise["explanations"]}
    missing = [n for n, line in enumerate(lines, 1) if line.strip() and n not in explained]
    assert not missing, f"Lignes sans explication : {missing}"

    starter_ns, starter_out = _run(exercise["starter_code"])
    starter_ns.update(_sortie_=starter_out, _code_=exercise["starter_code"])
    with pytest.raises(AssertionError):
        exec(exercise["check"], starter_ns)  # noqa: S102
    assert len(exercise["hints"]) >= 3


@pytest.mark.parametrize("assignment", SPEC["assignments"], ids=[a["key"] for a in SPEC["assignments"]])
def test_tp_et_projet_executables(assignment):
    data = re.search(r"```python-run\n(.*?)```", assignment["context"], re.S).group(1)
    solution = re.search(r"```python\n(.*?)```", assignment["solution"], re.S).group(1)
    _, output = _run(data + "\n" + solution)
    expected = {"m01-c01-tp-ventes": "4149.00", "m01-c01-projet-commerciaux": "Rachid (+42%)"}[assignment["key"]]
    assert expected in output


def test_blocs_executables_des_lecons():
    for path in sorted((CHAPTER_DIR / "lessons").glob("*.md")):
        for block in re.findall(r"```python-run\n(.*?)```", path.read_text(encoding="utf-8"), re.S):
            if 'stock["café"]' in block:
                with pytest.raises(KeyError):
                    _run(block)
            else:
                _run(block)


def test_jeux_de_donnees_presents():
    static = get_settings().STATIC_DIR
    urls = [e.get("dataset_url") for e in SPEC["exercises"]] + [a.get("dataset_url") for a in SPEC["assignments"]]
    for url in filter(None, urls):
        assert (static / url.removeprefix("/api/static/")).exists(), url


def test_rechargement_conserve_la_progression(db):
    chapter = db.scalar(select(Chapter).where(Chapter.slug == "m01-c01-fondamentaux-python"))
    user = User(email="test@academy.example", full_name="Test", password_hash="x")
    db.add(user)
    db.flush()
    lesson_id = chapter.lessons[0].id
    db.add(LessonCompletion(user_id=user.id, lesson_id=lesson_id))
    db.commit()
    load_all(db, get_settings().CONTENT_DIR, force=True)
    db.expire_all()
    assert db.scalar(select(LessonCompletion).where(LessonCompletion.lesson_id == lesson_id)) is not None


def test_telechargement_dataset(client):
    response = client.get("/api/static/datasets/ventes_boutique.csv")
    assert response.status_code == 200 and "Thé vert gunpowder" in response.text


def test_contenu_sans_lien_video_invente():
    for video in SPEC["videos"]:
        if video.get("source", "youtube") == "youtube":
            assert video["url"].startswith("https://www.youtube.com/watch?v=")
            assert video.get("verified_at"), f"Vidéo non vérifiée : {video['title']}"
    assert Path(CHAPTER_DIR / "lessons" / "04-videos.md").exists()
