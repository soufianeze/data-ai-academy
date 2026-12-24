"""Configuration des tests : base dédiée (SQLite par défaut, PostgreSQL via TEST_DATABASE_URL)."""

import contextlib
import os
import shutil
import sqlite3
import tempfile
from pathlib import Path

_dossier = Path(tempfile.mkdtemp(prefix="academy_test_"))  # un dossier par lancement : deux lancements simultanés ne se gênent pas
_db_file, _modele = _dossier / "academy_test.db", _dossier / "modele.db"
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", f"sqlite:///{_db_file}")
os.environ["BCRYPT_ROUNDS"] = "4"
os.environ["ENVIRONMENT"] = "test"
os.environ["DEMO_DATA"] = "false"
os.environ["MEDIA_DIR"] = str(_dossier / "media")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app import models  # noqa: E402,F401
from app.api.deps import login_limiter  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Chapter, Module  # noqa: E402
from app.seed import ensure_admin, ensure_rules  # noqa: E402
from app.services.content_loader import load_all  # noqa: E402

ADMIN = {"email": "admin@academy.example", "password": "Admin123!"}


def _preparer_base() -> None:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        load_all(db, get_settings().CONTENT_DIR)
        ensure_rules(db)
        ensure_admin(db)
        db.commit()


def _copier(source: Path, cible: Path) -> None:
    with contextlib.closing(sqlite3.connect(source)) as a, contextlib.closing(sqlite3.connect(cible)) as b:
        a.backup(b)


@pytest.fixture(autouse=True)
def fresh_database():
    """Chaque test part d'une base neuve. Avec SQLite, le programme complet n'est chargé
    qu'une fois par lancement, puis recopié à l'identique avant chaque test."""
    if engine.dialect.name != "sqlite":
        _preparer_base()
    else:
        if not _modele.exists():
            _preparer_base()
            engine.dispose()
            _copier(_db_file, _modele)
        engine.dispose()
        _copier(_modele, _db_file)
    login_limiter.hits.clear()
    yield


def pytest_unconfigure(config):
    engine.dispose()
    shutil.rmtree(_dossier, ignore_errors=True)


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def admin_client() -> TestClient:
    c = TestClient(app)
    response = c.post("/api/auth/login", json=ADMIN)
    assert response.status_code == 200, response.text
    return c


def register(client: TestClient, email: str = "lina@academy.example", name: str = "Lina Haddad") -> dict:
    response = client.post("/api/auth/register", json={"email": email, "full_name": name, "password": "Python2026"})
    assert response.status_code == 201, response.text
    return response.json()["user"]


@pytest.fixture
def learner(client):
    register(client)
    return client


def chapter_ids(db, module_order: int = 1) -> list[int]:
    module = db.scalar(select(Module).where(Module.order == module_order))
    return [c.id for c in sorted(module.chapters, key=lambda c: c.order)]


def first_chapter(db) -> Chapter:
    return db.get(Chapter, chapter_ids(db)[0])


def answers_for(db, quiz_id: int, correct: int | None = None) -> dict[str, list[int]]:
    """Réponses avec `correct` bonnes réponses (toutes si None), les autres fausses."""
    from app.models import Quiz

    quiz = db.get(Quiz, quiz_id)
    answers = {}
    for i, q in enumerate(quiz.questions):
        good = [c.id for c in q.choices if c.is_correct]
        bad = [c.id for c in q.choices if not c.is_correct][:1]
        answers[str(q.id)] = good if correct is None or i < correct else bad
    return answers


def complete_required_lessons(client: TestClient, chapter: dict) -> None:
    for lesson in chapter["lessons"]:
        if lesson["is_required"] and not lesson["completed"]:
            response = client.post(f"/api/lessons/{lesson['id']}/complete")
            assert response.status_code == 200, response.text
