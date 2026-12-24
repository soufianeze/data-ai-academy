---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Variance quasi nulle et corrélations

```python-run
import numpy as np
import pandas as pd
from sklearn.feature_selection import VarianceThreshold

rng = np.random.default_rng(0)
df = pd.DataFrame({"age": rng.integers(18, 80, 500), "revenu": rng.normal(8000, 2000, 500),
                   "pays_maroc": np.where(rng.random(500) < 0.995, 1, 0)})
df["revenu_annuel"] = df["revenu"] * 12 + rng.normal(0, 100, 500)       # une copie déguisée du revenu

vt = VarianceThreshold(threshold=0.01).fit(df)
print("Variables de variance suffisante :", list(df.columns[vt.get_support()]))
corr = df.corr().abs()
paires = [(a, b, round(corr.loc[a, b], 3)) for i, a in enumerate(df) for b in df.columns[i + 1:] if corr.loc[a, b] > 0.95]
print("Paires très corrélées :", paires)
```

`pays_maroc` vaut presque toujours 1 : elle n'apporte rien. `revenu_annuel` duplique `revenu` : on n'en garde qu'une.

## Le filtre univarié ignore les interactions

```python-run
import numpy as np
from sklearn.feature_selection import f_classif, mutual_info_classif

rng = np.random.default_rng(1)
n = 2000
x1, x2 = rng.integers(0, 2, n), rng.integers(0, 2, n)
x3 = rng.normal(size=n)
y = (x1 ^ x2).astype(int)                                       # y dépend de x1 ET x2 ensemble (ou exclusif)
y[rng.random(n) < 0.05] ^= 1
X = np.column_stack([x1, x2, x3])

print("Test F (p-valeurs) :", f_classif(X, y)[1].round(3))
print("Information mutuelle :", mutual_info_classif(X, y, random_state=0).round(3))
```

Prises une par une, `x1` et `x2` ne disent rien de `y` : ni le test F ni l'information mutuelle ne les détectent. Pourtant, ensemble, elles le déterminent presque parfaitement. Un modèle à base d'arbres, ou une méthode wrapper, le verrait.

## Sélection avant

```python-run
from sklearn.datasets import make_regression
from sklearn.feature_selection import SequentialFeatureSelector
from sklearn.linear_model import LinearRegression

X, y, coef = make_regression(n_samples=300, n_features=12, n_informative=4, noise=10, coef=True, random_state=2)
sfs = SequentialFeatureSelector(LinearRegression(), n_features_to_select=4, direction="forward", cv=5).fit(X, y)
print("Variables retenues :", list(sfs.get_support(indices=True)))
print("Variables réellement utiles :", [i for i, c in enumerate(coef) if c != 0])
```

La sélection avant ajoute une à une les variables qui améliorent le plus le score de validation croisée, et retrouve ici les quatre variables utiles.

## RFE et SelectFromModel

```python-run
from sklearn.datasets import make_classification
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_selection import RFE, SelectFromModel
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

X, y = make_classification(n_samples=800, n_features=25, n_informative=5, n_redundant=0, shuffle=False, random_state=3)
Xs = StandardScaler().fit_transform(X)
rfe = RFE(LogisticRegression(max_iter=1000), n_features_to_select=5).fit(Xs, y)
sfm = SelectFromModel(RandomForestClassifier(n_estimators=300, random_state=0), threshold="2*mean").fit(X, y)
print("RFE (régression logistique) :", list(rfe.get_support(indices=True)))
print("SelectFromModel (forêt)      :", list(sfm.get_support(indices=True)))
print("Variables informatives : 0 à 4")
```

Avec `shuffle=False`, les cinq variables informatives sont les cinq premières : les deux méthodes les retrouvent en grande partie.
