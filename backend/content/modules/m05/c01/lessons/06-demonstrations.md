---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : la courbe de complexité

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeRegressor

rng = np.random.default_rng(5)
X = rng.uniform(0, 10, (600, 2))
y = np.sin(X[:, 0]) * 3 + X[:, 1] + rng.normal(0, 1, 600)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0)

profondeurs = range(1, 16)
err_tr, err_te = [], []
for p in profondeurs:
    arbre = DecisionTreeRegressor(max_depth=p, random_state=0).fit(X_tr, y_tr)
    err_tr.append(np.mean((arbre.predict(X_tr) - y_tr) ** 2))
    err_te.append(np.mean((arbre.predict(X_te) - y_te) ** 2))

plt.plot(profondeurs, err_tr, marker="o", label="entraînement")
plt.plot(profondeurs, err_te, marker="o", label="test")
meilleure = profondeurs[int(np.argmin(err_te))]
plt.axvline(meilleure, color="grey", linestyle="--")
plt.xlabel("profondeur de l'arbre (complexité)")
plt.ylabel("erreur quadratique moyenne")
plt.title(f"L'erreur de test est minimale vers une profondeur de {meilleure}")
plt.legend()
plt.show()
```

L'erreur d'entraînement décroît toujours avec la complexité ; l'erreur de test décroît puis remonte. Le bon modèle est au creux de la courbe de test.

**Défi** : doublez le nombre d'observations. La profondeur optimale change-t-elle ?

## Démonstration 2 : la fuite de données

```python-run
import numpy as np
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline

rng = np.random.default_rng(6)
X = rng.normal(size=(100, 5000))                    # 5 000 variables de pur bruit
y = rng.integers(0, 2, 100)                         # une cible aléatoire : aucune prédiction possible

X_sel = SelectKBest(f_classif, k=20).fit_transform(X, y)       # ERREUR : sélection sur toutes les données
fuite = cross_val_score(LogisticRegression(max_iter=1000), X_sel, y, cv=5).mean()
propre = cross_val_score(make_pipeline(SelectKBest(f_classif, k=20), LogisticRegression(max_iter=1000)), X, y, cv=5).mean()
print(f"Avec fuite : exactitude {fuite:.0%}  (illusion)")
print(f"Sans fuite : exactitude {propre:.0%}  (le hasard, comme attendu)")
```

En choisissant les variables avec **toutes** les données, on a utilisé le test pour construire le modèle : le résultat paraît excellent sur une cible purement aléatoire. Dans un `Pipeline`, la sélection est refaite dans chaque pli, sans voir les données de validation.

**Défi** : remplacez `k=20` par `k=200`. Comment évolue l'illusion ?

## Démonstration 3 : le découpage temporel

```python-run
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error

rng = np.random.default_rng(8)
jours = pd.date_range("2023-01-01", periods=900)
t = np.arange(900)
ventes = 100 + 0.08 * t + 15 * np.sin(2 * np.pi * t / 7) + rng.normal(0, 5, 900)
df = pd.DataFrame({"t": t, "jour_semaine": jours.day_of_week, "ventes": ventes})

aleatoire = df.sample(frac=1, random_state=0)
tr, te = aleatoire.iloc[:720], aleatoire.iloc[720:]
m = RandomForestRegressor(random_state=0).fit(tr[["t", "jour_semaine"]], tr["ventes"])
print(f"Découpage aléatoire : erreur {mean_absolute_error(te['ventes'], m.predict(te[['t', 'jour_semaine']])):.1f}")

tr, te = df.iloc[:720], df.iloc[720:]
m = RandomForestRegressor(random_state=0).fit(tr[["t", "jour_semaine"]], tr["ventes"])
print(f"Découpage temporel  : erreur {mean_absolute_error(te['ventes'], m.predict(te[['t', 'jour_semaine']])):.1f}")
```

Avec un découpage aléatoire, le modèle connaît les jours qui entourent chaque jour de test : l'évaluation est trop optimiste. En production, il devra prédire le **futur** ; seul le découpage temporel mesure cela (et révèle ici que la forêt ne sait pas extrapoler une tendance).

**Défi** : remplacez la forêt par une `LinearRegression` et comparez les deux découpages.
