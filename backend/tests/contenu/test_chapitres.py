"""Qualité de chaque chapitre rédigé : structure, exercices exécutables, corrections complètes."""

import re

import pytest

from app.core.config import get_settings
from app.models.curriculum import LESSON_KINDS
from app.services.content_loader import read_markdown

from .chapitres import CHAPITRES, run

EXERCICES = [(slug, ex) for slug, _, spec in CHAPITRES for ex in spec.get("exercises", [])]
DEVOIRS = [(slug, a) for slug, _, spec in CHAPITRES for a in spec.get("assignments", [])]
BLOCS = [
    (f"{slug}/{path.name}#{i}", block)
    for slug, folder, _ in CHAPITRES
    for path in sorted((folder / "lessons").glob("*.md"))
    for i, block in enumerate(re.findall(r"```python-run\n(.*?)```", path.read_text(encoding="utf-8"), re.S), 1)
]
ERREUR_ATTENDUE = re.compile(r"#\s*erreur attendue\s*:\s*(\w+)")


@pytest.mark.parametrize("slug,folder,spec", CHAPITRES, ids=[c[0] for c in CHAPITRES])
def test_gabarit_du_chapitre(slug, folder, spec):
    kinds = [read_markdown(folder / "lessons" / e["file"])[0].get("kind") for e in spec["lessons"]]
    assert kinds == list(LESSON_KINDS), f"{slug} : sections {kinds}"
    assert len(spec["exercises"]) == 8, f"{slug} : 8 exercices attendus"
    assert {e["difficulty"] for e in spec["exercises"]} == {"facile", "intermediaire", "avance"}
    assert len({e["key"] for e in spec["exercises"]}) == 8, f"{slug} : clés d'exercice en double"
    sizes = {q["kind"]: len(q["questions"]) for q in spec["quizzes"]}
    assert sizes == {"validation": 6, "final": 12}, f"{slug} : {sizes}"
    for quiz in spec["quizzes"]:
        for q in quiz["questions"]:
            correct = sum(1 for c in q["choices"] if c.get("correct"))
            assert correct == 1 if q.get("type", "single") in ("single", "truefalse") else correct >= 1, q["prompt"]
            assert q.get("explanation"), f"{slug} : explication manquante pour « {q['prompt'][:40]} »"
            assert q.get("review") in (None, *LESSON_KINDS)
    assert sorted(a["kind"] for a in spec["assignments"]) == ["projet", "tp"]
    for video in spec.get("videos", []):
        if video.get("source", "youtube") == "youtube":
            assert video["url"].startswith("https://www.youtube.com/watch?v=") and video.get("verified_at")
    assert any(v.get("source") == "placeholder" for v in spec.get("videos", [])), f"{slug} : emplacement vidéo"


@pytest.mark.parametrize("slug,exercise", EXERCICES, ids=[f"{s}/{e['key']}" for s, e in EXERCICES])
def test_exercice_solution_valide_et_commentee(slug, exercise):
    run(exercise["solution"], exercise["check"])

    lines = exercise["solution"].rstrip("\n").split("\n")
    explained = {int(k) for k in exercise["explanations"]}
    missing = [n for n, line in enumerate(lines, 1) if line.strip() and n not in explained]
    assert not missing, f"Lignes sans explication : {missing}"
    assert not explained - set(range(1, len(lines) + 1)), "Explication d'une ligne inexistante"

    with pytest.raises(AssertionError):
        run(exercise["starter_code"], exercise["check"])
    assert len(exercise["hints"]) >= 3


@pytest.mark.parametrize("slug,assignment", DEVOIRS, ids=[f"{s}/{a['key']}" for s, a in DEVOIRS])
def test_tp_et_projet_executables(slug, assignment):
    data = re.search(r"```python-run\n(.*?)```", assignment["context"], re.S).group(1)
    solution = re.search(r"```python\n(.*?)```", assignment["solution"], re.S).group(1)
    _, output = run(data + "\n" + solution)
    assert assignment["expected"] in output, output[-800:]


@pytest.mark.parametrize("name,block", BLOCS, ids=[b[0] for b in BLOCS])
def test_blocs_executables_des_lecons(name, block):
    attendue = ERREUR_ATTENDUE.search(block) or ('stock["café"]' in block and re.match(r"(\w+)", "KeyError"))
    if attendue:
        with pytest.raises(Exception) as info:
            run(block)
        assert type(info.value).__name__ == attendue.group(1)
    else:
        run(block)


def test_jeux_de_donnees_presents():
    static = get_settings().STATIC_DIR
    for slug, _, spec in CHAPITRES:
        urls = [e.get("dataset_url") for e in spec["exercises"]] + [a.get("dataset_url") for a in spec["assignments"]]
        for url in filter(None, urls):
            assert (static / url.removeprefix("/api/static/")).exists(), f"{slug} : {url}"
