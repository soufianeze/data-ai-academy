---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations visuelles. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : ce que fait une matrice à un carré

```python-run
import matplotlib.pyplot as plt
import numpy as np

carre = np.array([[0, 1, 1, 0, 0], [0, 0, 1, 1, 0]], dtype=float)
matrices = {
    "Cisaillement": np.array([[1, 0.8], [0, 1]]),
    "Rotation 30°": np.array([[np.cos(np.pi / 6), -np.sin(np.pi / 6)], [np.sin(np.pi / 6), np.cos(np.pi / 6)]]),
    "Écrasement (det = 0)": np.array([[1, 2], [0.5, 1]]),
}
fig, axes = plt.subplots(1, 3, figsize=(12, 4))
for ax, (nom, M) in zip(axes, matrices.items()):
    image = M @ carre
    ax.fill(*carre, alpha=0.3, label="avant")
    ax.fill(*image, alpha=0.5, label="après")
    ax.set_title(f"{nom}\ndet = {np.linalg.det(M):.2f}")
    ax.set_aspect("equal")
    ax.set_xlim(-1, 3.5)
    ax.set_ylim(-0.5, 2)
axes[0].legend()
plt.tight_layout()
plt.show()
```

Le déterminant est l'aire du carré transformé. Une matrice de déterminant nul aplatit le carré sur une droite : on ne peut plus revenir en arrière, elle n'est pas inversible.

**Défi** : construisez une matrice qui double l'aire et effectue une symétrie (déterminant -2).

## Démonstration 2 : la similarité cosinus de documents

```python-run
import numpy as np

vocabulaire = ["données", "modèle", "client", "facture", "football", "match"]
documents = {
    "Article IA": [5, 4, 1, 0, 0, 0],
    "Guide CRM": [2, 0, 6, 3, 0, 0],
    "Note data science": [6, 5, 0, 0, 0, 0],
    "Résumé sportif": [0, 0, 0, 0, 5, 4],
}
noms = list(documents)
M = np.array([documents[n] for n in noms], dtype=float)
M_norm = M / np.linalg.norm(M, axis=1, keepdims=True)  # chaque ligne de norme 1
similarites = M_norm @ M_norm.T                         # tous les cosinus en un produit matriciel
for i, n in enumerate(noms):
    voisin = max((j for j in range(len(noms)) if j != i), key=lambda j: similarites[i, j])
    print(f"{n:<18} plus proche : {noms[voisin]:<18} ({similarites[i, voisin]:.2f})")
```

Les moteurs de recherche sémantique font exactement cela, avec des vecteurs de centaines de dimensions produits par un modèle de langage.

**Défi** : ajoutez un document « Analyse des factures clients » et trouvez son plus proche voisin.

## Démonstration 3 : itérer une matrice fait apparaître son vecteur propre dominant

```python-run
import numpy as np

# Part de marché : chaque mois, les clients restent ou changent d'opérateur.
transition = np.array([[0.90, 0.07, 0.05],   # vers A depuis A, B, C
                       [0.06, 0.88, 0.10],   # vers B
                       [0.04, 0.05, 0.85]])  # vers C
parts = np.array([0.5, 0.3, 0.2])
for mois in range(60):
    parts = transition @ parts
print("Parts après 60 mois :", parts.round(4))

valeurs, vecteurs = np.linalg.eig(transition)
v = np.real(vecteurs[:, np.argmax(np.real(valeurs))])
print("Vecteur propre de valeur propre 1, normalisé :", (v / v.sum()).round(4))
```

En appliquant la même transformation encore et encore, on converge vers le vecteur propre associé à la plus grande valeur propre : c'est l'équilibre de long terme. L'algorithme PageRank de Google repose sur ce principe.

**Défi** : partez de parts très différentes (1, 0, 0). L'équilibre change-t-il ?

## Démonstration 4 : la réduction de dimension en images

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA

chiffres = load_digits()                         # 1 797 images de 8 × 8 pixels = 64 dimensions
acp = PCA(n_components=2).fit(chiffres.data)
plan = acp.transform(chiffres.data)
print(f"Variance conservée par 2 composantes : {acp.explained_variance_ratio_.sum():.0%}")
plt.figure(figsize=(7, 5))
nuage = plt.scatter(plan[:, 0], plan[:, 1], c=chiffres.target, cmap="tab10", s=8)
plt.colorbar(nuage, label="chiffre")
plt.title("1 797 images de chiffres projetées sur 2 axes")
plt.show()
print("Composantes pour conserver 90 % de la variance :", PCA(0.9).fit(chiffres.data).n_components_)
```

64 dimensions ramenées à 2 : les chiffres forment déjà des groupes reconnaissables. Il en faut une vingtaine pour conserver 90 % de la variance.

**Défi** : reconstruisez une image à partir de 5, puis 20 composantes (`acp.inverse_transform`) et affichez-la avec `plt.imshow(... .reshape(8, 8))`.
