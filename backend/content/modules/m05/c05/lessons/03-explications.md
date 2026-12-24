---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## K-Means pas à pas

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(0)
X = np.vstack([rng.normal(c, 0.6, (60, 2)) for c in [(0, 0), (4, 1), (1.5, 4)]])
centres = X[rng.choice(len(X), 3, replace=False)]                  # initialisation au hasard

fig, axes = plt.subplots(1, 4, figsize=(16, 3.6), sharey=True)
for etape, ax in enumerate(axes):
    distances = np.linalg.norm(X[:, None, :] - centres[None, :, :], axis=2)
    groupes = distances.argmin(axis=1)                              # affectation au centre le plus proche
    inertie = (distances.min(axis=1) ** 2).sum()
    ax.scatter(X[:, 0], X[:, 1], c=groupes, cmap="viridis", s=12)
    ax.scatter(centres[:, 0], centres[:, 1], c="red", marker="X", s=150)
    ax.set_title(f"itération {etape} : inertie {inertie:.0f}")
    centres = np.array([X[groupes == j].mean(axis=0) for j in range(3)])   # mise à jour des centres
plt.tight_layout()
plt.show()
```

En quelques itérations, les centres rejoignent le cœur de chaque groupe et l'inertie diminue.

## Sans standardisation, une variable domine

```python-run
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(1)
clients = pd.DataFrame({"depense_annuelle": np.r_[rng.normal(20000, 3000, 100), rng.normal(22000, 3000, 100)],
                        "visites_par_mois": np.r_[rng.normal(2, 0.5, 100), rng.normal(8, 0.5, 100)]})
vrai = np.r_[np.zeros(100), np.ones(100)]

brut = KMeans(2, n_init=10, random_state=0).fit_predict(clients)
std = KMeans(2, n_init=10, random_state=0).fit_predict(StandardScaler().fit_transform(clients))
accord = lambda g: max(np.mean(g == vrai), np.mean(g != vrai))
print(f"Sans standardisation : {accord(brut):.0%} des clients retrouvent leur vrai groupe")
print(f"Avec standardisation : {accord(std):.0%}")
```

Les deux profils diffèrent par le **nombre de visites**, mais sans standardisation la dépense (en milliers) écrase tout : K-Means coupe selon la dépense.

## Le coude et la silhouette

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs
from sklearn.metrics import silhouette_score

X, _ = make_blobs(n_samples=600, centers=4, cluster_std=1.1, random_state=7)
ks = range(2, 10)
inerties, silhouettes = [], []
for k in ks:
    km = KMeans(k, n_init=10, random_state=0).fit(X)
    inerties.append(km.inertia_)
    silhouettes.append(silhouette_score(X, km.labels_))

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 3.6))
ax1.plot(ks, inerties, marker="o")
ax1.set_title("Inertie : un coude vers k = 4")
ax2.plot(ks, silhouettes, marker="o", color="#d95f02")
ax2.set_title(f"Silhouette maximale pour k = {ks[int(np.argmax(silhouettes))]}")
for ax in (ax1, ax2):
    ax.set_xlabel("nombre de groupes k")
plt.tight_layout()
plt.show()
```

Les deux critères s'accordent ici sur 4 groupes. Sur des données réelles, ils sont souvent moins nets : le critère métier tranche.

## Décrire les segments

```python-run
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(2)
profils = [(4, 300, 0.1), (1, 900, 0.6), (12, 120, 0.2)]          # (visites/mois, panier, part en ligne)
clients = pd.DataFrame(np.vstack([np.column_stack([rng.normal(v, v * 0.2, 150), rng.normal(p, p * 0.2, 150),
                                                   rng.uniform(e - 0.1, e + 0.1, 150)]) for v, p, e in profils]),
                       columns=["visites", "panier", "part_en_ligne"])
clients["segment"] = KMeans(3, n_init=10, random_state=0).fit_predict(StandardScaler().fit_transform(clients))
profil = clients.groupby("segment").agg(taille=("visites", "size"), visites=("visites", "mean"),
                                        panier=("panier", "mean"), part_en_ligne=("part_en_ligne", "mean")).round(2)
print(profil)
print("\nÉcart à la moyenne générale (en %) :")
print((clients.groupby("segment")[["visites", "panier", "part_en_ligne"]].mean() / clients[["visites", "panier", "part_en_ligne"]].mean() * 100 - 100).round(0))
```

Le tableau des écarts à la moyenne permet de nommer les segments : « habitués à petit panier », « acheteurs occasionnels à gros panier, souvent en ligne », « réguliers à panier moyen ».
