from tests.conftest import register


def test_inscription_connexion_et_deconnexion(client):
    user = register(client)
    assert user["role"] == "learner"
    assert client.get("/api/auth/me").json()["email"] == "lina@academy.example"

    assert client.post("/api/auth/logout").status_code == 204
    client.cookies.clear()
    assert client.get("/api/auth/me").status_code == 401

    response = client.post("/api/auth/login", json={"email": "LINA@academy.example", "password": "Python2026"})
    assert response.status_code == 200
    assert response.json()["access_token"]
    assert client.get("/api/modules").status_code == 200


def test_jeton_bearer_accepte(client):
    token = client.post(
        "/api/auth/register", json={"email": "api@academy.example", "full_name": "Client API", "password": "Python2026"}
    ).json()["access_token"]
    client.cookies.clear()
    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200


def test_email_deja_utilise(client):
    register(client)
    response = client.post(
        "/api/auth/register", json={"email": "lina@academy.example", "full_name": "Autre", "password": "Python2026"}
    )
    assert response.status_code == 409


def test_mauvais_mot_de_passe(client):
    register(client)
    client.cookies.clear()
    response = client.post("/api/auth/login", json={"email": "lina@academy.example", "password": "mauvais1"})
    assert response.status_code == 401
    assert "incorrect" in response.json()["detail"]


def test_politique_mot_de_passe(client):
    response = client.post(
        "/api/auth/register", json={"email": "faible@academy.example", "full_name": "Test", "password": "motdepasse"}
    )
    assert response.status_code == 422


def test_limitation_tentatives_connexion(client):
    register(client)
    client.cookies.clear()
    codes = [
        client.post("/api/auth/login", json={"email": "lina@academy.example", "password": "faux12345"}).status_code
        for _ in range(11)
    ]
    assert codes[-1] == 429


def test_routes_protegees(client):
    assert client.get("/api/modules").status_code == 401
    assert client.get("/api/me/dashboard").status_code == 401


def test_changement_mot_de_passe(learner):
    response = learner.post("/api/auth/me/password", json={"current_password": "Python2026", "new_password": "Pandas2026"})
    assert response.status_code == 204
    learner.cookies.clear()
    ok = learner.post("/api/auth/login", json={"email": "lina@academy.example", "password": "Pandas2026"})
    assert ok.status_code == 200
