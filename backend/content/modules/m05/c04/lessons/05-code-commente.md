---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Deux programmes : un modèle de gradient boosting avec arrêt anticipé dans scikit-learn, puis son équivalent XGBoost.

## Programme 1 : arrêt anticipé avec scikit-learn

```python-run
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(40)
n = 8000
clients = pd.DataFrame({
    "anciennete_mois": rng.integers(1, 120, n),
    "nb_produits": rng.integers(1, 6, n),
    "solde_moyen": rng.lognormal(9, 1, n),
    "contacts_reclamation": rng.poisson(0.6, n),
    "segment": pd.Categorical(rng.choice(["particulier", "professionnel", "premium"], n, p=[0.7, 0.2, 0.1])),
})
score = (-1.5 - 0.02 * clients["anciennete_mois"] + 0.8 * clients["contacts_reclamation"]
         - 0.4 * (clients["nb_produits"] >= 3) + 0.6 * (clients["segment"] == "professionnel"))
clients["depart"] = (rng.random(n) < 1 / (1 + np.exp(-score))).astype(int)

X, y = clients.drop(columns="depart"), clients["depart"]
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=0, stratify=y)

modele = HistGradientBoostingClassifier(
    learning_rate=0.05,             # de petits pas
    max_iter=2000,                  # un plafond élevé : l'arrêt anticipé décidera
    max_depth=4,                    # des arbres peu profonds
    l2_regularization=1.0,          # une pénalité sur les valeurs des feuilles
    categorical_features="from_dtype",   # la colonne de type category est traitée nativement
    early_stopping=True,            # arrêt anticipé…
    validation_fraction=0.15,       # … sur 15 % de l'entraînement mis de côté automatiquement
    n_iter_no_change=30,            # patience : 30 arbres sans amélioration
    scoring="roc_auc",
    random_state=0,
).fit(X_tr, y_tr)

print(f"Nombre d'arbres retenus : {modele.n_iter_} sur {modele.max_iter} possibles")
print(f"AUC sur le test : {roc_auc_score(y_te, modele.predict_proba(X_te)[:, 1]):.3f}")
```

**Ce qu'il faut remarquer**

- `max_iter` est un **plafond** : l'arrêt anticipé s'arrête bien avant, dès que l'AUC de validation stagne.
- La validation est prélevée **dans l'entraînement** : le test reste intact.
- La variable `segment`, de type `category`, est utilisée telle quelle, sans encodage one-hot.

## Programme 2 : l'équivalent XGBoost

À exécuter dans un notebook Jupyter (`pip install xgboost`) :

```python
from sklearn.model_selection import train_test_split
from xgboost import XGBClassifier

X_fit, X_val, y_fit, y_val = train_test_split(X_tr, y_tr, test_size=0.15, random_state=0, stratify=y_tr)

modele = XGBClassifier(
    n_estimators=2000,
    learning_rate=0.05,
    max_depth=4,
    subsample=0.8,                  # chaque arbre voit 80 % des lignes…
    colsample_bytree=0.8,           # … et 80 % des colonnes
    reg_lambda=1.0,                 # régularisation L2
    enable_categorical=True,        # colonnes de type category gérées nativement
    tree_method="hist",
    eval_metric="auc",
    early_stopping_rounds=30,
    random_state=0,
)
modele.fit(X_fit, y_fit, eval_set=[(X_val, y_val)], verbose=False)
print("Meilleure itération :", modele.best_iteration)
print("AUC de test :", roc_auc_score(y_te, modele.predict_proba(X_te)[:, 1]))
```

**Ce qu'il faut remarquer**

- Avec XGBoost, le jeu de validation est passé explicitement par `eval_set`.
- `subsample` et `colsample_bytree` introduisent du hasard, comme dans une forêt, pour réduire la variance.
- Après l'arrêt anticipé, `predict` utilise automatiquement la meilleure itération.
