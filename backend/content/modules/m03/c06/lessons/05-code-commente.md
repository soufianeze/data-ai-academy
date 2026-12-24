---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : une ACP programmée à la main

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(7)
n = 200
eleves = pd.DataFrame({"maths": rng.normal(12, 3, n)})
eleves["physique"] = 0.8 * eleves["maths"] + rng.normal(2.5, 1.5, n)     # très liée aux maths
eleves["francais"] = rng.normal(12, 3, n)
eleves["histoire"] = 0.7 * eleves["francais"] + rng.normal(3.5, 1.8, n)  # liée au français
eleves["sport"] = rng.normal(14, 2.5, n)                                 # indépendant

X = eleves.to_numpy()
Z = (X - X.mean(axis=0)) / X.std(axis=0, ddof=1)       # 1. centrer et réduire chaque variable
covariance = Z.T @ Z / (len(Z) - 1)                    # 2. matrice de covariance (= corrélation ici)
valeurs, vecteurs = np.linalg.eigh(covariance)         # 3. valeurs et vecteurs propres
ordre = np.argsort(valeurs)[::-1]                      #    eigh les renvoie en ordre croissant
valeurs, vecteurs = valeurs[ordre], vecteurs[:, ordre]
part = valeurs / valeurs.sum()                         # 4. part de variance de chaque composante
scores = Z @ vecteurs[:, :2]                           # 5. projection sur les deux premières

print("Part de variance :", part.round(3))
print("Cumulée :", part.cumsum().round(3))
print(pd.DataFrame(vecteurs[:, :2], index=eleves.columns, columns=["CP1", "CP2"]).round(2))
print("Coordonnées des trois premiers élèves :\n", scores[:3].round(2))
```

**Ce qu'il faut remarquer**

- On **réduit** les variables : sinon une variable mesurée sur une grande échelle dominerait l'ACP.
- `eigh` est faite pour les matrices symétriques (une covariance l'est) ; elle renvoie les valeurs propres en ordre croissant, d'où le tri.
- Le signe d'un vecteur propre est arbitraire : $v$ et $-v$ sont tous deux solutions.
- Les **coefficients** (ou « charges ») de chaque composante montrent quelles variables elle combine : ici un axe « scientifique » et un axe « littéraire », le sport restant à part.

## Programme 2 : vérifier avec la SVD et scikit-learn

```python-run
import numpy as np
from sklearn.decomposition import PCA

rng = np.random.default_rng(7)
X = rng.normal(size=(200, 4)) @ np.array([[2.0, 0.5, 0.0, 0.0],
                                          [0.0, 1.0, 0.3, 0.0],
                                          [0.0, 0.0, 0.5, 0.1],
                                          [0.0, 0.0, 0.0, 0.2]])
Xc = X - X.mean(axis=0)                                # l'ACP travaille sur des données centrées

U, s, Vt = np.linalg.svd(Xc, full_matrices=False)      # décomposition Xc = U Σ Vᵀ
variance_svd = s ** 2 / (len(Xc) - 1)                  # les valeurs singulières au carré donnent les variances

acp = PCA().fit(X)                                     # scikit-learn centre lui-même
print("Variances (SVD)    :", variance_svd.round(4))
print("Variances (sklearn):", acp.explained_variance_.round(4))
print("Mêmes axes (au signe près) :", np.allclose(np.abs(Vt), np.abs(acp.components_)))
```

**Ce qu'il faut remarquer**

- Les lignes de $V^T$ sont les axes principaux, les mêmes que les vecteurs propres de la covariance.
- La SVD évite de former la matrice de covariance : c'est plus précis numériquement, et c'est ce que fait scikit-learn.
