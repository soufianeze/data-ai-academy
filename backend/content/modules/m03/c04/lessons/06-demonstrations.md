---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations sur les forces et les limites de la régression. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : la variable de confusion

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(6)
n = 500
temperature = rng.uniform(10, 38, n)
glaces = 50 + 8 * temperature + rng.normal(0, 30, n)              # ventes de glaces
coups_soleil = 2 + 0.9 * temperature + rng.normal(0, 4, n)        # consultations pour coups de soleil

print(f"Corrélation glaces / coups de soleil : {np.corrcoef(glaces, coups_soleil)[0, 1]:.2f}")
seul = LinearRegression().fit(glaces.reshape(-1, 1), coups_soleil)
avec = LinearRegression().fit(np.column_stack([glaces, temperature]), coups_soleil)
print(f"Effet des glaces seules : {seul.coef_[0]:.3f} consultation par glace vendue")
print(f"Effet des glaces à température égale : {avec.coef_[0]:.3f}")
```

Les glaces ne causent pas les coups de soleil : la température agit sur les deux. Une fois la température introduite dans le modèle, l'effet des glaces devient quasi nul.

**Défi** : retirez la température et ajoutez à la place une variable « mois » ; que devient l'effet des glaces ?

## Démonstration 2 : la multicolinéarité

```python-run
import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(0)
for essai in range(3):
    surface = rng.uniform(40, 150, 60)
    pieces = surface / 25 + rng.normal(0, 0.15, 60)              # presque proportionnel à la surface
    prix = 10_000 * surface + rng.normal(0, 80_000, 60)
    modele = LinearRegression().fit(np.column_stack([surface, pieces]), prix)
    print(f"Échantillon {essai + 1} : coef surface {modele.coef_[0]:>10,.0f} | coef pièces {modele.coef_[1]:>12,.0f}")
print(f"Corrélation surface / pièces : {np.corrcoef(surface, pieces)[0, 1]:.3f}")
```

Quand deux variables explicatives sont presque redondantes, le modèle ne sait pas à laquelle attribuer l'effet : les coefficients changent fortement d'un échantillon à l'autre, parfois avec un signe absurde, alors que les prédictions restent bonnes.

**Défi** : refaites l'expérience avec la surface seule et comparez la stabilité du coefficient.

## Démonstration 3 : le danger de l'extrapolation

```python-run
import numpy as np

rng = np.random.default_rng(9)
age = rng.uniform(2, 12, 80)                                      # âges des enfants observés
taille = 75 + 6.5 * age + rng.normal(0, 4, 80)
a, b = np.polyfit(age, taille, 1)
for a_predire in [6, 12, 30, 50]:
    print(f"âge {a_predire:>2} ans : taille prédite {a * a_predire + b:.0f} cm")
```

Le modèle est excellent entre 2 et 12 ans, mais prédit 2,70 m à 30 ans et plus de 4 m à 50 ans. Une relation estimée sur un domaine ne vaut que sur ce domaine.

**Défi** : ajustez une régression polynomiale de degré 3 (`np.polyfit(age, taille, 3)`) et observez ses prédictions hors domaine.

## Démonstration 4 : surapprentissage avec trop de variables

```python-run
import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(1)
n = 40
x_utile = rng.normal(0, 1, n)
y = 3 * x_utile + rng.normal(0, 1, n)
x_test = rng.normal(0, 1, 1000)
y_test = 3 * x_test + rng.normal(0, 1, 1000)

for bruit in [0, 5, 20, 35]:
    X = np.column_stack([x_utile, rng.normal(0, 1, (n, bruit))])          # variables sans aucun lien
    Xt = np.column_stack([x_test, rng.normal(0, 1, (1000, bruit))])
    m = LinearRegression().fit(X, y)
    print(f"{bruit:>2} variables inutiles : R² apprentissage {m.score(X, y):.3f} | R² sur nouvelles données {m.score(Xt, y_test):.3f}")
```

Ajouter des variables augmente **toujours** le R² sur les données d'apprentissage, même quand elles sont du pur bruit ; mais les performances sur de nouvelles données se dégradent. C'est le **surapprentissage**, au cœur du module 5 : on évalue toujours un modèle sur des données qu'il n'a pas vues.

**Défi** : calculez le R² ajusté, $1 - (1 - R^2)\frac{n - 1}{n - p - 1}$, pour chaque cas.
