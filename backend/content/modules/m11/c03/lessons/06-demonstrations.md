---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : le registre, la promotion et le retour arrière

On enregistre les quatre modèles du moins bon au meilleur. Chaque nouvelle version devient `challenger` et n'est promue `champion` que si elle bat le champion de 2 % sur un jeu de validation à part. L'application charge toujours `models:/panier-moyen@champion`.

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


# ---------------------------------------------------------------------------- registre : champion, challenger, retour arrière
def promouvoir(nom, version_candidate, X_val, y_val, marge=0.02):
    """Le challenger devient champion seulement s'il bat le champion d'au moins `marge` (en MAE relative)."""
    mlflow.set_alias(nom, "challenger", version_candidate)
    challenger = mlflow.load_model(f"models:/{nom}@challenger")
    mae_ch = mean_absolute_error(y_val, challenger.predict(X_val))
    try:
        champion = mlflow.load_model(f"models:/{nom}@champion")
    except KeyError:
        mlflow.set_alias(nom, "champion", version_candidate)
        return f"v{version_candidate} devient champion (aucun champion) : MAE {mae_ch:.2f}"
    mae_cp = mean_absolute_error(y_val, champion.predict(X_val))
    if mae_ch <= mae_cp * (1 - marge):
        ancien = mlflow.modeles[nom]["alias"]["champion"]
        mlflow.set_alias(nom, "champion", version_candidate)
        mlflow.set_alias(nom, "precedent", ancien)
        return f"v{version_candidate} promu : MAE {mae_ch:.2f} contre {mae_cp:.2f} pour v{ancien}"
    return f"v{version_candidate} refusé : MAE {mae_ch:.2f} contre {mae_cp:.2f} (gain insuffisant)"


X_val, X_te2, y_val, y_te2 = train_test_split(X_te, y_te, test_size=0.5, random_state=1)
ordre_mae = mlflow.search_runs("panier-moyen", order_by="metrics.mae DESC")      # du moins bon au meilleur
for run_id in ordre_mae["run_id"]:
    v = mlflow.register_model(f"runs:/{run_id}/modele", "panier-moyen")
    print(promouvoir("panier-moyen", v, X_val, y_val))
print("alias :", mlflow.modeles["panier-moyen"]["alias"])

# l'application ne connaît qu'une adresse stable : models:/panier-moyen@champion
api = lambda: mlflow.load_model("models:/panier-moyen@champion")
client = X_te2.iloc[[0]]
version = lambda: mlflow.get_version("models:/panier-moyen@champion")["version"]
print(f"prédiction servie : {api().predict(client)[0]:.2f} par v{version()}")
# incident : on revient à la version précédente en déplaçant un alias, sans redéployer l'application
mlflow.set_alias("panier-moyen", "champion", mlflow.modeles["panier-moyen"]["alias"]["precedent"])
print(f"après retour arrière : {api().predict(client)[0]:.2f} par v{version()}")
```

- La version 4 est légèrement meilleure (3,55 contre 3,59), mais le gain est inférieur à la marge : elle reste `challenger`. On évite ainsi de changer de modèle pour du bruit.
- Le retour arrière ne touche ni au code ni au déploiement : on déplace l'alias `champion` vers la version marquée `precedent`. Dans une vraie application, le service recharge le modèle périodiquement ou sur signal.

## Démonstration 2 : la reproductibilité

On entraîne un modèle en enregistrant le commit et une empreinte des données, puis on essaie de le reproduire : avec les mêmes données, puis après la correction d'une seule cellule. On montre aussi ce qui arrive quand on change un paramètre en cours de run et quand on oublie la graine.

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


# ---------------------------------------------------------------------------- reproductibilité : retrouver d'où vient un modèle
def empreinte(df):
    return hashlib.sha256(pd.util.hash_pandas_object(df, index=True).values.tobytes()).hexdigest()[:12]


def entrainer_trace(X_tr, y_tr, params, commit):
    with mlflow.start_run(run_name="gbm-trace", tags={"git_commit": commit, "donnees_sha": empreinte(X_tr.assign(y=y_tr))}) as run:
        mlflow.log_params(params)
        mlflow.set_tag("sklearn", "1.5")
        modele = GradientBoostingRegressor(**params).fit(X_tr, y_tr)
        mlflow.log_model(modele, "modele")
    return run.info["run_id"]


def reproduire(run_id, X_tr, y_tr):
    run = mlflow.runs[run_id]
    if empreinte(X_tr.assign(y=y_tr)) != run.tags["donnees_sha"]:
        return "impossible : les données ne sont plus celles de l'entraînement"
    params = {k: (int(v) if v.isdigit() else float(v)) for k, v in run.params.items()}   # les paramètres reviennent en texte
    refait = GradientBoostingRegressor(**params).fit(X_tr, y_tr)
    original = pickle.loads(run.artefacts["modele"]["octets"])
    ecart = float(np.abs(refait.predict(X_te) - original.predict(X_te)).max())
    return f"reproduit au commit {run.tags['git_commit']} : écart maximal {ecart:.1e}"


mlflow.set_experiment("panier-moyen-audit")
params = {"n_estimators": 150, "learning_rate": 0.1, "max_depth": 3, "random_state": 0}
rid = entrainer_trace(X_tr, y_tr, params, commit="3f9c2e1")
print(reproduire(rid, X_tr, y_tr))
X_modifie = X_tr.copy(); X_modifie.iloc[0, 0] += 1                         # une seule cellule corrigée depuis
print(reproduire(rid, X_modifie, y_tr))
try:
    with mlflow.start_run(run_name="echec"):
        mlflow.log_param("alpha", 1.0)
        mlflow.log_param("alpha", 2.0)
except ValueError as e:
    print("erreur :", e, "→ statut", mlflow.search_runs("panier-moyen-audit", "statut = 'FAILED'")["nom"].tolist())
sans_graine = [GradientBoostingRegressor(n_estimators=50, subsample=0.7).fit(X_tr, y_tr).predict(X_te.iloc[:1])[0] for _ in range(2)]
print(f"sans random_state, deux entraînements : {sans_graine[0]:.3f} et {sans_graine[1]:.3f}")
```

- Avec les mêmes données, les mêmes paramètres et la même graine, le modèle refait donne exactement les mêmes prédictions.
- L'empreinte détecte qu'**une seule cellule** a changé : on sait que le modèle n'est plus reproductible avec ces données, au lieu de le découvrir par des écarts inexpliqués.
- Le run qui tente de modifier un paramètre échoue et reste marqué `FAILED` : il ne pollue pas les comparaisons si l'on filtre sur `statut = 'FINISHED'`.
- Sans `random_state`, deux entraînements identiques donnent des prédictions différentes (ici avec `subsample`, qui tire des échantillons au hasard).
