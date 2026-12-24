---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations qui montrent les pièges classiques des statistiques descriptives. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : même moyenne, distributions différentes

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(3)
groupes = {
    "symétrique": rng.normal(50, 10, 1000),
    "bimodale": np.concatenate([rng.normal(35, 4, 500), rng.normal(65, 4, 500)]),
    "asymétrique": 50 + rng.exponential(10, 1000) - 10,
}
fig, axes = plt.subplots(1, 3, figsize=(12, 3), sharey=True)
for ax, (nom, x) in zip(axes, groupes.items()):
    ax.hist(x, bins=40, color="#55a868")
    ax.set_title(f"{nom}\nmoy. {x.mean():.1f} | méd. {np.median(x):.1f} | σ {x.std(ddof=1):.1f}")
plt.tight_layout()
plt.show()
```

Trois distributions de même moyenne (environ 50) : seule la visualisation révèle la bimodalité (deux populations mélangées) ou l'asymétrie. **Toujours tracer la distribution** avant de résumer par quelques nombres.

**Défi** : ajoutez une distribution uniforme entre 30 et 70 et comparez son écart-type.

## Démonstration 2 : l'effet d'une seule valeur

```python-run
import numpy as np

base = np.array([12, 14, 15, 15, 16, 17, 18, 19, 20, 21])
for extreme in [22, 50, 200, 2000]:
    x = np.append(base, extreme)
    q1, q3 = np.quantile(x, [0.25, 0.75])
    print(f"extrême = {extreme:>5} | moyenne {x.mean():7.1f} | médiane {np.median(x):5.1f} | "
          f"écart-type {x.std(ddof=1):7.1f} | IQR {q3 - q1:4.1f}")
```

Moyenne et écart-type explosent ; médiane et IQR restent stables. C'est la définition pratique de la **robustesse**.

**Défi** : calculez la moyenne tronquée à 10 % (`scipy.stats.trim_mean`) pour chaque cas.

## Démonstration 3 : le paradoxe de l'agrégation

```python-run
import pandas as pd

ventes = pd.DataFrame({
    "magasin": ["A", "A", "B", "B"],
    "rayon": ["épicerie", "électronique", "épicerie", "électronique"],
    "tickets": [900, 100, 200, 800],
    "panier_moyen": [80, 900, 85, 950],
})
ventes["ca"] = ventes["tickets"] * ventes["panier_moyen"]
print(ventes)
global_ = ventes.groupby("magasin")[["ca", "tickets"]].sum()
global_["panier_moyen"] = global_["ca"] / global_["tickets"]
print(global_)
```

Dans **chaque** rayon, le magasin B a un panier moyen plus élevé que A. Pourtant, au niveau global, l'écart est énorme pour une autre raison : B vend surtout de l'électronique. Comparer des moyennes globales sans regarder la **composition** des groupes peut mener à de fausses conclusions (paradoxe de Simpson, étudié au chapitre sur les probabilités).

**Défi** : calculez le panier moyen global de A et B si les deux magasins avaient la composition de A.

## Démonstration 4 : la loi des grands nombres en action

```python-run
import numpy as np

rng = np.random.default_rng(0)
population = rng.lognormal(5.5, 0.7, 1_000_000)
print(f"Moyenne de la population : {population.mean():.1f}")
for n in [10, 100, 1000, 10000]:
    moyennes = [rng.choice(population, n).mean() for _ in range(200)]
    print(f"n = {n:>5} : moyenne d'échantillon entre {np.percentile(moyennes, 5):.1f} et {np.percentile(moyennes, 95):.1f} (90 % des cas)")
```

Plus l'échantillon est grand, plus sa moyenne est proche de celle de la population. Un indicateur calculé sur 10 observations doit être présenté avec prudence. Cette idée sera formalisée au chapitre 3 (théorème central limite).

**Défi** : faites la même expérience avec la médiane.
