---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : traiter une image comme un tableau

Une image en niveaux de gris est un tableau 2D de nombres entre 0 (noir) et 255 (blanc). Les opérations sur les images sont des opérations sur des tableaux.

```python-run
import numpy as np

image = np.array([[ 10,  50,  90, 130],
                  [ 50, 120, 180, 200],
                  [ 90, 180, 240, 250],
                  [130, 200, 250, 255]], dtype=np.uint8)
negatif = 255 - image                                  # inversion des couleurs
eclaircie = np.clip(image.astype(int) + 60, 0, 255)    # astype évite le débordement des uint8
binaire = np.where(image > 127, 255, 0)                # seuillage
print(negatif, eclaircie, binaire, sep="\n\n")
print("Luminosité moyenne :", image.mean())
```

**Défi** : retournez l'image horizontalement avec le découpage `image[:, ::-1]`, puis faites-lui faire un quart de tour avec `np.rot90`.

## Démonstration 2 : distances entre magasins et clients

```python-run
import numpy as np

magasins = np.array([[0.0, 0.0], [5.0, 1.0], [2.0, 6.0]])            # coordonnées (km)
clients = np.array([[1.0, 1.0], [4.0, 2.0], [2.5, 5.0], [6.0, 6.0]])

# (4, 1, 2) - (1, 3, 2) -> (4, 3, 2) : toutes les différences client × magasin
ecarts = clients[:, np.newaxis, :] - magasins[np.newaxis, :, :]
distances = np.sqrt((ecarts ** 2).sum(axis=2))                         # (4, 3)
print(distances.round(2))
print("Magasin le plus proche de chaque client :", distances.argmin(axis=1))
```

**Défi** : calculez la distance moyenne parcourue si chaque client va dans son magasin le plus proche (indice : `distances.min(axis=1)`).

## Démonstration 3 : matrice de corrélation

```python-run
import numpy as np

rng = np.random.default_rng(0)
publicite = rng.uniform(1000, 5000, size=50)
visites = 2.0 * publicite + rng.normal(0, 800, size=50)
ventes = 0.05 * visites + rng.normal(0, 60, size=50)
meteo = rng.normal(22, 4, size=50)

donnees = np.vstack([publicite, visites, ventes, meteo])    # 4 variables × 50 observations
print(np.corrcoef(donnees).round(2))
```

Les coefficients proches de 1 révèlent des relations linéaires fortes (publicité → visites → ventes) ; la météo, tirée au hasard, n'est corrélée à rien. Vous approfondirez la corrélation au module 3.

**Défi** : ajoutez une variable `retours = -0.3 * ventes + bruit` et observez une corrélation négative.

## Démonstration 4 : une régression linéaire en trois lignes

```python-run
import numpy as np

surface = np.array([45, 60, 75, 90, 110, 130, 150])                  # m²
prix = np.array([620, 790, 980, 1150, 1390, 1600, 1830]) * 1000.0   # MAD

X = np.column_stack([np.ones_like(surface), surface])               # colonne de 1 pour l'ordonnée à l'origine
coefficients, *_ = np.linalg.lstsq(X, prix, rcond=None)              # moindres carrés
b, a = coefficients
print(f"prix ≈ {a:,.0f} × surface + {b:,.0f}")
print(f"Estimation pour 100 m² : {a * 100 + b:,.0f} MAD")
```

**Défi** : calculez l'erreur moyenne absolue du modèle sur les sept appartements (`np.abs(prix - X @ coefficients).mean()`).
