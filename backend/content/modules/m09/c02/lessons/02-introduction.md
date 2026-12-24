---
title: Introduction théorique
kind: theorie
duration: 60
---

## 1. REST en quelques principes

Une API REST expose des **ressources** (des documents, des tickets, des utilisateurs), identifiées par des URL, que l'on manipule avec les **verbes** HTTP.

| Verbe | Usage | Exemple | Idempotent |
|---|---|---|---|
| GET | Lire | `GET /v1/documents/42` | Oui |
| POST | Créer, ou déclencher une action | `POST /v1/documents` | Non |
| PUT | Remplacer entièrement | `PUT /v1/documents/42` | Oui |
| PATCH | Modifier partiellement | `PATCH /v1/documents/42` | Pas forcément |
| DELETE | Supprimer | `DELETE /v1/documents/42` | Oui |

**Idempotent** : répéter la requête a le même effet que l'envoyer une fois. C'est ce qui permet de **réessayer** sans risque après une coupure réseau. Pour rendre un POST réessayable, on utilise une **clé d'idempotence** envoyée par le client.

Conventions de nommage : des noms au pluriel (`/documents`), pas de verbes dans l'URL (sauf pour les actions qui ne sont pas des ressources : `POST /v1/documents/42/resume`), des sous-ressources pour les relations (`/documents/42/chunks`).

## 2. Les codes de statut

| Code | Signification | Quand |
|---|---|---|
| 200 OK | Succès | Lecture, modification |
| 201 Created | Ressource créée | POST de création, avec l'en-tête `Location` |
| 202 Accepted | Accepté, traité plus tard | Tâche asynchrone |
| 204 No Content | Succès sans corps | DELETE |
| 400 Bad Request | Requête mal formée | JSON invalide |
| 401 Unauthorized | Non authentifié | Clé ou jeton absent ou invalide |
| 403 Forbidden | Authentifié mais non autorisé | Droits insuffisants |
| 404 Not Found | Ressource introuvable | |
| 409 Conflict | Conflit d'état | Doublon, version obsolète |
| 422 Unprocessable Entity | Données invalides | Échec de validation (FastAPI) |
| 429 Too Many Requests | Quota dépassé | Avec l'en-tête `Retry-After` |
| 500, 502, 503, 504 | Erreur côté serveur ou dépendance | |

Les erreurs ont un **format constant**, par exemple `{"detail": "..."}` ou une liste d'erreurs de validation, pour que les clients puissent les traiter.

## 3. Pagination, filtres, versions

- **Pagination** par `limit` et `offset`, simple, ou par **curseur** (un jeton opaque qui désigne la position), plus robuste quand les données changent pendant le parcours.
- **Filtres et tri** en paramètres de requête : `GET /v1/documents?categorie=rh&tri=-date`.
- **Versionnement** dans le chemin (`/v1/`) : une modification incompatible crée `/v2/`, et `/v1/` vit jusqu'à la migration des clients.

## 4. FastAPI

```python
from typing import Annotated
from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from pydantic import BaseModel, Field

app = FastAPI(title="API documents", version="1.0.0")


class DocumentCree(BaseModel):                                  # le corps attendu, validé par Pydantic
    titre: str = Field(min_length=3, max_length=200)
    contenu: str
    categorie: str = "general"


class Document(DocumentCree):                                   # le modèle de réponse
    id: int


BASE: dict[int, Document] = {}


def verifier_cle(x_api_key: Annotated[str | None, Header()] = None) -> str:   # une dépendance
    if x_api_key != "cle-de-test":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Clé d'API invalide")
    return x_api_key


@app.post("/v1/documents", response_model=Document, status_code=201)
def creer(doc: DocumentCree, _: Annotated[str, Depends(verifier_cle)]):
    nouveau = Document(id=len(BASE) + 1, **doc.model_dump())
    BASE[nouveau.id] = nouveau
    return nouveau


@app.get("/v1/documents/{doc_id}", response_model=Document)
def lire(doc_id: int, _: Annotated[str, Depends(verifier_cle)]):
    if doc_id not in BASE:
        raise HTTPException(404, "Document introuvable")
    return BASE[doc_id]


@app.get("/v1/documents", response_model=list[Document])
def lister(_: Annotated[str, Depends(verifier_cle)], limit: Annotated[int, Query(ge=1, le=100)] = 20, offset: int = 0):
    return list(BASE.values())[offset:offset + limit]
```

On lance le serveur avec `uvicorn main:app --reload`, et la documentation interactive est servie sur `/docs` (Swagger UI) et `/redoc`, générée à partir des annotations : types des paramètres, modèles Pydantic, codes de statut.

Ce que FastAPI fait pour vous :

- **Routage** : associer la méthode et le chemin à une fonction, extraire `doc_id` du chemin et le convertir en `int`.
- **Validation** : construire `DocumentCree` à partir du JSON ; en cas d'échec, répondre 422 avec la liste des erreurs.
- **Dépendances** (`Depends`) : exécuter `verifier_cle` avant la route et lui passer son résultat. On s'en sert pour l'authentification, la session de base de données, les quotas, la configuration.
- **Sérialisation** : filtrer la réponse selon `response_model` (pour ne jamais renvoyer un champ interne par erreur).
- **Asynchrone** : une route `async def` libère le serveur pendant qu'elle attend une entrée-sortie (un appel au LLM, par exemple).

## 5. L'authentification

- **Clé d'API** dans un en-tête (`X-API-Key`) : simple, pour les échanges entre services.
- **Jeton porteur** (`Authorization: Bearer <jeton>`), souvent un **JWT** signé, obtenu auprès d'un fournisseur d'identité (OAuth2, OpenID Connect) : pour les utilisateurs.
- Toujours en **HTTPS** ; les secrets dans des variables d'environnement ou un coffre, jamais dans le code ; des clés révocables et à droits limités.

## 6. Les tests

```python
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_creer_puis_lire():
    r = client.post("/v1/documents", json={"titre": "Accord", "contenu": "..."}, headers={"X-API-Key": "cle-de-test"})
    assert r.status_code == 201
    doc_id = r.json()["id"]
    assert client.get(f"/v1/documents/{doc_id}", headers={"X-API-Key": "cle-de-test"}).json()["titre"] == "Accord"


def test_sans_cle():
    assert client.get("/v1/documents/1").status_code == 401


def test_titre_trop_court():
    r = client.post("/v1/documents", json={"titre": "A", "contenu": "x"}, headers={"X-API-Key": "cle-de-test"})
    assert r.status_code == 422
```

`TestClient` appelle l'application sans serveur réseau. On teste le **contrat** : codes de statut, format des réponses, cas d'erreur. Les dépendances se remplacent dans les tests avec `app.dependency_overrides` (une fausse base, un faux LLM).

## À retenir

- Des ressources, des verbes, des codes de statut justes, des erreurs au format constant.
- Idempotence et clés d'idempotence pour pouvoir réessayer.
- Pagination, filtres et versionnement dès la première version.
- FastAPI : routage, validation Pydantic, dépendances, réponse filtrée, documentation OpenAPI automatique.
- Tester le contrat avec `TestClient`, en remplaçant les dépendances externes.
