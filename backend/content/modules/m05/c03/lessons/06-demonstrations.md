---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : l'instabilité d'un arbre

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.tree import DecisionTreeClassifier

X, y = make_classification(n_samples=400, n_features=6, n_informative=3, random_state=5)
rng = np.random.default_rng(0)
for essai in range(4):
    lignes = rng.choice(400, 360, replace=False)              # on retire 10 % des données au hasard
    a = DecisionTreeClassifier(max_depth=3, random_state=0).fit(X[lignes], y[lignes])
    racine = a.tree_.feature[0], a.tree_.threshold[0]
    print(f"Essai {essai} : première question sur x{racine[0]} <= {racine[1]:.2f}")
```

Retirer quelques observations suffit parfois à changer la première question de l'arbre, et donc tout l'arbre. C'est sa **variance** élevée, que la forêt compense.

**Défi** : répétez l'expérience avec `max_depth=1`. L'arbre est-il plus stable ?

## Démonstration 2 : les frontières d'un arbre et d'une forêt

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import make_moons
from sklearn.ensemble import RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier

X, y = make_moons(n_samples=400, noise=0.3, random_state=0)
xx, yy = np.meshgrid(np.linspace(-2, 3, 250), np.linspace(-1.5, 2, 250))
fig, axes = plt.subplots(1, 3, figsize=(15, 4))
for ax, (nom, m) in zip(axes, [("arbre profondeur 3", DecisionTreeClassifier(max_depth=3)), ("arbre sans limite", DecisionTreeClassifier()),
                               ("forêt de 300 arbres", RandomForestClassifier(n_estimators=300, min_samples_leaf=3, random_state=0))]):
    m.fit(X, y)
    z = m.predict_proba(np.c_[xx.ravel(), yy.ravel()])[:, 1].reshape(xx.shape)
    ax.contourf(xx, yy, z, levels=20, cmap="RdBu_r", alpha=0.6)
    ax.scatter(X[:, 0], X[:, 1], c=y, cmap="RdBu_r", s=10, edgecolor="white")
    ax.set_title(nom)
plt.tight_layout()
plt.show()
```

L'arbre peu profond découpe l'espace en grands rectangles (biais) ; l'arbre sans limite isole chaque point bruité (variance) ; la forêt donne une frontière plus douce et plus juste.

**Défi** : comparez avec une régression logistique (chapitre 2). Pourquoi ne peut-elle pas séparer ces deux « lunes » ?

## Démonstration 3 : une forêt ne sait pas extrapoler

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(1)
x = rng.uniform(0, 10, 200)
y = 3 * x + rng.normal(0, 2, 200)
grille = np.linspace(0, 15, 300)[:, None]

plt.scatter(x, y, s=8, color="grey", label="entraînement (x de 0 à 10)")
for nom, m in [("régression linéaire", LinearRegression()), ("forêt aléatoire", RandomForestRegressor(random_state=0))]:
    plt.plot(grille, m.fit(x[:, None], y).predict(grille), label=nom)
plt.axvline(10, color="black", linestyle="--")
plt.legend()
plt.title("Au-delà des données d'entraînement, la forêt reste plate")
plt.show()
```

Une forêt prédit des **moyennes de feuilles** : elle ne peut jamais prédire au-delà des valeurs vues à l'entraînement. Pour des tendances (prix qui montent, croissance), il faut modéliser l'évolution autrement (variables relatives, modèle linéaire, différences).

**Défi** : entraînez la forêt pour prédire `y - 3x` (l'écart à la tendance) puis rajoutez la tendance. Le problème disparaît-il ?
