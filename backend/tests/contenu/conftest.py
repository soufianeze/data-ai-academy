"""Tests de contenu sans base de données : on neutralise la réinitialisation de la base."""

import os

import pytest

os.environ.setdefault("MPLBACKEND", "Agg")


@pytest.fixture(autouse=True)
def fresh_database():
    """Ces tests ne lisent que les fichiers de contenu : pas de base à préparer."""
    yield
