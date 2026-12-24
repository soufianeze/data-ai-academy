---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un programme complet : régler une forêt aléatoire avec l'erreur out-of-bag, puis comparer les deux mesures d'importance des variables.

```python-run
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(30)
n = 2000
maisons = pd.DataFrame({
    "surface": rng.uniform(50, 300, n),
    "distance_centre": rng.exponential(8, n),
    "annee": rng.integers(1960, 2024, n),
    "identifiant_cadastre": rng.permutation(n),                  # une variable sans aucun sens, à valeurs toutes différentes
    "piscine": rng.random(n) < 0.2,
})
maisons["prix_k"] = (8 * maisons["surface"] * np.exp(-0.05 * maisons["distance_centre"]) + 300 * maisons["piscine"]
                     + 3 * (maisons["annee"] - 1960) + rng.normal(0, 120, n))
X, y = maisons.drop(columns="prix_k"), maisons["prix_k"]
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0)

for max_features in [1, 2, 3, 5]:                                # régler max_features grâce à l'erreur out-of-bag
    foret = RandomForestRegressor(n_estimators=300, max_features=max_features, oob_score=True,
                                  random_state=0, n_jobs=-1).fit(X_tr, y_tr)
    print(f"max_features={max_features} : R² out-of-bag {foret.oob_score_:.3f}")

foret = RandomForestRegressor(n_estimators=300, max_features=3, oob_score=True, random_state=0, n_jobs=-1).fit(X_tr, y_tr)
print(f"R² sur le test : {foret.score(X_te, y_te):.3f}")

impurete = pd.Series(foret.feature_importances_, index=X.columns)                   # calculée sur l'entraînement
perm = permutation_importance(foret, X_te, y_te, n_repeats=10, random_state=0)      # calculée sur le test
importances = pd.DataFrame({"impurete": impurete, "permutation": perm.importances_mean}).round(3)
print(importances.sort_values("permutation", ascending=False))
```

**Ce qu'il faut remarquer**

- L'erreur **out-of-bag** permet de comparer des réglages sans toucher au test ni lancer de validation croisée.
- L'`identifiant_cadastre`, qui n'a aucun lien avec le prix, reçoit une importance **par impureté** non négligeable : ses valeurs toutes différentes offrent beaucoup de seuils de division. Son importance **par permutation** sur le test est quasi nulle : c'est la mesure à privilégier.
- La forêt n'a besoin d'aucune standardisation ni d'aucune transformation des variables.
