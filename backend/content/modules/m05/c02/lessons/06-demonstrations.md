---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le chemin de régularisation

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.linear_model import Lasso, Ridge
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(20)
X = StandardScaler().fit_transform(rng.normal(size=(200, 6)))
y = X @ np.array([3, -2, 1.5, 0, 0, 0.5]) + rng.normal(0, 1, 200)
alphas = np.logspace(-3, 1.5, 60)

fig, axes = plt.subplots(1, 2, figsize=(12, 4))
for ax, Modele, nom in [(axes[0], Ridge, "Ridge"), (axes[1], Lasso, "Lasso")]:
    chemins = np.array([Modele(alpha=a * (100 if nom == "Ridge" else 1)).fit(X, y).coef_ for a in alphas])
    ax.plot(alphas, chemins)
    ax.set_xscale("log")
    ax.set_xlabel("α" + (" (× 100)" if nom == "Ridge" else ""))
    ax.set_title(f"{nom} : coefficients selon la force de régularisation")
    ax.axhline(0, color="black", linewidth=0.8)
plt.tight_layout()
plt.show()
```

Ridge rapproche progressivement tous les coefficients de zéro sans les y amener ; le Lasso les annule l'un après l'autre, les moins utiles d'abord.

**Défi** : avec le Lasso, à partir de quelle valeur de α ne reste-t-il que deux variables ?

## Démonstration 2 : la frontière de décision logistique

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.linear_model import LogisticRegression

rng = np.random.default_rng(21)
X = np.vstack([rng.normal([0, 0], 1, (150, 2)), rng.normal([2.5, 2], 1, (150, 2))])
y = np.r_[np.zeros(150), np.ones(150)]
modele = LogisticRegression().fit(X, y)

xx, yy = np.meshgrid(np.linspace(-3, 5.5, 200), np.linspace(-3, 5, 200))
p = modele.predict_proba(np.c_[xx.ravel(), yy.ravel()])[:, 1].reshape(xx.shape)
plt.contourf(xx, yy, p, levels=20, cmap="RdBu_r", alpha=0.6)
plt.colorbar(label="probabilité de la classe 1")
plt.contour(xx, yy, p, levels=[0.5], colors="black")
plt.scatter(X[:, 0], X[:, 1], c=y, cmap="RdBu_r", edgecolor="white", s=20)
plt.title("La frontière (p = 0,5) est une droite")
plt.show()
```

La régression logistique produit une frontière **linéaire** et des probabilités qui varient en douceur autour d'elle. Pour des frontières courbes, il faut ajouter des variables (carrés, interactions) ou changer de modèle (chapitres 3 et 4).

**Défi** : dessinez la frontière correspondant au seuil 0,2. Où se déplace-t-elle ?

## Démonstration 3 : l'échelle compte pour la régularisation

```python-run
import numpy as np
from sklearn.linear_model import Lasso

rng = np.random.default_rng(22)
revenu_mad = rng.normal(8000, 2500, 300)
age = rng.normal(40, 10, 300)
y = 0.002 * revenu_mad + 0.5 * age + rng.normal(0, 2, 300)

brut = Lasso(alpha=1).fit(np.column_stack([revenu_mad, age]), y).coef_
X_std = np.column_stack([(revenu_mad - revenu_mad.mean()) / revenu_mad.std(), (age - age.mean()) / age.std()])
std = Lasso(alpha=1).fit(X_std, y).coef_
print("Sans standardisation :", brut.round(4))
print("Avec standardisation :", std.round(3))
```

Sans standardisation, la pénalité traite très différemment le revenu (coefficient minuscule car l'unité est petite) et l'âge. Après standardisation, les deux effets, d'ampleurs comparables, sont pénalisés équitablement.

**Défi** : exprimez le revenu en milliers de dirhams sans standardiser. Que deviennent les coefficients ?
