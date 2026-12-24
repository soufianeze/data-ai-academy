---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Une segmentation complète : préparation, choix de k, partitionnement, description des segments et visualisation par ACP.

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler

rng = np.random.default_rng(50)
segments_reels = [(400, 2, 8, 0.1), (60, 25, 1, 0.7), (900, 12, 2, 0.3), (150, 6, 20, 0.05)]
clients = pd.DataFrame(np.vstack([
    np.column_stack([rng.lognormal(np.log(p), 0.3, 250), rng.poisson(f, 250) + 1, rng.poisson(r, 250), rng.beta(1 + 10 * e, 11 - 10 * e, 250)])
    for p, f, r, e in segments_reels]), columns=["panier_moyen", "achats_par_an", "recence_jours", "part_promo"])

preparation = make_pipeline(
    FunctionTransformer(np.log1p, feature_names_out="one-to-one"),   # 1. réduire l'asymétrie des montants et comptages
    StandardScaler(),                                                 # 2. mettre toutes les variables à la même échelle
)
X = preparation.fit_transform(clients)

scores = {}
for k in range(2, 8):                                                 # 3. choisir k par la silhouette
    labels = KMeans(k, n_init=10, random_state=0).fit_predict(X)
    scores[k] = silhouette_score(X, labels)
k = max(scores, key=scores.get)
print("Silhouette par k :", {kk: round(v, 3) for kk, v in scores.items()}, "-> k =", k)

km = KMeans(k, n_init=10, random_state=0).fit(X)                     # 4. le partitionnement final
clients["segment"] = km.labels_

profil = clients.groupby("segment").agg(taille=("panier_moyen", "size"), panier=("panier_moyen", "median"),
                                        achats=("achats_par_an", "median"), recence=("recence_jours", "median"),
                                        promo=("part_promo", "mean")).round(2)
print(profil)                                                         # 5. décrire les segments

coords = PCA(n_components=2).fit_transform(X)                         # 6. projeter en 2D pour visualiser
plt.scatter(coords[:, 0], coords[:, 1], c=clients["segment"], cmap="tab10", s=8)
plt.xlabel("composante principale 1")
plt.ylabel("composante principale 2")
plt.title(f"{k} segments de clients projetés sur les deux premières composantes")
plt.show()
```

**Ce qu'il faut remarquer**

- Le logarithme puis la standardisation sont réunis dans un `Pipeline` : on pourra appliquer la **même** préparation à de nouveaux clients avant `km.predict`.
- La silhouette retrouve les quatre profils simulés.
- Le profil utilise des **médianes** pour les variables asymétriques : plus représentatives qu'une moyenne tirée par quelques gros clients.
- L'ACP sert à **visualiser** ; le partitionnement est fait dans l'espace complet des quatre variables.
