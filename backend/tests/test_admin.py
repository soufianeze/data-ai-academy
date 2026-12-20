"""Espace administrateur : règles, déblocage manuel, contenus, statistiques et exports."""

from tests.conftest import answers_for, chapter_ids, complete_required_lessons, register


def _setup_learner_ready_for_quiz(client, db):
    register(client)
    chapter = client.get(f"/api/chapters/{chapter_ids(db)[0]}").json()
    complete_required_lessons(client, chapter)
    return next(q["id"] for q in chapter["quizzes"] if q["kind"] == "final")


def test_routes_admin_interdites_aux_apprenants(learner):
    for url in ("/api/admin/stats", "/api/admin/learners", "/api/admin/rules", "/api/admin/content/tree"):
        assert learner.get(url).status_code == 403


def test_modification_du_seuil_global_et_par_chapitre(client, admin_client, db):
    quiz_id = _setup_learner_ready_for_quiz(client, db)
    rules = admin_client.get("/api/admin/rules").json()
    assert rules["pass_threshold"] == 80

    admin_client.put("/api/admin/rules", json={**rules, "pass_threshold": 100})
    r = client.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": answers_for(db, quiz_id, correct=11)}).json()
    assert r["passed"] is False and r["threshold"] == 100

    first_id = chapter_ids(db)[0]
    chapter = admin_client.get(f"/api/admin/chapters/{first_id}").json()
    payload = {k: chapter[k] for k in ("title", "summary", "objectives", "duration_minutes", "status")}
    admin_client.put(f"/api/admin/chapters/{first_id}", json={**payload, "pass_threshold": 50})
    r = client.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": answers_for(db, quiz_id, correct=7)}).json()
    assert r["passed"] is True and r["threshold"] == 50

    actions = [log["action"] for log in admin_client.get("/api/admin/audit").json()]
    assert "rules.update" in actions and "chapter.threshold" in actions


def test_tentatives_limitees_et_delai(client, admin_client, db):
    quiz_id = _setup_learner_ready_for_quiz(client, db)
    rules = admin_client.get("/api/admin/rules").json()
    admin_client.put("/api/admin/rules", json={**rules, "max_attempts": 1, "reveal_answers_on_fail": True})
    first = client.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": answers_for(db, quiz_id, correct=3)}).json()
    assert first["revealed"] is True and first["corrections"][0]["correct_choice_ids"]
    blocked = client.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": {}})
    assert blocked.status_code == 403 and "maximal" in blocked.json()["detail"]

    admin_client.put("/api/admin/rules", json={**rules, "max_attempts": 0, "cooldown_minutes": 30})
    delayed = client.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": {}})
    assert delayed.status_code == 403 and "Nouvelle tentative" in delayed.json()["detail"]


def test_deblocage_manuel(client, admin_client, db):
    learner = register(client)
    third_id = chapter_ids(db)[2]
    assert client.get(f"/api/chapters/{third_id}").json()["access"] == "locked"

    lesson = {"kind": "theorie", "title": "Introduction", "body_md": "Contenu"}
    admin_client.post(f"/api/admin/chapters/{third_id}/lessons", json=lesson)
    chapter = admin_client.get(f"/api/admin/chapters/{third_id}").json()
    payload = {k: chapter[k] for k in ("title", "summary", "objectives", "duration_minutes")}
    admin_client.put(f"/api/admin/chapters/{third_id}", json={**payload, "status": "published"})

    unlocked = admin_client.post(f"/api/admin/learners/{learner['id']}/unlock", json={"chapter_id": third_id}).json()
    assert unlocked["status"] == "available" and unlocked["manually_unlocked"] is True
    assert client.get(f"/api/chapters/{third_id}").json()["access"] == "full"

    detail = admin_client.get(f"/api/admin/learners/{learner['id']}").json()
    statuses = [c["status"] for c in detail["modules"][0]["chapters"]]
    assert statuses[:3] == ["available", "locked", "available"]

    admin_client.delete(f"/api/admin/learners/{learner['id']}/unlock/{third_id}")
    assert client.get(f"/api/chapters/{third_id}").json()["access"] == "locked"


