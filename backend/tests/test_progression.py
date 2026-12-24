"""Règles de déblocage : premier chapitre ouvert, leçons obligatoires, seuil de 80 %, déblocage automatique."""

from tests.conftest import answers_for, chapter_ids, complete_required_lessons


def _final_quiz_id(chapter: dict) -> int:
    return next(q["id"] for q in chapter["quizzes"] if q["kind"] == "final")


def test_premier_chapitre_ouvert_les_autres_verrouilles(learner, db):
    modules = learner.get("/api/modules").json()
    assert len(modules) == 12
    first, second = modules[0]["chapters"][0], modules[0]["chapters"][1]
    assert first["status"] == "available"
    assert second["status"] == "locked"
    assert all(c["status"] == "locked" for m in modules[1:] for c in m["chapters"])

    detail = learner.get(f"/api/chapters/{second['id']}").json()
    assert detail["access"] == "locked"
    assert "lessons" not in detail
    assert "Validez le chapitre" in detail["unlock_hint"]
    assert detail["resume"]["id"] == first["id"]

    # Deux crans plus loin, le précédent est lui aussi verrouillé : on renvoie au chapitre ouvert.
    third = modules[0]["chapters"][2]
    detail = learner.get(f"/api/chapters/{third['id']}").json()
    assert detail["prev"]["id"] == second["id"]
    assert detail["resume"]["id"] == first["id"]


def test_evaluation_inaccessible_avant_les_lecons(learner, db):
    chapter = learner.get(f"/api/chapters/{chapter_ids(db)[0]}").json()
    quiz_id = _final_quiz_id(chapter)
    quiz = learner.get(f"/api/quizzes/{quiz_id}").json()
    assert quiz["can_attempt"] is False
    assert "Terminez d'abord" in quiz["reason"]
    assert all("is_correct" not in c for q in quiz["questions"] for c in q["choices"])
    response = learner.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": {}})
    assert response.status_code == 403


def test_parcours_complet_echec_puis_reussite(learner, db):
    first_id, second_id = chapter_ids(db)[:2]
    chapter = learner.get(f"/api/chapters/{first_id}").json()
    assert chapter["access"] == "full"
    assert [les["kind"] for les in chapter["lessons"]][0] == "objectifs"
    complete_required_lessons(learner, chapter)
    quiz_id = _final_quiz_id(chapter)

    # Échec : 7/12 (58,3 %) < 80 %
    fail = learner.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": answers_for(db, quiz_id, correct=7)}).json()
    assert fail["passed"] is False and fail["score"] == 58.3
    assert fail["chapter_validated"] is False
    assert fail["revealed"] is False
    assert all(c["correct_choice_ids"] is None for c in fail["corrections"])
    assert any(c["review_lesson"] for c in fail["corrections"] if not c["is_correct"])
    assert learner.get(f"/api/chapters/{second_id}").json()["access"] == "locked"

    # Réussite : 11/12 (91,7 %)
    ok = learner.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": answers_for(db, quiz_id, correct=11)}).json()
    assert ok["passed"] is True and ok["score"] == 91.7
    assert ok["chapter_validated"] is True
    assert ok["next_chapter"]["id"] == second_id
    assert ok["revealed"] is True
    codes = {b["code"] for b in ok["new_badges"]}
    assert {"premier-chapitre", "perseverance"} <= codes

    # Le chapitre validé reste accessible, avec score et date
    validated = learner.get(f"/api/chapters/{first_id}").json()
    assert validated["access"] == "full"
    assert validated["state"]["status"] == "validated"
    assert validated["state"]["validation_score"] == 91.7
    assert validated["state"]["validated_at"]

    # Le chapitre suivant est débloqué et son contenu est accessible
    nxt = learner.get(f"/api/chapters/{second_id}").json()
    assert nxt["state"]["status"] == "available" and nxt["access"] == "full"

    # Historique conservé
    quiz = learner.get(f"/api/quizzes/{quiz_id}").json()
    assert len(quiz["attempts"]) == 2 and quiz["best_score"] == 91.7
    past = learner.get(f"/api/quizzes/{quiz_id}/attempts/{fail['attempt_id']}").json()
    assert past["revealed"] is True  # chapitre validé : la correction complète est désormais visible

    dashboard = learner.get("/api/me/dashboard").json()
    assert dashboard["chapters_validated"] == 1
    assert dashboard["next_chapter"]["id"] == second_id
    assert dashboard["recent_attempts"][0]["passed"] is True


def test_quiz_formatif_coche_la_lecon(learner, db):
    chapter = learner.get(f"/api/chapters/{chapter_ids(db)[0]}").json()
    quiz_id = next(q["id"] for q in chapter["quizzes"] if q["kind"] == "validation")
    result = learner.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": answers_for(db, quiz_id, correct=2)}).json()
    assert result["revealed"] is True
    assert all(c["explanation_md"] for c in result["corrections"])
    after = learner.get(f"/api/chapters/{chapter['id']}").json()
    assert next(les for les in after["lessons"] if les["kind"] == "quiz")["completed"] is True
    assert after["state"]["status"] == "in_progress"


def test_lecon_et_quiz_d_un_chapitre_verrouille(learner, admin_client, db):
    second_id = chapter_ids(db)[1]
    lesson = admin_client.post(
        f"/api/admin/chapters/{second_id}/lessons", json={"kind": "theorie", "title": "Leçon test", "body_md": "Texte"}
    ).json()
    assert learner.post(f"/api/lessons/{lesson['id']}/complete").status_code == 403
    assert learner.get(f"/api/chapters/{second_id}/corrections").status_code == 403


def test_evaluation_non_cochable_manuellement(learner, db):
    chapter = learner.get(f"/api/chapters/{chapter_ids(db)[0]}").json()
    evaluation = next(les for les in chapter["lessons"] if les["kind"] == "evaluation")
    assert learner.post(f"/api/lessons/{evaluation['id']}/complete").status_code == 400


def test_temps_de_formation_et_exercices(learner, db):
    first_id = chapter_ids(db)[0]
    for _ in range(3):
        learner.post("/api/progress/heartbeat", json={"chapter_id": first_id, "seconds": 600})
    dashboard = learner.get("/api/me/dashboard").json()
    assert dashboard["total_time_seconds"] == 360  # plafonné à 120 s par pulsation
    chapter = learner.get(f"/api/chapters/{first_id}").json()
    for exercise in chapter["exercises"][:5]:
        r = learner.post(f"/api/exercises/{exercise['id']}/attempts", json={"code": "print(1)", "passed": True}).json()
    assert "codeur" in {b["code"] for b in r["new_badges"]}
    corrections = learner.get(f"/api/chapters/{first_id}/corrections").json()
    assert len(corrections["exercises"]) == 8 and corrections["exercises"][0]["explanations"]
