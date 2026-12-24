---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : la fuite par sélection hors validation croisée

```python-run
import numpy as np
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline

rng = np.random.default_rng(0)
X = rng.normal(size=(100, 2000))                 # 2 000 variables de pur bruit
y = rng.integers(0, 2, 100)                      # une cible aléatoire : rien n'est prévisible

X_sel = SelectKBest(f_classif, k=20).fit_transform(X, y)       # ERREUR : sélection sur toutes les données
faux = cross_val_score(LogisticRegression(max_iter=1000), X_sel, y, cv=5).mean()
juste = cross_val_score(make_pipeline(SelectKBest(f_classif, k=20), LogisticRegression(max_iter=1000)), X, y, cv=5).mean()
print(f"Sélection avant la validation croisée : exactitude {faux:.0%}")
print(f"Sélection dans le pipeline            : exactitude {juste:.0%}")
```

Sur une cible **aléatoire**, la mauvaise méthode annonce une exactitude spectaculaire : parmi 2 000 variables, certaines sont corrélées à la cible par hasard, et la sélection les a choisies en voyant les données de validation. La bonne méthode retrouve environ 50 %, la vérité.

**Défi** : faites varier `k` (5, 50, 200). Comment évolue l'écart entre les deux scores ?

## Démonstration 2 : la courbe du nombre de variables

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import make_regression
from sklearn.feature_selection import SelectKBest, f_regression
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline

X, y = make_regression(n_samples=200, n_features=100, n_informative=10, noise=25, random_state=1)
ks = [1, 2, 5, 8, 10, 15, 20, 30, 50, 75, 100]
scores = [cross_val_score(make_pipeline(SelectKBest(f_regression, k=k), LinearRegression()), X, y, cv=5, scoring="r2").mean() for k in ks]
plt.plot(ks, scores, marker="o")
plt.axvline(10, color="grey", linestyle="--", label="10 variables réellement utiles")
plt.xscale("log")
plt.xlabel("nombre de variables retenues")
plt.ylabel("R² en validation croisée")
plt.legend()
plt.title(f"Meilleur score pour k = {ks[int(np.argmax(scores))]}")
plt.show()
```

Le score monte tant que l'on ajoute des variables utiles, puis redescend : les variables de bruit font sur-apprendre la régression.

**Défi** : remplacez `LinearRegression` par `RidgeCV()`. La baisse finale est-elle aussi forte ?

## Démonstration 3 : la stabilité de la sélection

```python-run
import numpy as np
from collections import Counter
from sklearn.datasets import make_classification
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.model_selection import StratifiedKFold

for n, nom in [(150, "150 observations"), (2000, "2 000 observations")]:
    X, y = make_classification(n_samples=n, n_features=60, n_informative=5, n_redundant=0, shuffle=False, random_state=2)
    compte = Counter()
    for tr, _ in StratifiedKFold(5, shuffle=True, random_state=0).split(X, y):
        compte.update(SelectKBest(f_classif, k=5).fit(X[tr], y[tr]).get_support(indices=True))
    toujours = sorted(int(v) for v, c in compte.items() if c == 5)
    print(f"{nom:<20} variables retenues dans les 5 plis : {toujours} ; variables différentes vues : {len(compte)}")
```

Avec peu d'observations, la liste des variables retenues change d'un pli à l'autre. Avant d'affirmer « la variable 37 est importante », vérifiez qu'elle est retenue de façon stable.

**Défi** : augmentez `n_informative` à 15 avec `k=5`. Que devient la stabilité ?
