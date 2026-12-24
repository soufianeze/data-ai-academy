---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Exemple 1 : comment un framework trouve la bonne route

Un chemin comme `/v1/documents/{doc_id}` devient une expression régulière ; les morceaux entre accolades deviennent des groupes nommés.

```python-run
import re


def compiler(chemin):
    motif = re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", chemin)          # {doc_id} → (?P<doc_id>[^/]+)
    return re.compile(f"^{motif}$")


routes = [("GET", "/v1/documents"), ("GET", "/v1/documents/{doc_id}"), ("GET", "/v1/documents/{doc_id}/chunks/{numero}")]
compilees = [(m, c, compiler(c)) for m, c in routes]
for methode, url in [("GET", "/v1/documents/42"), ("GET", "/v1/documents/42/chunks/3"), ("GET", "/v1/documents"),
                     ("GET", "/v1/utilisateurs/7")]:
    trouve = next(((c, r.match(url).groupdict()) for m, c, r in compilees if m == methode and r.match(url)), None)
    print(f"{methode} {url:<28} → {trouve if trouve else '404 Not Found'}")
```

Les valeurs extraites sont des chaînes : c'est l'annotation de type de la fonction (`doc_id: int`) qui dit au framework de les convertir, et de répondre 422 si `"abc"` arrive à la place d'un entier.

## Exemple 2 : valider un corps à partir des annotations

```python-run
from dataclasses import MISSING, dataclass, fields


@dataclass
class DocumentCree:
    titre: str
    contenu: str
    categorie: str = "general"
    priorite: int = 1


def valider(classe, donnees):
    erreurs, valeurs = [], {}
    for champ in fields(classe):
        if champ.name not in donnees:
            if champ.default is MISSING:
                erreurs.append({"loc": ["body", champ.name], "msg": "champ obligatoire"})
            continue
        valeur = donnees[champ.name]
        if not isinstance(valeur, champ.type) or isinstance(valeur, bool):
            erreurs.append({"loc": ["body", champ.name], "msg": f"{champ.type.__name__} attendu"})
        else:
            valeurs[champ.name] = valeur
    return (422, {"detail": erreurs}) if erreurs else (200, classe(**valeurs))


print(valider(DocumentCree, {"titre": "Accord télétravail", "contenu": "..."}))
print(valider(DocumentCree, {"titre": "Accord", "priorite": "haute"}))
```

Toutes les erreurs sont collectées, pas seulement la première, et chacune indique **où** elle se trouve (`loc`) : c'est le format de réponse 422 de FastAPI, qui permet à une interface d'afficher l'erreur à côté du bon champ. Pydantic fait la même chose avec bien plus de types et de contraintes (longueurs, bornes, formats, modèles imbriqués).

## Exemple 3 : concevoir les routes d'un service

Pour un service qui gère des documents et produit leur résumé :

```text
POST   /v1/documents                     créer un document                 201 + Location
GET    /v1/documents?categorie=rh&limit=20&curseur=...   lister            200
GET    /v1/documents/{id}                lire                              200 / 404
PATCH  /v1/documents/{id}                modifier le titre ou la catégorie 200 / 404 / 422
DELETE /v1/documents/{id}                supprimer                         204 / 404
POST   /v1/documents/{id}/resumes        demander un résumé (long)         202 + identifiant de tâche
GET    /v1/taches/{id}                   état de la tâche                  200 : en_attente, en_cours, terminee, echec
```

Le résumé est une **action longue** : plutôt que d'attendre, la route crée une tâche et renvoie 202 (chapitre 1). L'état de la tâche est lui-même une ressource que le client consulte.
