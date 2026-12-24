---
title: Code source commenté ligne par ligne
kind: code
duration: 20
---

Un MLflow miniature : expériences, runs (paramètres, métriques avec historique, étiquettes, artefacts), recherche avec filtre et tri, registre de modèles avec versions et alias. On l'utilise pour comparer quatre modèles qui prévoient le panier moyen d'un client.

```python-run
# Un MLflow miniature : suivi des expériences, recherche des runs, registre de modèles avec alias.
# Les appels imitent l'API de mlflow (start_run, log_param, log_metric, search_runs, register_model, alias),
# avec un stockage en mémoire au lieu d'un serveur de suivi.
import re
import copy
import hashlib
import pickle
import numpy as np
import pandas as pd


class Run:
    def __init__(self, run_id, experience, nom):
        self.info = {"run_id": run_id, "experience": experience, "nom": nom, "statut": "RUNNING"}
        self.params, self.metriques, self.historique, self.tags, self.artefacts = {}, {}, {}, {}, {}


class MiniMLflow:
    def __init__(self):
        self.experiences, self.runs, self.actif, self.compteur = {}, {}, None, 0
        self.modeles = {}                                                  # registre : nom → versions et alias

    # -------------------------------------------------------------- suivi
    def set_experiment(self, nom):
        self.experiences.setdefault(nom, [])
        self.experience_courante = nom

    def start_run(self, run_name=None, tags=None):
        self.compteur += 1
        run_id = hashlib.sha1(f"{self.experience_courante}-{self.compteur}".encode()).hexdigest()[:8]
        run = Run(run_id, self.experience_courante, run_name or f"run-{self.compteur}")
        run.tags.update(tags or {})
        self.runs[run_id], self.actif = run, run
        self.experiences[self.experience_courante].append(run_id)
        return self

    def __enter__(self):
        return self.actif

    def __exit__(self, type_erreur, erreur, trace):
        self.actif.info["statut"] = "FAILED" if type_erreur else "FINISHED"
        self.actif = None
        return False                                                       # l'erreur n'est pas avalée

    def log_param(self, cle, valeur):
        if cle in self.actif.params and self.actif.params[cle] != str(valeur):
            raise ValueError(f"paramètre {cle} déjà enregistré avec une autre valeur")   # un paramètre est immuable
        self.actif.params[cle] = str(valeur)                               # MLflow stocke les paramètres en texte

    def log_params(self, params):
        for cle, valeur in params.items():
            self.log_param(cle, valeur)

    def log_metric(self, cle, valeur, step=0):
        self.actif.historique.setdefault(cle, []).append((step, float(valeur)))
        self.actif.metriques[cle] = float(valeur)                          # la dernière valeur fait foi

    def set_tag(self, cle, valeur):
        self.actif.tags[cle] = str(valeur)

    def log_model(self, modele, nom="modele", signature=None):
        self.actif.artefacts[nom] = {"octets": pickle.dumps(modele), "signature": signature}

    def log_text(self, texte, nom):
        self.actif.artefacts[nom] = {"texte": texte}

    # -------------------------------------------------------------- recherche
    def search_runs(self, experience, filtre="", order_by=None):
        lignes = []
        for run_id in self.experiences[experience]:
            r = self.runs[run_id]
            ligne = {"run_id": run_id, "nom": r.info["nom"], "statut": r.info["statut"]}
            ligne.update({f"params.{k}": v for k, v in r.params.items()})
            ligne.update({f"metrics.{k}": v for k, v in r.metriques.items()})
            ligne.update({f"tags.{k}": v for k, v in r.tags.items()})
            if all(self._condition(ligne, c) for c in re.split(r"\s+and\s+", filtre, flags=re.I) if c.strip()):
                lignes.append(ligne)
        df = pd.DataFrame(lignes, columns=None if lignes else ["run_id", "nom", "statut"])
        if order_by and len(df):
            colonne, _, sens = order_by.partition(" ")
            df = df.sort_values(colonne, ascending=sens.upper() != "DESC", na_position="last").reset_index(drop=True)
        return df

    @staticmethod
    def _condition(ligne, condition):
        m = re.fullmatch(r"\s*([\w.]+)\s*(<=|>=|!=|=|<|>)\s*(.+?)\s*", condition)
        if not m:
            raise ValueError(f"filtre invalide : {condition}")
        cle, op, valeur = m.groups()
        if cle not in ligne:
            return False
        a, b = ligne[cle], valeur.strip("'\"")
        if cle.startswith("metrics."):
            a, b = float(a), float(b)
        return {"=": a == b, "!=": a != b, "<": a < b, ">": a > b, "<=": a <= b, ">=": a >= b}[op]

    # -------------------------------------------------------------- registre de modèles
    def register_model(self, uri, nom):
        run_id = re.fullmatch(r"runs:/(\w+)/(\w+)", uri).group(1)
        entree = self.modeles.setdefault(nom, {"versions": [], "alias": {}})
        version = len(entree["versions"]) + 1
        entree["versions"].append({"version": version, "run_id": run_id, "artefact": uri.split("/")[-1], "tags": {}})
        return version

    def set_alias(self, nom, alias, version):
        self.modeles[nom]["alias"][alias] = version

    def delete_alias(self, nom, alias):
        self.modeles[nom]["alias"].pop(alias, None)

    def get_version(self, uri):
        m = re.fullmatch(r"models:/([\w-]+)(?:/(\d+)|@(\w+))", uri)
        nom, numero, alias = m.groups()
        entree = self.modeles[nom]
        version = int(numero) if numero else entree["alias"].get(alias)
        if version is None:
            raise KeyError(f"alias inconnu : {alias}")
        return entree["versions"][version - 1]

    def load_model(self, uri):
        v = self.get_version(uri)
        return pickle.loads(self.runs[v["run_id"]].artefacts[v["artefact"]]["octets"])


mlflow = MiniMLflow()


# ---------------------------------------------------------------------------- données : prévoir le panier moyen
from sklearn.model_selection import train_test_split
from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, r2_score

rng = np.random.default_rng(13)
n = 1200
X = pd.DataFrame({"anciennete": rng.integers(1, 120, n), "visites": rng.poisson(6, n), "remise": rng.uniform(0, 0.3, n),
                  "mobile": rng.integers(0, 2, n)})
y = 40 + 0.3 * X.anciennete + 4 * X.visites - 60 * X.remise ** 2 + 15 * (X.visites > 8) * X.mobile + rng.normal(0, 4, n)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0)

mlflow.set_experiment("panier-moyen")
CANDIDATS = [("ridge", Ridge, {"alpha": 1.0}), ("foret", RandomForestRegressor, {"n_estimators": 100, "max_depth": 6, "random_state": 0}),
             ("gbm", GradientBoostingRegressor, {"n_estimators": 150, "learning_rate": 0.1, "max_depth": 3, "random_state": 0}),
             ("gbm", GradientBoostingRegressor, {"n_estimators": 300, "learning_rate": 0.05, "max_depth": 3, "random_state": 0})]
for nom, Classe, params in CANDIDATS:
    with mlflow.start_run(run_name=nom, tags={"auteur": "equipe-data", "donnees": "ventes-2026-11"}):
        mlflow.log_params({"modele": nom, **params})
        modele = Classe(**params).fit(X_tr, y_tr)
        if hasattr(modele, "staged_predict"):                               # courbe d'apprentissage, étape par étape
            for etape, pred in enumerate(modele.staged_predict(X_te)):
                if etape % 50 == 49:
                    mlflow.log_metric("mae", mean_absolute_error(y_te, pred), step=etape + 1)
        pred = modele.predict(X_te)
        if not hasattr(modele, "staged_predict"):
            mlflow.log_metric("mae", mean_absolute_error(y_te, pred))
        mlflow.log_metric("r2", r2_score(y_te, pred))
        mlflow.log_model(modele, "modele", signature={"entrees": list(X.columns), "sortie": "panier"})

runs = mlflow.search_runs("panier-moyen", order_by="metrics.mae ASC")
print(runs[["nom", "params.n_estimators", "params.learning_rate", "metrics.mae", "metrics.r2"]].round(3).to_string(index=False))
meilleurs = mlflow.search_runs("panier-moyen", "metrics.r2 > 0.92 and params.modele = 'gbm'")
print("runs gbm avec r2 > 0.92 :", list(meilleurs["run_id"]))
gbm_lent = mlflow.runs[runs.loc[runs["params.n_estimators"] == "300", "run_id"].iloc[0]]
print("historique de la mae (gbm 300) :", [(s, round(v, 2)) for s, v in gbm_lent.historique["mae"]])
```

## Lecture guidée

1. **`start_run` s'utilise avec `with`** : à la sortie du bloc, le run passe à `FINISHED`, ou à `FAILED` si une exception s'est produite (elle n'est pas avalée). Avec le vrai MLflow, c'est le même comportement.
2. **`log_param` refuse de changer un paramètre** : un run décrit *un* entraînement ; pour un autre réglage, on crée un autre run.
3. **`log_metric` avec `step`** garde l'historique ; `metrics.mae` dans la recherche vaut la dernière valeur. Le modèle à 300 arbres atteint son meilleur score vers 200 arbres puis se dégrade légèrement : l'historique le révèle.
4. **`search_runs`** renvoie un tableau pandas avec des colonnes `params.*`, `metrics.*` et `tags.*` ; les paramètres absents d'un modèle (la forêt n'a pas de `learning_rate`) valent `NaN`.
5. **Les étiquettes `auteur` et `donnees`** semblent anecdotiques : ce sont elles qui permettront, dans six mois, de savoir sur quelles données le modèle a été entraîné.

Avec le vrai MLflow, ajoutez `mlflow.sklearn.log_model(modele, name="modele", input_example=...)` : la signature (colonnes et types attendus) est enregistrée et vérifiée au chargement.
