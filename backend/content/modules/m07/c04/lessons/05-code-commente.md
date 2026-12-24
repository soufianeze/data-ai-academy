---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un GPT miniature complet en NumPy : embeddings, blocs à attention causale multi-têtes, tête de langage, boucle de génération avec température et top-k, puis le décompte des paramètres. Les poids sont aléatoires : le texte produit n'a pas de sens, mais toute la mécanique est celle d'un vrai GPT.

```python-run
import numpy as np

rng = np.random.default_rng(0)
config = {"vocabulaire": 50, "contexte": 16, "d": 32, "tetes": 4, "blocs": 2}


def init(config):
    V, T, d = config["vocabulaire"], config["contexte"], config["d"]
    p = {"jetons": rng.normal(0, 0.02, (V, d)), "positions": rng.normal(0, 0.02, (T, d)), "blocs": []}
    for _ in range(config["blocs"]):
        p["blocs"].append({
            "Wqkv": rng.normal(0, 0.02, (d, 3 * d)), "Wo": rng.normal(0, 0.02, (d, d)),       # attention
            "W1": rng.normal(0, 0.02, (d, 4 * d)), "W2": rng.normal(0, 0.02, (4 * d, d)),     # feed-forward
        })
    return p


def norme(x):                                               # normalisation de couche (sans paramètres ici)
    return (x - x.mean(-1, keepdims=True)) / (x.std(-1, keepdims=True) + 1e-5)


def attention_causale(x, bloc, h):
    n, d = x.shape
    q, k, v = np.split(x @ bloc["Wqkv"], 3, axis=-1)        # 1. requêtes, clés, valeurs
    q, k, v = (m.reshape(n, h, d // h).transpose(1, 0, 2) for m in (q, k, v))   # (têtes, n, d/h)
    scores = q @ k.transpose(0, 2, 1) / np.sqrt(d // h)     # 2. (têtes, n, n)
    scores = np.where(np.triu(np.ones((n, n), dtype=bool), k=1), -np.inf, scores)   # 3. masque causal
    poids = np.exp(scores - scores.max(-1, keepdims=True))
    poids = poids / poids.sum(-1, keepdims=True)
    sortie = (poids @ v).transpose(1, 0, 2).reshape(n, d)   # 4. têtes recollées
    return sortie @ bloc["Wo"]


def gpt(ids, p, config):
    x = p["jetons"][ids] + p["positions"][:len(ids)]        # 5. embeddings de jetons + positions
    for bloc in p["blocs"]:
        x = x + attention_causale(norme(x), bloc, config["tetes"])            # 6. résiduel autour de l'attention
        x = x + np.maximum(0, norme(x) @ bloc["W1"]) @ bloc["W2"]             # 7. et du feed-forward
    return norme(x) @ p["jetons"].T                          # 8. tête de langage (poids partagés avec les embeddings)


def generer(ids, p, config, n, temperature=1.0, top_k=None):
    ids = list(ids)
    for _ in range(n):
        logits = gpt(ids[-config["contexte"]:], p, config)[-1]   # 9. seule la dernière position sert
        if temperature == 0:
            suivant = int(np.argmax(logits))
        else:
            logits = logits / temperature
            if top_k is not None:
                seuil = np.sort(logits)[-top_k]
                logits = np.where(logits < seuil, -np.inf, logits)
            probas = np.exp(logits - logits.max())
            suivant = int(rng.choice(len(probas), p=probas / probas.sum()))
        ids.append(suivant)
    return ids


p = init(config)
ids = [3, 14, 15, 9, 2]
logits = gpt(ids, p, config)
print("Logits :", logits.shape, "(une distribution du jeton suivant par position)")

modifie = ids[:4] + [42]                                     # 10. on change le dernier jeton seulement
print("Positions 0 à 3 inchangées :", np.allclose(gpt(modifie, p, config)[:4], logits[:4]))
print("Génération gloutonne :", generer(ids, p, config, 8, temperature=0))
print("Avec T = 1, top-k = 5 :", generer(ids, p, config, 8, temperature=1.0, top_k=5))


def nb_parametres(V, T, d, L):
    return V * d + T * d + L * (3 * d * d + d * d + 8 * d * d)    # 11. 12 d² par bloc (hors biais et normes)


print(f"\nCe modèle : {nb_parametres(50, 16, 32, 2):,} paramètres")
gpt2 = nb_parametres(50_257, 1_024, 768, 12)
print(f"Configuration de GPT-2 small : {gpt2 / 1e6:.0f} millions de paramètres, {gpt2 * 2 / 1e9:.2f} Go en 16 bits")
```

**Ce qu'il faut remarquer**

- La génération **gloutonne** boucle sur le même jeton (42, répété sept fois) : c'est le défaut classique du choix glouton, en plus marqué ici parce que les poids sont aléatoires. L'échantillonnage avec top-k varie les jetons.
- Le **test de causalité** : changer le dernier jeton ne modifie pas les logits des positions précédentes. C'est la propriété qui permet d'entraîner toutes les positions en parallèle.
- La génération ne garde que les logits de la **dernière** position ; sans cache KV, elle recalcule tout le contexte à chaque jeton, ce qui coûte de plus en plus cher. Le cache garde `k` et `v` des positions passées.
- Le contexte est **tronqué** aux `contexte` derniers jetons : au-delà, le modèle n'a pas d'embedding de position.
- La tête de langage réutilise la matrice des embeddings (*weight tying*), comme GPT-2 : moins de paramètres.
- Le décompte retrouve l'ordre de grandeur de GPT-2 small (124 millions, avec les biais et normalisations omis ici).

Avec PyTorch, le même modèle s'écrit en quelques dizaines de lignes et s'entraîne sur GPU :

```python
import torch
import torch.nn as nn


class Bloc(nn.Module):
    def __init__(self, d, tetes):
        super().__init__()
        self.n1, self.n2 = nn.LayerNorm(d), nn.LayerNorm(d)
        self.attention = nn.MultiheadAttention(d, tetes, batch_first=True)
        self.ff = nn.Sequential(nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d))

    def forward(self, x):
        n = x.size(1)
        masque = torch.triu(torch.ones(n, n, dtype=torch.bool, device=x.device), diagonal=1)
        h = self.n1(x)
        x = x + self.attention(h, h, h, attn_mask=masque, need_weights=False)[0]
        return x + self.ff(self.n2(x))
```
