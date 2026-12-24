"""Découverte des chapitres rédigés déclarés dans curriculum.yaml."""

import contextlib
import io
import os
import tempfile
from pathlib import Path

import yaml

from app.core.config import get_settings

CONTENT_DIR: Path = get_settings().CONTENT_DIR
CURRICULUM = yaml.safe_load((CONTENT_DIR / "curriculum.yaml").read_text(encoding="utf-8"))


def chapitres_rediges() -> list[tuple[str, Path, dict]]:
    """(slug, dossier, chapter.yaml) de chaque chapitre déclarant `content:`."""
    result = []
    for module in CURRICULUM["modules"]:
        for chapter in module.get("chapters", []):
            if chapter.get("content"):
                folder = CONTENT_DIR / chapter["content"]
                spec = yaml.safe_load((folder / "chapter.yaml").read_text(encoding="utf-8"))
                result.append((chapter["slug"], folder, spec))
    return result


CHAPITRES = chapitres_rediges()


def run(code: str, check: str | None = None) -> tuple[dict, str]:
    """Exécute code puis, dans le même dossier et le même espace de noms, le test check.

    Le code s'exécute dans un dossier temporaire : les exemples qui écrivent des fichiers
    ne laissent rien dans le dépôt.
    """
    namespace: dict = {"__name__": "__main__"}
    buffer = io.StringIO()
    origine = os.getcwd()
    with tempfile.TemporaryDirectory() as dossier, contextlib.redirect_stdout(buffer):
        os.chdir(dossier)
        try:
            exec(compile(code, "<code>", "exec"), namespace)  # noqa: S102 - contenu pédagogique de confiance
            if check is not None:
                namespace.update(_sortie_=buffer.getvalue(), _code_=code)
                exec(check, namespace)  # noqa: S102
        finally:
            os.chdir(origine)
            try:
                import matplotlib.pyplot as plt

                plt.close("all")
            except ImportError:
                pass
    return namespace, buffer.getvalue()
