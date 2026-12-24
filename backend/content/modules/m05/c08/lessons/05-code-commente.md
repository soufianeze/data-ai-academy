---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Le réglage complet d'un gradient boosting : recherche aléatoire grossière, affinage, puis évaluation honnête sur un test intact. Le même réglage avec Optuna figure en fin de leçon (à exécuter dans votre environnement local).

```python-run
import numpy as np
import pandas as pd
from scipy.stats import loguniform, randint, uniform
from sklearn.datasets import make_classification
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import RandomizedSearchCV, StratifiedKFold, train_test_split

X, y = make_classification(n_samples=4000, n_features=25, n_informative=10, flip_y=0.05, weights=[0.8], random_state=8)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)   # 1. le test est mis de côté
cv = StratifiedKFold(4, shuffle=True, random_state=0)

defaut = HistGradientBoostingClassifier(random_state=0)
espace = {"learning_rate": loguniform(0.01, 0.5),                    # 2. échelle logarithmique pour le taux
          "max_leaf_nodes": randint(4, 64),
          "min_samples_leaf": randint(5, 150),
          "l2_regularization": loguniform(1e-3, 10),
          "max_features": uniform(0.3, 0.7)}                         # part des variables à chaque division : 0,3 à 1
recherche = RandomizedSearchCV(defaut, espace, n_iter=15, cv=cv, scoring="roc_auc",
                               random_state=0).fit(X_tr, y_tr)   # 3. quinze tirages, quatre plis chacun

res = pd.DataFrame(recherche.cv_results_).sort_values("rank_test_score")
print(res[["param_learning_rate", "param_max_leaf_nodes", "param_min_samples_leaf", "mean_test_score", "std_test_score"]]
      .head(5).astype(float).round(3).to_string(index=False))          # 4. les meilleurs essais et leur dispersion

ecart = recherche.best_score_ - res["mean_test_score"].iloc[4]
print(f"Écart entre le 1er et le 5e essai : {ecart:.4f} (écart-type d'un essai ≈ {res['std_test_score'].iloc[0]:.4f})")

auc_defaut = roc_auc_score(y_te, defaut.fit(X_tr, y_tr).predict_proba(X_te)[:, 1])
auc_regle = roc_auc_score(y_te, recherche.predict_proba(X_te)[:, 1])  # 5. best_estimator_ déjà réentraîné (refit)
print(f"Test : réglages par défaut {auc_defaut:.4f} | modèle réglé {auc_regle:.4f}")
```

**Ce qu'il faut remarquer**

- Les distributions de `scipy.stats` décrivent l'espace de recherche ; `loguniform` explore uniformément les ordres de grandeur.
- Les cinq meilleurs essais sont séparés par un écart du même ordre que l'écart-type d'un essai : ils sont indiscernables, et il est inutile de pousser la recherche plus loin.
- Le gain du réglage se mesure sur le **test**, par rapport aux réglages par défaut. Ici, il est négligeable (0,002 d'AUC) : les réglages par défaut du gradient boosting de scikit-learn sont déjà bons. Régler n'est utile que si le gain dépasse la dispersion ; sinon, on garde le modèle le plus simple.

**Le même réglage avec Optuna** (à exécuter localement après `pip install optuna`) :

```python
import optuna
from sklearn.model_selection import cross_val_score


def objectif(essai):
    modele = HistGradientBoostingClassifier(
        learning_rate=essai.suggest_float("learning_rate", 0.01, 0.5, log=True),
        max_leaf_nodes=essai.suggest_int("max_leaf_nodes", 4, 64),
        min_samples_leaf=essai.suggest_int("min_samples_leaf", 5, 150, log=True),
        l2_regularization=essai.suggest_float("l2_regularization", 1e-3, 10, log=True),
        max_features=essai.suggest_float("max_features", 0.3, 1.0),
        random_state=0)
    return cross_val_score(modele, X_tr, y_tr, cv=cv, scoring="roc_auc").mean()


etude = optuna.create_study(direction="maximize", sampler=optuna.samplers.TPESampler(seed=0))
etude.optimize(objectif, n_trials=30)
print(etude.best_params, round(etude.best_value, 4))
optuna.visualization.plot_param_importances(etude)        # quels hyperparamètres comptent vraiment ?
```