def test_gestion_des_contenus(admin_client):
    module = admin_client.post("/api/admin/modules", json={"title": "Module de test", "week": 13}).json()
    assert module["order"] == 13
    chapter = admin_client.post(
        f"/api/admin/modules/{module['id']}/chapters", json={"title": "Chapitre de test", "status": "published"}
    ).json()
    quiz = {
        "kind": "final",
        "title": "Évaluation",
        "questions": [
            {"type": "single", "prompt_md": "Deux bonnes réponses ?", "choices": [
                {"text": "A", "is_correct": True}, {"text": "B", "is_correct": True}]}
        ],
    }
    assert admin_client.post(f"/api/admin/chapters/{chapter['id']}/quizzes", json=quiz).status_code == 422
    quiz["questions"][0]["choices"][1]["is_correct"] = False
    assert admin_client.post(f"/api/admin/chapters/{chapter['id']}/quizzes", json=quiz).status_code == 201
    assert admin_client.post(f"/api/admin/chapters/{chapter['id']}/quizzes", json=quiz).status_code == 409

    bad_video = {"title": "Vidéo", "source": "youtube", "url": "https://example.com/video"}
    assert admin_client.post(f"/api/admin/chapters/{chapter['id']}/videos", json=bad_video).status_code == 422
    video = {"title": "Vidéo", "source": "youtube", "url": "https://www.youtube.com/watch?v=x_Jeyvw7n9I"}
    created = admin_client.post(f"/api/admin/chapters/{chapter['id']}/videos", json=video).json()
    assert created["youtube_id"] == "x_Jeyvw7n9I"

    exercise = {"title": "Exercice", "starter_code": "x = 1", "solution_code": "x = 2", "check_code": "assert x == 2"}
    assert admin_client.post(f"/api/admin/chapters/{chapter['id']}/exercises", json=exercise).status_code == 201

    upload = admin_client.post(
        "/api/admin/uploads?kind=dataset", files={"file": ("mesures.csv", b"a,b\n1,2\n", "text/csv")}
    ).json()
    assert upload["url"].startswith("/api/media/datasets/")
    assert admin_client.get(upload["url"]).status_code == 200
    refused = admin_client.post("/api/admin/uploads?kind=video", files={"file": ("x.exe", b"MZ", "application/x")})
    assert refused.status_code == 422

    full = admin_client.get(f"/api/admin/chapters/{chapter['id']}").json()
    assert len(full["quizzes"][0]["questions"]) == 1 and len(full["videos"]) == 1
    assert admin_client.delete(f"/api/admin/modules/{module['id']}").status_code == 204


def test_statistiques_et_exports(client, admin_client, db):
    quiz_id = _setup_learner_ready_for_quiz(client, db)
    client.post(f"/api/quizzes/{quiz_id}/attempts", json={"answers": answers_for(db, quiz_id)})
    stats = admin_client.get("/api/admin/stats").json()
    assert stats["learners"] == 1 and stats["chapters_validated"] == 1 and stats["pass_rate"] == 100.0
    assert stats["chapters"][0]["validated"] == 1

    progress = admin_client.get("/api/admin/export/progress.csv")
    assert progress.status_code == 200 and "text/csv" in progress.headers["content-type"]
    assert "Apprenant;E-mail;Progression (%)" in progress.text
    attempts = admin_client.get("/api/admin/export/attempts.csv")
    assert "Lina Haddad" in attempts.text and "Évaluation finale" in attempts.text


def test_revue_des_projets(client, admin_client, db):
    register(client)
    chapter = client.get(f"/api/chapters/{chapter_ids(db)[0]}").json()
    project = next(a for a in chapter["assignments"] if a["kind"] == "projet")
    sub = client.post(
        f"/api/assignments/{project['id']}/submissions", json={"repo_url": "https://git.example.com/lina/projet"}
    ).json()
    assert sub["submission"]["status"] == "soumis" and sub["new_badges"][0]["code"] == "batisseur"
    listing = admin_client.get("/api/admin/submissions").json()
    reviewed = admin_client.patch(
        f"/api/admin/submissions/{listing[0]['id']}", json={"status": "valide", "grade": 16, "feedback": "Très bien"}
    ).json()
    assert reviewed["status"] == "valide"
    assert client.get("/api/me/dashboard").json()["projects"]["validated"] == 1
