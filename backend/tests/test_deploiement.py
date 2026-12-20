"""Comportements propres à l'hébergement en ligne : URL de base, démarrage, secrets."""

import pytest
from sqlalchemy import select

from app.cli import seed
from app.core.config import Settings
from app.models import AppSetting, Lesson


@pytest.mark.parametrize(
    "url, attendu",
    [
        (
            "postgres://u:p@ep-calme-1.eu-central-1.aws.neon.tech/neondb?sslmode=require",
            "postgresql+psycopg://u:p@ep-calme-1.eu-central-1.aws.neon.tech/neondb?sslmode=require",
        ),
        ("postgresql://u:p@hote/base", "postgresql+psycopg://u:p@hote/base"),
        ("  postgresql://u:p@hote/base\n", "postgresql+psycopg://u:p@hote/base"),
        ("postgresql+psycopg://u:p@hote/base", "postgresql+psycopg://u:p@hote/base"),
        ("sqlite:///academy.db", "sqlite:///academy.db"),
    ],
)
def test_url_de_base_normalisee(url, attendu):
    assert Settings(DATABASE_URL=url).DATABASE_URL == attendu


def test_production_refuse_les_secrets_par_defaut():
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        Settings(ENVIRONMENT="production").check_production_safety()
    with pytest.raises(RuntimeError, match="ADMIN_PASSWORD"):
        Settings(ENVIRONMENT="production", SECRET_KEY="x" * 40).check_production_safety()
    Settings(ENVIRONMENT="production", SECRET_KEY="x" * 40, ADMIN_PASSWORD="Un-Autre-Mot-2026").check_production_safety()


def test_redemarrage_ne_recharge_pas_un_contenu_inchange(db, capsys):
    seed(demo=False, skip_if_unchanged=True)
    assert "Contenu chargé" in capsys.readouterr().out
    empreinte = db.get(AppSetting, "content_hash")
    assert empreinte is not None and len(empreinte.value["sha256"]) == 64

    # Une modification faite dans l'espace administrateur survit au redémarrage suivant.
    lecon = db.scalars(select(Lesson).order_by(Lesson.id)).first()
    lecon.title = "Titre modifié par l'administrateur"
    db.commit()

    seed(demo=False, skip_if_unchanged=True)
    assert "Contenu inchangé" in capsys.readouterr().out
    db.expire_all()
    assert db.get(Lesson, lecon.id).title == "Titre modifié par l'administrateur"


def test_empreinte_differente_declenche_le_rechargement(db, capsys):
    seed(demo=False, skip_if_unchanged=True)
    capsys.readouterr()
    db.get(AppSetting, "content_hash").value = {"sha256": "ancienne-version"}
    db.commit()

    seed(demo=False, skip_if_unchanged=True)
    assert "Contenu chargé" in capsys.readouterr().out
