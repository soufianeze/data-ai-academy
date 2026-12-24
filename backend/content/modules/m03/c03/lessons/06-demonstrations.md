---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations visuelles des propriétés des lois. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le théorème central limite en images

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(0)
lois = {"uniforme": lambda size: rng.uniform(0, 1, size),
        "exponentielle": lambda size: rng.exponential(1, size),
        "dé à 6 faces": lambda size: rng.integers(1, 7, size)}
fig, axes = plt.subplots(3, 3, figsize=(11, 7))
for ligne, (nom, tirer) in enumerate(lois.items()):
    for colonne, n in enumerate([1, 5, 50]):
        moyennes = tirer((10_000, n)).mean(axis=1)
        axes[ligne, colonne].hist(moyennes, bins=40, color="#4c72b0")
        axes[ligne, colonne].set_title(f"{nom}, moyenne de n = {n}", fontsize=9)
plt.tight_layout()
plt.show()
```

Quelle que soit la loi de départ, l'histogramme des moyennes prend la forme d'une cloche quand $n$ augmente, et se resserre.

**Défi** : ajoutez une loi log-normale très asymétrique (`sigma=1.5`) : faut-il un $n$ plus grand ?

## Démonstration 2 : quand la loi normale ne convient pas

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(5)
rendements = stats.t.rvs(df=3, size=5000, random_state=rng) * 0.01      # rendements journaliers à queues épaisses
mu, sigma = rendements.mean(), rendements.std()
for k in [3, 4, 5]:
    observe = np.mean(np.abs(rendements - mu) > k * sigma)
    normal = 2 * stats.norm.sf(k)
    print(f"Écart > {k} σ : observé {observe:.4%} | prévu par la loi normale {normal:.4%} (x{observe / normal:.0f})")
print(f"Kurtosis en excès : {stats.kurtosis(rendements):.1f} (0 pour une loi normale)")
```

Les rendements financiers ont des **queues épaisses** : les événements extrêmes y sont des dizaines de fois plus fréquents que ne le prévoit la loi normale. Utiliser une loi normale pour estimer un risque extrême peut conduire à le sous-estimer gravement.

**Défi** : comparez les quantiles 99,9 % observé et normal.

## Démonstration 3 : la taille d'échantillon et la marge d'erreur

```python-run
import math

from scipy import stats

z = stats.norm.ppf(0.975)
print("Marge d'erreur d'un sondage (proportion proche de 50 %) :")
for n in [100, 400, 1000, 2500, 10_000]:
    print(f"  n = {n:>6} : ± {100 * z * math.sqrt(0.25 / n):.1f} points")
for marge in [0.05, 0.03, 0.01]:
    print(f"Pour ± {marge:.0%} : n = {math.ceil(z ** 2 * 0.25 / marge ** 2)}")
```

Diviser la marge d'erreur par 2 demande 4 fois plus de personnes interrogées. Un sondage de 1 000 personnes a une marge d'environ ± 3 points, quelle que soit la taille de la population.

**Défi** : calculez la taille nécessaire si l'on s'attend à une proportion de 10 % plutôt que 50 %.

## Démonstration 4 : la loi des événements rares

```python-run
import matplotlib.pyplot as plt
import numpy as np
from scipy import stats

k = np.arange(0, 15)
fig, ax = plt.subplots(figsize=(8, 3.5))
for n, p in [(10, 0.4), (40, 0.1), (400, 0.01)]:
    ax.plot(k, stats.binom.pmf(k, n, p), "o-", label=f"B({n}, {p})", alpha=0.7)
ax.plot(k, stats.poisson.pmf(k, 4), "k--", label="Poisson(4)")
ax.set_xlabel("k")
ax.set_ylabel("P(X = k)")
ax.legend()
plt.show()
```

Les trois binomiales ont la même espérance (4). Plus $n$ est grand et $p$ petit, plus la binomiale se rapproche de la loi de Poisson : c'est pourquoi la loi de Poisson modélise si bien les événements rares parmi beaucoup d'occasions (accidents, pannes, clics sur une publicité).

**Défi** : tracez aussi la loi normale $\mathcal{N}(4, 4)$ et comparez.
