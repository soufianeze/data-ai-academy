---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## L'effet d'un hyperparamètre : la courbe de validation

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import validation_curve
from sklearn.tree import DecisionTreeClassifier

X, y = make_classification(n_samples=1500, n_features=20, n_informative=6, flip_y=0.08, random_state=0)
profondeurs = np.arange(1, 21)
tr, va = validation_curve(DecisionTreeClassifier(random_state=0), X, y, param_name="max_depth",
                          param_range=profondeurs, cv=5, scoring="accuracy")
plt.plot(profondeurs, tr.mean(axis=1), marker="o", label="entraînement")
plt.plot(profondeurs, va.mean(axis=1), marker="o", label="validation croisée")
plt.fill_between(profondeurs, va.mean(axis=1) - va.std(axis=1), va.mean(axis=1) + va.std(axis=1), alpha=0.2)
plt.xlabel("max_depth")
plt.ylabel("exactitude")
plt.title(f"Meilleure profondeur en validation : {profondeurs[int(np.argmax(va.mean(axis=1)))]}")
plt.legend()
plt.show()
```

À gauche, le modèle sous-apprend (les deux scores sont faibles) ; à droite, il sur-apprend (l'entraînement atteint 100 %, la validation baisse). La bande montre la dispersion entre plis.

## La recherche par grille sur un pipeline

```python-run
import pandas as pd
from sklearn.datasets import make_classification
from sklearn.model_selection import GridSearchCV
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import MinMaxScaler, StandardScaler

X, y = make_classification(n_samples=800, n_features=10, n_informative=5, random_state=1)
pipe = Pipeline([("echelle", StandardScaler()), ("knn", KNeighborsClassifier())])
grille = {"echelle": [StandardScaler(), MinMaxScaler()],          # on peut même régler le choix d'une étape
          "knn__n_neighbors": [3, 5, 11, 21, 41],
          "knn__weights": ["uniform", "distance"]}
recherche = GridSearchCV(pipe, grille, cv=5, scoring="accuracy").fit(X, y)
print(f"{len(recherche.cv_results_['params'])} combinaisons évaluées, chacune sur 5 plis")
print("Meilleure combinaison :", recherche.best_params_)
resultats = pd.DataFrame(recherche.cv_results_)[["param_knn__n_neighbors", "param_knn__weights", "mean_test_score", "std_test_score"]]
print(resultats.sort_values("mean_test_score", ascending=False).head(5).round(3).to_string(index=False))
```

`cv_results_` contient le score moyen et l'écart-type de chaque combinaison : les meilleures sont souvent séparées par moins que leur dispersion.

## Grille ou aléatoire à budget égal

```python-run
import numpy as np
from scipy.stats import loguniform, randint
from sklearn.datasets import make_classification
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import GridSearchCV, RandomizedSearchCV

X, y = make_classification(n_samples=1000, n_features=20, n_informative=8, flip_y=0.05, random_state=2)
modele = HistGradientBoostingClassifier(max_iter=50, random_state=0)

grille = GridSearchCV(modele, {"learning_rate": [0.01, 0.1, 1.0], "max_leaf_nodes": [8, 31, 63],
                               "min_samples_leaf": [5, 20, 80]}, cv=3, scoring="roc_auc").fit(X, y)
aleatoire = RandomizedSearchCV(modele, {"learning_rate": loguniform(0.01, 1.0), "max_leaf_nodes": randint(4, 64),
                                        "min_samples_leaf": randint(5, 100)},
                               n_iter=27, cv=3, scoring="roc_auc", random_state=0).fit(X, y)
print(f"Grille (27 combinaisons)    : AUC {grille.best_score_:.4f}, {grille.best_params_}")
print(f"Aléatoire (27 tirages)      : AUC {aleatoire.best_score_:.4f}, learning_rate {aleatoire.best_params_['learning_rate']:.3f}")
print("Valeurs de learning_rate essayées : grille 3, aléatoire", len(set(np.round(aleatoire.cv_results_['param_learning_rate'].astype(float), 4))))
```

Avec le même nombre d'essais, la recherche aléatoire explore 27 valeurs différentes du taux d'apprentissage, l'hyperparamètre le plus influent, contre 3 pour la grille. Ici, les deux trouvent une AUC presque identique, car la grille contenait par chance une bonne valeur (0,1) ; avec plus d'hyperparamètres, l'avantage de la recherche aléatoire grandit.

## Le meilleur score d'une recherche est optimiste

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import GridSearchCV, cross_val_score
from sklearn.svm import SVC

X, y = make_classification(n_samples=200, n_features=30, n_informative=4, flip_y=0.1, random_state=3)
grille = {"C": np.logspace(-2, 3, 12), "gamma": np.logspace(-4, 0, 12)}
interne = GridSearchCV(SVC(), grille, cv=5)
print(f"Meilleur score de la recherche (144 combinaisons) : {interne.fit(X, y).best_score_:.3f}")
print(f"Validation croisée imbriquée                      : {cross_val_score(interne, X, y, cv=5).mean():.3f}")
```

La recherche choisit la combinaison qui a eu le plus de chance sur ces plis. La validation imbriquée, qui relance la recherche dans chaque pli externe, donne une estimation plus basse et plus honnête.
