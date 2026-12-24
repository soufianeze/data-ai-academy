---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée sur un cas concret. Exécutez les blocs, puis modifiez les données.

## La similarité cosinus pour comparer des clients

```python-run
import numpy as np

# dépenses annuelles (MAD) : alimentation, high-tech, mode, maison
clients = {
    "Amine": np.array([5200, 300, 800, 1200]),
    "Salma": np.array([10400, 600, 1600, 2400]),
    "Youssef": np.array([900, 6500, 400, 300]),
}
def cosinus(u, v):
    return u @ v / (np.linalg.norm(u) * np.linalg.norm(v))

for a, b in [("Amine", "Salma"), ("Amine", "Youssef")]:
    print(f"{a} / {b} : cosinus {cosinus(clients[a], clients[b]):.3f} | distance {np.linalg.norm(clients[a] - clients[b]):,.0f}")
```

Salma dépense deux fois plus qu'Amine, mais exactement dans les mêmes proportions : leur cosinus vaut 1, alors que leur distance euclidienne est grande. Le cosinus compare des **profils**, la distance compare des **niveaux**.

## Le produit matriciel en pratique : un calcul de coûts

```python-run
import numpy as np

# ingrédients (kg) par recette : farine, sucre, beurre
recettes = np.array([[0.50, 0.20, 0.25],    # croissants (par fournée)
                     [0.40, 0.30, 0.10],    # gâteaux
                     [0.80, 0.05, 0.05]])   # pain
prix = np.array([[9.0, 8.0, 7.5],           # prix au kg chez trois fournisseurs (colonnes)
                 [11.0, 10.5, 12.0],
                 [85.0, 90.0, 80.0]])
production = np.array([40, 15, 60])         # fournées par semaine

couts = recettes @ prix                     # coût d'une fournée chez chaque fournisseur
print("Coût par fournée :\n", couts.round(2))
print("Coût hebdomadaire par fournisseur :", (production @ couts).round(0))
```

Une seule multiplication calcule le coût de chaque recette chez chaque fournisseur ; une seconde donne le budget hebdomadaire.

## Résoudre un système : un mélange

```python-run
import numpy as np

# Un engrais doit contenir 30 kg d'azote, 20 kg de phosphore et 25 kg de potassium.
# Trois produits disponibles (teneur par sac) :
teneurs = np.array([[0.20, 0.10, 0.05],     # azote dans les produits 1, 2, 3
                    [0.05, 0.25, 0.05],     # phosphore
                    [0.10, 0.05, 0.30]])    # potassium
besoin = np.array([30.0, 20.0, 25.0])
sacs = np.linalg.solve(teneurs, besoin)
print("Sacs de chaque produit :", sacs.round(1))
print("Vérification :", teneurs @ sacs)
```

## Le rang et la redondance

```python-run
import numpy as np

rng = np.random.default_rng(0)
ventes_magasin = rng.uniform(100, 500, 50)
ventes_web = rng.uniform(50, 300, 50)
X = np.column_stack([ventes_magasin, ventes_web, ventes_magasin + ventes_web])   # la 3e colonne est la somme
print("Nombre de colonnes :", X.shape[1], "| rang :", np.linalg.matrix_rank(X))
print("Déterminant de XᵀX :", np.linalg.det(X.T @ X))
```

Une colonne qui est combinaison des autres n'apporte aucune information : le rang le révèle, et la régression sur ces trois colonnes n'aurait pas de solution unique.

## Les directions principales d'un nuage de points

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(3)
taille = rng.normal(170, 8, 300)
poids = 0.9 * (taille - 170) + rng.normal(70, 4, 300)
X = np.column_stack([taille, poids])
Xc = X - X.mean(axis=0)
valeurs, vecteurs = np.linalg.eigh(np.cov(Xc.T))
print("Variances le long des axes principaux :", valeurs.round(1))
print(f"Part de variance du premier axe : {valeurs[-1] / valeurs.sum():.0%}")

plt.scatter(Xc[:, 0], Xc[:, 1], s=8, alpha=0.5)
for val, vec in zip(valeurs, vecteurs.T):
    plt.arrow(0, 0, *(2 * np.sqrt(val) * vec), width=0.3, color="crimson")
plt.axis("equal")
plt.title("Les vecteurs propres de la covariance")
plt.show()
```

Le premier vecteur propre suit l'allongement du nuage ; il porte l'essentiel de la variance. Projeter les points sur cet axe résume deux variables en une seule, en perdant peu d'information.

## La SVD pour compresser

```python-run
import numpy as np

x = np.linspace(-3, 3, 120)
image = np.exp(-(x[:, None] ** 2 + x[None, :] ** 2) / 2) + 0.4 * np.sin(2 * x)[:, None] * np.cos(x)[None, :]
U, s, Vt = np.linalg.svd(image)
for k in [1, 2, 5]:
    approx = U[:, :k] @ np.diag(s[:k]) @ Vt[:k]
    erreur = np.linalg.norm(image - approx) / np.linalg.norm(image)
    stockage = k * (U.shape[0] + Vt.shape[1] + 1) / image.size
    print(f"Rang {k} : erreur relative {erreur:.1e}, stockage {stockage:.1%} de l'original")
```

Cette « image » de 120 × 120 pixels est reconstruite quasi parfaitement avec deux composantes seulement : sa structure tient en peu de nombres.
