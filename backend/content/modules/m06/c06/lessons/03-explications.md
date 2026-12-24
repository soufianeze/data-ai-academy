---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Une attention calculée à la main

Quatre jetons, représentés par des vecteurs de dimension 4 choisis pour que « chat » et « dort » se ressemblent. Pour simplifier, les requêtes, clés et valeurs sont les vecteurs eux-mêmes (pas de projection apprise).

```python-run
import numpy as np


def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)


jetons = ["le", "chat", "dort", "ici"]
X = np.array([[1.0, 0.0, 0.0, 0.2],
              [0.0, 1.0, 0.8, 0.0],
              [0.0, 0.9, 1.0, 0.1],
              [0.3, 0.0, 0.1, 1.0]])
Q, K, V = X, X, X
scores = Q @ K.T / np.sqrt(K.shape[1])                 # similarité de chaque requête avec chaque clé
poids = softmax(scores)                                # une ligne par jeton, somme = 1
sortie = poids @ V                                     # moyenne pondérée des valeurs

print("Poids d'attention (ligne = jeton qui regarde) :")
print("       " + "  ".join(f"{j:>5}" for j in jetons))
for j, ligne in zip(jetons, poids):
    print(f"{j:>5}  " + "  ".join(f"{p:5.2f}" for p in ligne))
print("Nouvelle représentation de « chat » :", sortie[1].round(2))
```

« chat » accorde le plus de poids à lui-même et à « dort », son voisin sémantique ; sa nouvelle représentation mélange les deux. Dans un vrai Transformer, des matrices $W_Q$, $W_K$, $W_V$ apprises transforment les vecteurs avant ce calcul, ce qui permet de chercher autre chose que la simple ressemblance (le sujet d'un verbe, l'antécédent d'un pronom…).

## Le rôle de la mise à l'échelle

```python-run
import numpy as np


def softmax(z):
    e = np.exp(z - z.max())
    return e / e.sum()


rng = np.random.default_rng(0)
for d in [4, 64, 1024]:
    q, K = rng.normal(size=d), rng.normal(size=(8, d))
    brut, echelle = softmax(K @ q), softmax(K @ q / np.sqrt(d))
    print(f"d = {d:>4} : poids maximal sans mise à l'échelle {brut.max():.3f} | avec {echelle.max():.3f}")
```

Sans la division par $\sqrt{d}$, l'écart-type des produits scalaires vaut $\sqrt{d}$ : en grande dimension, le softmax met presque tout son poids sur une seule clé, et ses gradients s'annulent. Avec la mise à l'échelle, le poids maximal reste modéré même en dimension 1 024 : l'attention continue de répartir son poids entre plusieurs clés et peut apprendre.

## Le masque causal

```python-run
import numpy as np

n = 5
scores = np.random.default_rng(1).normal(size=(n, n))
masque = np.triu(np.ones((n, n), dtype=bool), k=1)       # True au-dessus de la diagonale : le futur
scores_masques = np.where(masque, -np.inf, scores)
e = np.exp(scores_masques - scores_masques.max(axis=1, keepdims=True))
poids = e / e.sum(axis=1, keepdims=True)
print(poids.round(2))
```

Chaque ligne ne donne du poids qu'aux positions précédentes et à elle-même : le premier jeton ne voit que lui-même, le dernier voit toute la séquence. C'est le mécanisme de tous les modèles génératifs de type GPT.

## L'encodage de position sinusoïdal

```python-run
import numpy as np


def encodage_position(n_positions, d):
    pos = np.arange(n_positions)[:, None]
    i = np.arange(d // 2)[None, :]
    angles = pos / 10000 ** (2 * i / d)
    pe = np.zeros((n_positions, d))
    pe[:, 0::2] = np.sin(angles)                         # dimensions paires : sinus
    pe[:, 1::2] = np.cos(angles)                         # dimensions impaires : cosinus
    return pe


pe = encodage_position(50, 16)
print("Forme :", pe.shape)
similarite = pe @ pe[10] / (np.linalg.norm(pe, axis=1) * np.linalg.norm(pe[10]))
print("Similarité de la position 10 avec les positions 8 à 12 :", similarite[8:13].round(2))
print("… et avec les positions 0 et 40 :", similarite[[0, 40]].round(2))
```

Chaque position reçoit une « signature » unique, faite de sinusoïdes de fréquences différentes. Des positions proches ont des signatures proches. Ce vecteur est **ajouté** à l'embedding du jeton, ce qui donne à l'attention l'information d'ordre qui lui manque.

## L'attention en PyTorch

```python
import torch
from torch import nn

attention = nn.MultiheadAttention(embed_dim=64, num_heads=4, batch_first=True)
x = torch.randn(8, 20, 64)                               # 8 séquences de 20 jetons de dimension 64
masque_causal = nn.Transformer.generate_square_subsequent_mask(20)
sortie, poids = attention(x, x, x, attn_mask=masque_causal)
print(sortie.shape, poids.shape)                         # (8, 20, 64) (8, 20, 20)

# en une ligne, avec les noyaux optimisés (FlashAttention quand c'est possible)
sortie = nn.functional.scaled_dot_product_attention(x, x, x, is_causal=True)
```
