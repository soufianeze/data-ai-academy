---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Une comparaison honnête de méthodes de sélection : chaque sélection est placée dans un `Pipeline` et le nombre de variables est choisi par validation croisée.

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.feature_selection import SelectFromModel, SelectKBest, f_classif
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC

X, y = make_classification(n_samples=400, n_features=150, n_informative=8, n_redundant=4,
                           flip_y=0.05, random_state=5)                          # 1. peu d'observations, beaucoup de variables
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)
cv = StratifiedKFold(5, shuffle=True, random_state=0)

tout = Pipeline([("std", StandardScaler()), ("lr", LogisticRegression(max_iter=2000))])
print(f"Toutes les variables (150)     : AUC CV {cross_val_score(tout, X_tr, y_tr, cv=cv, scoring='roc_auc').mean():.3f}")

filtre = Pipeline([("std", StandardScaler()),
                   ("sel", SelectKBest(f_classif)),                              # 2. filtre univarié dans le pipeline
                   ("lr", LogisticRegression(max_iter=2000))])
grille = GridSearchCV(filtre, {"sel__k": [5, 10, 20, 40, 80]}, cv=cv, scoring="roc_auc").fit(X_tr, y_tr)
print(f"Filtre, k choisi = {grille.best_params_['sel__k']:<3}        : AUC CV {grille.best_score_:.3f}")

lasso = Pipeline([("std", StandardScaler()),
                  ("sel", SelectFromModel(LinearSVC(penalty="l1", dual=False, C=0.05))),  # 3. sélection embarquée (pénalité L1)
                  ("lr", LogisticRegression(max_iter=2000))])
print(f"SVM linéaire L1 puis logistique: AUC CV {cross_val_score(lasso, X_tr, y_tr, cv=cv, scoring='roc_auc').mean():.3f}")

meilleur = grille.best_estimator_                                               # 4. le meilleur pipeline, déjà réentraîné
retenues = np.flatnonzero(meilleur.named_steps["sel"].get_support())
print("Variables retenues :", [int(i) for i in retenues])
print(f"AUC sur le test intact : {grille.score(X_te, y_te):.3f}")               # 5. l'évaluation finale
```

**Ce qu'il faut remarquer**

- La sélection est une **étape du pipeline** : dans chaque pli, elle ne voit que les données d'entraînement de ce pli.
- Le nombre de variables `k` est un hyperparamètre réglé par `GridSearchCV` (le préfixe `sel__` désigne l'étape `sel`).
- Avec 150 variables pour 280 observations d'entraînement, réduire le nombre de variables améliore nettement l'AUC.
- Le jeu de test n'est utilisé qu'**une fois**, à la fin.
