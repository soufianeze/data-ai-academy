---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le minimum local et n_init

```python-run
import numpy as np
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs

X, _ = make_blobs(n_samples=800, centers=8, cluster_std=0.8, random_state=3)
for graine in range(5):
    km = KMeans(8, init="random", n_init=1, random_state=graine).fit(X)
    print(f"Initialisation {graine} : inertie {km.inertia_:.0f}")
print(f"Meilleure de 20 initialisations k-means++ : {KMeans(8, n_init=20, random_state=0).fit(X).inertia_:.0f}")
```

Selon l'initialisation, K-Means converge vers des solutions différentes, parfois nettement moins bonnes. Plusieurs lancements (`n_init`) et l'initialisation *k-means++* limitent ce risque.

**Défi** : avec `init="random"` et `n_init=1`, combien de graines sur 20 trouvent la meilleure inertie ?

## Démonstration 2 : quand K-Means échoue

```python-run
import matplotlib.pyplot as plt
from sklearn.cluster import DBSCAN, KMeans
from sklearn.datasets import make_moons

X, _ = make_moons(n_samples=500, noise=0.06, random_state=0)
fig, axes = plt.subplots(1, 2, figsize=(11, 4))
axes[0].scatter(X[:, 0], X[:, 1], c=KMeans(2, n_init=10, random_state=0).fit_predict(X), cmap="viridis", s=10)
axes[0].set_title("K-Means : coupe en ligne droite")
axes[1].scatter(X[:, 0], X[:, 1], c=DBSCAN(eps=0.2, min_samples=5).fit_predict(X), cmap="viridis", s=10)
axes[1].set_title("DBSCAN : suit la densité")
plt.tight_layout()
plt.show()
```

K-Means cherche des groupes sphériques autour de centres : il ne peut pas séparer deux « lunes » imbriquées. DBSCAN regroupe les points connectés par des zones denses.

**Défi** : faites varier `eps` de DBSCAN (0,1 ; 0,3 ; 0,5). Que se passe-t-il ?

## Démonstration 3 : la stabilité d'une segmentation

```python-run
import numpy as np
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs
from sklearn.metrics import adjusted_rand_score

for ecart, nom in [(0.8, "groupes bien séparés"), (2.5, "groupes qui se chevauchent")]:
    X, _ = make_blobs(n_samples=1000, centers=4, cluster_std=ecart, random_state=1)
    rng = np.random.default_rng(0)
    reference = KMeans(4, n_init=10, random_state=0).fit(X)
    accords = []
    for _ in range(10):
        idx = rng.choice(1000, 800, replace=False)                # un sous-échantillon de 80 %
        km = KMeans(4, n_init=10, random_state=0).fit(X[idx])
        accords.append(adjusted_rand_score(reference.predict(X), km.predict(X)))
    print(f"{nom:<28} accord moyen entre segmentations : {np.mean(accords):.2f}")
```

L'**indice de Rand ajusté** mesure l'accord entre deux partitions (1 = identiques). Une segmentation qui change beaucoup quand on retire 20 % des données ne doit pas fonder des décisions importantes.

**Défi** : mesurez la stabilité pour k = 3, 4 et 6 sur les groupes qui se chevauchent.
