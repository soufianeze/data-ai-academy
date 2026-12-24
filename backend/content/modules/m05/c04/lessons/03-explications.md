---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Un gradient boosting codé à la main

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.tree import DecisionTreeRegressor

rng = np.random.default_rng(0)
x = np.sort(rng.uniform(0, 6, 200))
y = np.sin(x) * 3 + 0.5 * x + rng.normal(0, 0.4, 200)
X = x[:, None]

eta = 0.3
prediction = np.full_like(y, y.mean())                 # F0 : la moyenne
etapes = {0: prediction.copy()}
for m in range(1, 51):
    residus = y - prediction                          # ce que le modèle n'explique pas encore
    arbre = DecisionTreeRegressor(max_depth=2).fit(X, residus)
    prediction += eta * arbre.predict(X)              # un petit pas dans la bonne direction
    if m in (1, 5, 50):
        etapes[m] = prediction.copy()

plt.scatter(x, y, s=8, color="grey")
for m, p in etapes.items():
    plt.plot(x, p, label=f"{m} arbres (erreur {np.mean((y - p) ** 2):.2f})")
plt.legend()
plt.title("Chaque arbre corrige une partie des résidus")
plt.show()
```

Avec un seul arbre de profondeur 2, la prédiction est grossière ; après 50 arbres, elle suit la courbe.

## L'effet du taux d'apprentissage

```python-run
import numpy as np
from sklearn.datasets import make_regression
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.model_selection import train_test_split

X, y = make_regression(n_samples=1500, n_features=10, n_informative=6, noise=25, random_state=1)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0)

for eta in [1.0, 0.3, 0.1, 0.03]:
    gb = GradientBoostingRegressor(n_estimators=500, learning_rate=eta, max_depth=3, random_state=0).fit(X_tr, y_tr)
    erreurs = [np.mean((p - y_te) ** 2) for p in gb.staged_predict(X_te)]        # l'erreur de test après chaque arbre
    meilleur = int(np.argmin(erreurs)) + 1
    print(f"η = {eta:<4} meilleure erreur de test {min(erreurs):8.0f} atteinte avec {meilleur:3d} arbres ; après 500 : {erreurs[-1]:8.0f}")
```

Un grand taux d'apprentissage atteint vite son minimum puis sur-apprend ; un petit taux demande plus d'arbres mais atteint souvent une meilleure erreur.

## Bagging contre boosting

```python-run
from sklearn.datasets import make_classification
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.model_selection import cross_val_score

X, y = make_classification(n_samples=3000, n_features=20, n_informative=8, flip_y=0.05, class_sep=0.8, random_state=2)
modeles = {
    "Forêt aléatoire (300 arbres)": RandomForestClassifier(n_estimators=300, random_state=0, n_jobs=-1),
    "Gradient boosting (histogrammes)": HistGradientBoostingClassifier(learning_rate=0.1, max_iter=300, random_state=0),
}
for nom, m in modeles.items():
    print(f"{nom:<34} AUC {cross_val_score(m, X, y, cv=5, scoring='roc_auc').mean():.3f}")
```

Sur des données tabulaires, le boosting bien réglé fait souvent un peu mieux que la forêt ; la forêt reste une référence robuste et rapide à mettre en place.

## Les valeurs manquantes gérées nativement

```python-run
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor

rng = np.random.default_rng(3)
X = rng.normal(size=(2000, 3))
y = 2 * X[:, 0] + X[:, 1] + rng.normal(0, 0.5, 2000)
X[rng.random(X.shape) < 0.2] = np.nan                     # 20 % de valeurs manquantes

modele = HistGradientBoostingRegressor(random_state=0).fit(X[:1500], y[:1500])
print(f"R² sur le test malgré 20 % de valeurs manquantes : {modele.score(X[1500:], y[1500:]):.3f}")
```

À chaque division, l'algorithme apprend de quel côté envoyer les valeurs manquantes. XGBoost et LightGBM font de même : pas besoin d'imputation préalable.
