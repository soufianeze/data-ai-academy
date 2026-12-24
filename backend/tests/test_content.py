"""Chargement du programme en base. Les tests fichier par fichier sont dans tests/contenu/."""

from sqlalchemy import select

from app.core.config import get_settings
from app.models import Chapter, LessonCompletion, Module, User
from app.models.curriculum import LESSON_KINDS
from app.services.content_loader import load_all

from .contenu.chapitres import CHAPITRES


def test_programme_complet(db):
    modules = db.scalars(select(Module).order_by(Module.order)).all()
    assert len(modules) == 12
    assert [m.week for m in modules] == list(range(1, 13))
    assert sum(len(m.chapters) for m in modules) == 81
    assert all(m.objectives and m.assignments for m in modules)
    published = db.scalars(select(Chapter).where(Chapter.status == "published")).all()
    assert {c.slug for c in published} == {slug for slug, _, _ in CHAPITRES}


def test_structure_des_chapitres_en_base(db):
    for slug, _, _ in CHAPITRES:
        chapter = db.scalar(select(Chapter).where(Chapter.slug == slug))
        assert [lesson.kind for lesson in chapter.lessons] == list(LESSON_KINDS), slug
        assert {q.kind: len(q.questions) for q in chapter.quizzes} == {"validation": 6, "final": 12}, slug
        assert len(chapter.exercises) == 8, slug
        assert sorted(a.kind for a in chapter.assignments) == ["projet", "tp"], slug
        assert any(v.source == "placeholder" for v in chapter.videos), slug


def test_videos_verifiees_du_chapitre_1(db):
    chapter = db.scalar(select(Chapter).where(Chapter.slug == "m01-c01-fondamentaux-python"))
    youtube = [v for v in chapter.videos if v.source == "youtube"]
    assert len(youtube) == 4 and all(v.youtube_id and v.verified_at for v in youtube)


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
