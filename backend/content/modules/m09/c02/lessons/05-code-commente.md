---
title: Code source commenté ligne par ligne
kind: code
duration: 40
---

Un mini-framework qui reproduit les mécanismes de FastAPI en une centaine de lignes : décorateurs de routes, paramètres de chemin et de requête convertis selon les annotations, corps validé à partir d'une `dataclass`, dépendances, exceptions HTTP, client de test, et une description des routes semblable à OpenAPI.

```python-run
import inspect
import json
import re
from dataclasses import MISSING, asdict, dataclass, fields, is_dataclass


class HTTPException(Exception):                                             # 1. une erreur qui porte son code HTTP
    def __init__(self, statut, detail):
        self.statut, self.detail = statut, detail


class Depends:                                                              # 2. marque un paramètre fourni par une dépendance
    def __init__(self, fonction):
        self.fonction = fonction


@dataclass
class Requete:
    methode: str
    chemin: str
    query: dict
    entetes: dict
    corps: dict | None


def convertir(valeur, type_, lieu, nom):                                    # 3. conversion selon l'annotation
    try:
        return type_(valeur) if type_ in (int, float) else valeur
    except ValueError:
        raise HTTPException(422, [{"loc": [lieu, nom], "msg": f"{type_.__name__} attendu"}])


def valider_corps(classe, donnees):                                         # 4. validation du corps
    if not isinstance(donnees, dict):
        raise HTTPException(422, [{"loc": ["body"], "msg": "objet JSON attendu"}])
    erreurs = [{"loc": ["body", f.name], "msg": "champ obligatoire"} for f in fields(classe)
               if f.name not in donnees and f.default is MISSING]
    erreurs += [{"loc": ["body", f.name], "msg": f"{f.type.__name__} attendu"} for f in fields(classe)
                if f.name in donnees and (not isinstance(donnees[f.name], f.type) or isinstance(donnees[f.name], bool))]
    if erreurs:
        raise HTTPException(422, erreurs)
    return classe(**{k: v for k, v in donnees.items() if k in {f.name for f in fields(classe)}})


class MiniAPI:
    def __init__(self, titre):
        self.titre, self.routes = titre, []

    def route(self, methode, chemin, statut=200):                           # 5. le décorateur
        motif = re.compile("^" + re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", chemin) + "$")

        def enregistrer(fonction):
            self.routes.append((methode, chemin, motif, fonction, statut))
            return fonction
        return enregistrer

    def get(self, chemin, **k):
        return self.route("GET", chemin, **k)

    def post(self, chemin, **k):
        return self.route("POST", chemin, **k)

    def delete(self, chemin, **k):
        return self.route("DELETE", chemin, **k)

    def resoudre(self, fonction, requete, params_chemin):                   # 6. construire les arguments d'une fonction
        arguments = {}
        for nom, p in inspect.signature(fonction).parameters.items():
            if isinstance(p.default, Depends):
                arguments[nom] = p.default.fonction(**self.resoudre(p.default.fonction, requete, params_chemin))
            elif nom in params_chemin:
                arguments[nom] = convertir(params_chemin[nom], p.annotation, "path", nom)
            elif is_dataclass(p.annotation):
                arguments[nom] = valider_corps(p.annotation, requete.corps)
            elif nom.startswith("x_"):                                      # x_api_key ← en-tête X-Api-Key
                arguments[nom] = requete.entetes.get(nom.replace("_", "-").title())
            elif nom in requete.query:
                arguments[nom] = convertir(requete.query[nom], p.annotation, "query", nom)
            elif p.default is not inspect.Parameter.empty:
                arguments[nom] = p.default
            else:
                raise HTTPException(422, [{"loc": ["query", nom], "msg": "champ obligatoire"}])
        return arguments

    def traiter(self, requete):                                             # 7. le cycle d'une requête
        chemin_connu = False
        for methode, _, motif, fonction, statut in self.routes:
            trouve = motif.match(requete.chemin)
            if not trouve:
                continue
            chemin_connu = True
            if methode != requete.methode:
                continue
            try:
                resultat = fonction(**self.resoudre(fonction, requete, trouve.groupdict()))
            except HTTPException as e:
                return e.statut, {"detail": e.detail}
            if is_dataclass(resultat):
                resultat = asdict(resultat)
            elif isinstance(resultat, list):
                resultat = [asdict(r) if is_dataclass(r) else r for r in resultat]
            return statut, json.loads(json.dumps(resultat))                 # la réponse passe par JSON, comme sur le réseau
        return (405, {"detail": "Méthode non autorisée"}) if chemin_connu else (404, {"detail": "Not Found"})

    def openapi(self):                                                      # 8. la description des routes
        doc = {}
        for methode, chemin, _, fonction, statut in self.routes:
            params = {n: getattr(p.annotation, "__name__", str(p.annotation))
                      for n, p in inspect.signature(fonction).parameters.items() if not isinstance(p.default, Depends)}
            doc[f"{methode} {chemin}"] = {"fonction": fonction.__name__, "succes": statut, "parametres": params}
        return doc


class ClientDeTest:                                                         # 9. l'équivalent de TestClient
    def __init__(self, app):
        self.app = app

    def requete(self, methode, url, json=None, headers=None):
        chemin, _, qs = url.partition("?")
        query = dict(p.split("=", 1) for p in qs.split("&") if p)
        return self.app.traiter(Requete(methode, chemin, query, headers or {}, json))

    def get(self, url, **k):
        return self.requete("GET", url, **k)

    def post(self, url, **k):
        return self.requete("POST", url, **k)

    def delete(self, url, **k):
        return self.requete("DELETE", url, **k)


# ---------------------------------------------------------------------------- 10. une application avec ce framework
app = MiniAPI("API documents")
BASE = {}


@dataclass
class DocumentCree:
    titre: str
    contenu: str
    categorie: str = "general"


def verifier_cle(x_api_key: str = None):
    if x_api_key != "cle-de-test":
        raise HTTPException(401, "Clé d'API invalide")
    return x_api_key


@app.post("/v1/documents", statut=201)
def creer(doc: DocumentCree, cle: str = Depends(verifier_cle)):
    if len(doc.titre) < 3:
        raise HTTPException(422, [{"loc": ["body", "titre"], "msg": "au moins 3 caractères"}])
    BASE[len(BASE) + 1] = {"id": len(BASE) + 1, **asdict(doc)}
    return BASE[len(BASE)]


@app.get("/v1/documents/{doc_id}")
def lire(doc_id: int, cle: str = Depends(verifier_cle)):
    if doc_id not in BASE:
        raise HTTPException(404, "Document introuvable")
    return BASE[doc_id]


@app.get("/v1/documents")
def lister(limit: int = 20, offset: int = 0, cle: str = Depends(verifier_cle)):
    return list(BASE.values())[offset:offset + limit]


client, cle = ClientDeTest(app), {"X-Api-Key": "cle-de-test"}
print(client.post("/v1/documents", json={"titre": "Accord télétravail", "contenu": "Deux jours."}, headers=cle))
print(client.post("/v1/documents", json={"titre": "Note frais", "contenu": "...", "categorie": "frais"}, headers=cle))
print(client.get("/v1/documents/2", headers=cle))
print(client.get("/v1/documents/abc", headers=cle))
print(client.get("/v1/documents/9", headers=cle))
print(client.get("/v1/documents?limit=1&offset=1", headers=cle))
print(client.get("/v1/documents/1"))
print(client.post("/v1/documents", json={"titre": "A"}, headers=cle))
print(client.delete("/v1/documents/1", headers=cle))
print(json.dumps(app.openapi(), ensure_ascii=False, indent=1)[:300])
```

**Ce qu'il faut remarquer**

- Le **décorateur** `@app.get(...)` ne modifie pas la fonction : il l'enregistre dans une table de routes, avec le motif compilé et le code de succès.
- `resoudre` lit la **signature** de la fonction avec `inspect` : chaque paramètre est cherché dans le chemin, le corps, les en-têtes, la requête, ou fourni par une **dépendance**. C'est ce que fait FastAPI, en beaucoup plus complet (Pydantic, `Header`, `Query`, `Body`, dépendances imbriquées, mises en cache par requête).
- Une dépendance qui lève une `HTTPException` **court-circuite** la route : sans clé, la réponse est 401 avant même que `lire` ne s'exécute.
- Les erreurs suivent un **format constant** `{"detail": ...}`, avec la localisation des erreurs de validation.
- 404 (chemin inconnu) et 405 (chemin connu, méthode non prévue) sont distingués : le `DELETE` renvoie 405 parce qu'aucune route de suppression n'existe.
- La description des routes vient des **mêmes** annotations que le code : la documentation ne peut pas diverger de l'implémentation.
