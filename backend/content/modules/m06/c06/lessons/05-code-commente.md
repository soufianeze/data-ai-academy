---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un bloc Transformer complet (attention multi-têtes, réseau position par position, connexions résiduelles, normalisation), d'abord en NumPy pour voir chaque forme, puis en PyTorch, et enfin l'utilisation d'un modèle pré-entraîné avec Hugging Face.

## Le bloc en NumPy (exécutable)

```python-run
import numpy as np

rng = np.random.default_rng(0)
lot, n, d, tetes = 2, 6, 16, 4                              # 2 séquences de 6 jetons, dimension 16, 4 têtes
d_tete = d // tetes


def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)


def normalisation(x, eps=1e-5):                             # LayerNorm, sans paramètres pour simplifier
    return (x - x.mean(axis=-1, keepdims=True)) / np.sqrt(x.var(axis=-1, keepdims=True) + eps)


W_q, W_k, W_v, W_o = (rng.normal(0, d ** -0.5, (d, d)) for _ in range(4))
W_1, W_2 = rng.normal(0, d ** -0.5, (d, 4 * d)), rng.normal(0, (4 * d) ** -0.5, (4 * d, d))


def attention_multi_tetes(x, causal):
    def decouper(m):                                        # (lot, n, d) → (lot, têtes, n, d_tete)
        return m.reshape(lot, n, tetes, d_tete).transpose(0, 2, 1, 3)
    Q, K, V = decouper(x @ W_q), decouper(x @ W_k), decouper(x @ W_v)
    scores = Q @ K.transpose(0, 1, 3, 2) / np.sqrt(d_tete)  # (lot, têtes, n, n)
    if causal:
        scores = np.where(np.triu(np.ones((n, n), dtype=bool), 1), -np.inf, scores)
    poids = softmax(scores)
    sortie = (poids @ V).transpose(0, 2, 1, 3).reshape(lot, n, d)   # concaténation des têtes
    return sortie @ W_o, poids


def bloc(x, causal=False):
    a, poids = attention_multi_tetes(normalisation(x), causal)   # normalisation avant (« pré-norme »)
    x = x + a                                                    # connexion résiduelle 1
    f = np.maximum(0, normalisation(x) @ W_1) @ W_2              # réseau position par position
    return x + f, poids                                          # connexion résiduelle 2


x = rng.normal(size=(lot, n, d))
y, poids = bloc(x, causal=True)
print("Entrée :", x.shape, "| sortie :", y.shape, "| poids d'attention :", poids.shape)
print("Somme des poids de chaque ligne :", np.allclose(poids.sum(axis=-1), 1))
print("Tête 0, séquence 0 (masque causal) :\n", poids[0, 0].round(2))
print("Paramètres :", sum(w.size for w in (W_q, W_k, W_v, W_o, W_1, W_2)), "= 12 × d² =", 12 * d * d)
```

## La version PyTorch

```python
import math

import torch
from torch import nn


class BlocTransformer(nn.Module):
    def __init__(self, d, tetes, dropout=0.1):
        super().__init__()
        self.norm1, self.norm2 = nn.LayerNorm(d), nn.LayerNorm(d)
        self.attention = nn.MultiheadAttention(d, tetes, dropout=dropout, batch_first=True)
        self.ffn = nn.Sequential(nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d), nn.Dropout(dropout))

    def forward(self, x, masque=None):
        h = self.norm1(x)
        x = x + self.attention(h, h, h, attn_mask=masque, need_weights=False)[0]   # résiduel 1
        return x + self.ffn(self.norm2(x))                                            # résiduel 2


class ClassifieurTexte(nn.Module):
    def __init__(self, taille_vocab, n_classes, d=128, tetes=4, n_blocs=2, longueur_max=256):
        super().__init__()
        self.embedding = nn.Embedding(taille_vocab, d)
        self.position = nn.Embedding(longueur_max, d)                  # positions apprises
        self.blocs = nn.ModuleList(BlocTransformer(d, tetes) for _ in range(n_blocs))
        self.tete = nn.Linear(d, n_classes)

    def forward(self, ids):                                            # ids : (lot, longueur)
        positions = torch.arange(ids.shape[1], device=ids.device)
        x = self.embedding(ids) * math.sqrt(self.embedding.embedding_dim) + self.position(positions)
        for b in self.blocs:
            x = b(x)
        return self.tete(x.mean(dim=1))                               # moyenne des jetons puis classe
```

## Un modèle pré-entraîné avec Hugging Face

En pratique, on n'entraîne presque jamais un Transformer de zéro : on part d'un modèle pré-entraîné (module 7).

```python
from transformers import AutoModel, AutoTokenizer, pipeline

classifieur = pipeline("text-classification", model="cmarkea/distilcamembert-base-sentiment")
print(classifieur("Le technicien est venu rapidement, problème résolu."))

tokeniseur = AutoTokenizer.from_pretrained("camembert-base")
modele = AutoModel.from_pretrained("camembert-base", output_attentions=True)
entrees = tokeniseur("La banque du fleuve est inondée.", return_tensors="pt")
sorties = modele(**entrees)
print(sorties.last_hidden_state.shape)        # (1, nombre de jetons, 768) : un vecteur contextuel par jeton
print(len(sorties.attentions), sorties.attentions[0].shape)   # 12 couches, (1, 12 têtes, n, n)
```

**Ce qu'il faut remarquer**

- Les têtes sont obtenues par un simple `reshape` : une seule grande projection de dimension `d` est découpée en `têtes` morceaux de `d_tete`.
- La normalisation est placée **avant** l'attention et le réseau (pré-norme) dans les modèles récents : l'entraînement profond est plus stable.
- Le bloc a exactement $12 d^2$ poids (4 $d^2$ pour l'attention, 8 $d^2$ pour le réseau), sans compter les biais et les normalisations.
- La sortie a la **même forme** que l'entrée : on peut empiler autant de blocs que l'on veut.
