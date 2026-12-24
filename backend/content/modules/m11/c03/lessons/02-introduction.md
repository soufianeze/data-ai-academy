---
title: Introduction théorique
kind: theorie
duration: 30
---

## 1. Le problème : « quel modèle tourne en production, et d'où vient-il ? »

Au fil d'un projet, une équipe entraîne des centaines de modèles : algorithmes, hyperparamètres, versions des données, variables. Sans suivi, on ne sait plus quel réglage a donné le meilleur score, ni avec quelles données le modèle en production a été entraîné, ni comment revenir à la version précédente quand il se dégrade. **MLflow** est l'outil libre le plus répandu pour répondre à ces questions. Ses deux briques principales :

- le **suivi des expériences** (*tracking*) : chaque entraînement est un **run** qui enregistre ses paramètres, ses métriques, ses étiquettes et ses artefacts ;
- le **registre de modèles** (*model registry*) : un catalogue de modèles nommés, versionnés, avec des **alias** qui désignent la version en service.

## 2. Le suivi des expériences

```python
import mlflow
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error

mlflow.set_tracking_uri("http://localhost:5000")      # le serveur de suivi (sinon : dossier local ./mlruns)
mlflow.set_experiment("panier-moyen")

with mlflow.start_run(run_name="gbm-150", tags={"donnees": "ventes-2026-11"}):
    params = {"n_estimators": 150, "learning_rate": 0.1, "max_depth": 3}
    mlflow.log_params(params)
    modele = GradientBoostingRegressor(**params, random_state=0).fit(X_tr, y_tr)
    mlflow.log_metric("mae", mean_absolute_error(y_te, modele.predict(X_te)))
    mlflow.sklearn.log_model(modele, name="modele", input_example=X_tr.head(3))   # signature déduite de l'exemple
```

- Un **paramètre** est fixé une fois pour toutes dans un run (MLflow refuse de le changer) et stocké en texte.
- Une **métrique** peut être enregistrée plusieurs fois avec un `step` : on obtient sa courbe (perte par époque, MAE par nombre d'arbres).
- Les **étiquettes** (*tags*) décrivent le contexte : auteur, commit Git, version des données.
- Les **artefacts** sont des fichiers : le modèle sérialisé, un graphique, un rapport.
- `mlflow.autolog()` enregistre automatiquement paramètres, métriques et modèle pour scikit-learn, XGBoost, PyTorch… ; c'est un bon début, complété à la main pour ce qui compte métier.

Les runs se comparent dans l'interface web (`mlflow ui` ou `mlflow server`) ou par programme :

```python
runs = mlflow.search_runs(experiment_names=["panier-moyen"],
                          filter_string="metrics.r2 > 0.92 and params.modele = 'gbm'",
                          order_by=["metrics.mae ASC"])
```

## 3. Le registre de modèles

```python
version = mlflow.register_model(f"runs:/{run_id}/modele", "panier-moyen")
client = mlflow.MlflowClient()
client.set_registered_model_alias("panier-moyen", "champion", version.version)
modele = mlflow.pyfunc.load_model("models:/panier-moyen@champion")     # l'application ne connaît que cette adresse
```

Chaque enregistrement crée une **version** immuable (1, 2, 3…), reliée au run qui l'a produite : on remonte ainsi aux paramètres, aux métriques et aux données. Les **alias** sont des étiquettes mobiles : `champion` pour la version servie, `challenger` pour la candidate. Promouvoir ou revenir en arrière revient à **déplacer un alias**, sans redéployer l'application. (Les anciennes « étapes » `Staging` / `Production` sont dépréciées au profit des alias.)

## 4. Une règle de promotion explicite

Promouvoir « le modèle qui a le meilleur score » est trop naïf. Une politique de promotion précise :

1. **sur quelles données** on compare : un jeu de validation récent, jamais vu à l'entraînement, le même pour le champion et le challenger ;
2. **avec quel seuil** : le challenger doit battre le champion d'une marge significative (par exemple 2 % de MAE), sinon le changement apporte du risque sans bénéfice ;
3. **quels garde-fous** : pas de dégradation sur un segment important (clients mobiles, nouvelle région), temps de prédiction acceptable, signature compatible ;
4. **qui décide** : automatique pour un modèle peu critique, validation humaine sinon, et toujours une trace.

## 5. Reproductibilité et lignage

Un modèle est reproductible si l'on retrouve **le code** (commit Git), **les données** (version ou empreinte), **l'environnement** (versions des bibliothèques, que MLflow enregistre avec le modèle) et **l'aléa** (graine `random_state`). MLflow ne versionne pas les données lui-même : on enregistre leur empreinte ou leur version (DVC, table Delta, lakeFS) dans les étiquettes du run.

## 6. Déployer MLflow

```bash
docker run -p 5000:5000 ghcr.io/mlflow/mlflow:v3.1.0 mlflow server --host 0.0.0.0 \
  --backend-store-uri postgresql://mlflow:***@db/mlflow --artifacts-destination s3://bucket-mlflow
```

En équipe, le serveur stocke les métadonnées dans une base (PostgreSQL) et les artefacts dans un stockage d'objets (S3, Azure Blob, GCS). Databricks, Azure ML et SageMaker proposent MLflow géré.

## À retenir

- Un run = paramètres (immuables), métriques (avec historique), étiquettes, artefacts.
- Le registre versionne les modèles ; les alias (`champion`, `challenger`) désignent la version en service ; un retour arrière = déplacer un alias.
- Promotion : même jeu de validation, marge minimale, garde-fous, trace de la décision.
- Reproductibilité : commit, empreinte des données, environnement, graine.
