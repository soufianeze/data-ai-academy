---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : l'échelle logarithmique

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import make_regression
from sklearn.linear_model import Ridge
from sklearn.model_selection import cross_val_score

X, y = make_regression(n_samples=120, n_features=80, n_informative=10, noise=30, random_state=0)
lineaire = np.linspace(0.001, 1000, 15)
log = np.logspace(-3, 3, 15)
fig, ax = plt.subplots(figsize=(8, 4))
for nom, valeurs in [("grille linéaire", lineaire), ("grille logarithmique", log)]:
    scores = [cross_val_score(Ridge(alpha=a), X, y, cv=5).mean() for a in valeurs]
    ax.plot(valeurs, scores, marker="o", label=f"{nom} : meilleur R² {max(scores):.3f}")
ax.set_xscale("log")
ax.set_xlabel("alpha")
ax.set_ylabel("R² en validation croisée")
ax.legend()
plt.show()
```

La grille linéaire concentre presque tous ses points entre 100 et 1 000 et rate la zone utile ; la grille logarithmique couvre régulièrement tous les ordres de grandeur.

**Défi** : où se trouve le meilleur `alpha` ? Affinez la recherche autour de cette valeur.

## Démonstration 2 : la recherche par halving

```python-run
import time
from sklearn.datasets import make_classification
from sklearn.ensemble import RandomForestClassifier
from sklearn.experimental import enable_halving_search_cv  # noqa: F401
from sklearn.model_selection import GridSearchCV, HalvingGridSearchCV

X, y = make_classification(n_samples=3000, n_features=20, n_informative=8, random_state=1)
grille = {"max_features": [0.2, 0.4, 0.6, 0.8], "min_samples_leaf": [1, 5, 20, 50], "max_depth": [None, 8]}
for nom, Classe in [("Grille complète", GridSearchCV), ("Halving", HalvingGridSearchCV)]:
    debut = time.perf_counter()
    r = Classe(RandomForestClassifier(n_estimators=50, random_state=0), grille, cv=3).fit(X, y)
    print(f"{nom:<16} {time.perf_counter() - debut:5.1f} s | meilleur score {r.best_score_:.3f} | {r.best_params_}")
```

Le halving évalue les 32 candidats sur un petit échantillon, garde le meilleur tiers, triple les données, et recommence. Il trouve une combinaison proche de la meilleure pour une fraction du temps.

**Défi** : affichez `r.n_resources_` et `r.n_candidates_` pour voir les étapes du halving.

## Démonstration 3 : quand arrêter de chercher ?

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import RandomizedSearchCV, train_test_split
from sklearn.tree import DecisionTreeClassifier
from scipy.stats import randint

X, y = make_classification(n_samples=300, n_features=20, n_informative=3, flip_y=0.2, random_state=4)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.5, random_state=0)
espace = {"max_depth": randint(1, 20), "min_samples_leaf": randint(1, 40), "max_features": randint(1, 21)}
for n_iter in [5, 50, 500]:
    r = RandomizedSearchCV(DecisionTreeClassifier(random_state=0), espace, n_iter=n_iter, cv=3, random_state=0).fit(X_tr, y_tr)
    print(f"{n_iter:>3} essais : meilleur score de validation {r.best_score_:.3f} | score sur le test {r.score(X_te, y_te):.3f}")
```

Passer de 5 à 50 essais améliore vraiment le modèle, en validation comme sur le test. Au-delà, plus rien ne bouge : la recherche a trouvé la bonne zone, et 450 essais de plus ne font que consommer du calcul. Notez aussi qu'avec 150 observations d'entraînement, le score de validation et celui du test diffèrent de plusieurs points : un écart de 0,01 entre deux réglages ne signifie rien.

**Défi** : tracez le meilleur score de validation en fonction du nombre d'essais (de 1 à 100). À partir de combien d'essais la courbe plafonne-t-elle ?
