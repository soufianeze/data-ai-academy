---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## La similarité cosinus à la main

```python-run
import numpy as np


def cosinus(u, v):
    return u @ v / (np.linalg.norm(u) * np.linalg.norm(v))


# des vecteurs fictifs de dimension 4 : [boisson, chaud, véhicule, vitesse]
vecteurs = {
    "café":    np.array([0.9, 0.8, 0.0, 0.1]),
    "thé":     np.array([0.8, 0.9, 0.1, 0.0]),
    "voiture": np.array([0.0, 0.1, 0.9, 0.7]),
    "moto":    np.array([0.1, 0.0, 0.8, 0.9]),
}
for a, b in [("café", "thé"), ("café", "voiture"), ("voiture", "moto")]:
    print(f"cos({a}, {b}) = {cosinus(vecteurs[a], vecteurs[b]):.2f}")
double = vecteurs["café"] * 3
print(f"cos(café, 3 × café) = {cosinus(vecteurs['café'], double):.2f} (la norme ne compte pas)")
```

Le cosinus ne dépend que de la **direction** : multiplier un vecteur par 3 ne change pas sa similarité. Dans un vrai modèle, les dimensions ne sont pas interprétables une à une comme ici : seule la géométrie d'ensemble a un sens.

## Des embeddings par comptage

```python-run
import numpy as np

phrases = ["je bois un café chaud", "je bois un thé chaud", "une tasse de café sucré", "une tasse de thé sucré",
           "il conduit sa voiture rapide", "il conduit sa moto rapide", "la voiture roule vite", "la moto roule vite"]
mots = sorted({m for p in phrases for m in p.split()})
idx = {m: i for i, m in enumerate(mots)}
M = np.zeros((len(mots), len(mots)))
for p in phrases:                                            # co-occurrences dans une fenêtre de 2 mots
    m = p.split()
    for i in range(len(m)):
        for j in range(max(0, i - 2), min(len(m), i + 3)):
            if i != j:
                M[idx[m[i]], idx[m[j]]] += 1

total = M.sum()
attendu = M.sum(axis=1, keepdims=True) * M.sum(axis=0, keepdims=True) / total
with np.errstate(divide="ignore"):
    ppmi = np.maximum(0, np.log(M / attendu))                 # information mutuelle positive
ppmi[~np.isfinite(ppmi)] = 0
U, S, _ = np.linalg.svd(ppmi)
E = U[:, :4] * S[:4]                                         # embeddings de dimension 4
E = E / np.linalg.norm(E, axis=1, keepdims=True)
for mot in ["café", "voiture"]:
    sim = E @ E[idx[mot]]
    voisins = [mots[i] for i in np.argsort(-sim) if mots[i] != mot][:3]
    print(f"Voisins de « {mot} » : {voisins}")
```

Sans aucun réseau de neurones, la matrice de co-occurrence, pondérée par l'information mutuelle (PPMI : les co-occurrences plus fréquentes que le hasard) puis réduite par SVD, place « café » près de « thé » et « voiture » près de « moto » : ils partagent leurs contextes. C'est l'hypothèse distributionnelle à l'œuvre. Word2Vec arrive à des résultats comparables en apprenant par prédiction, ce qui passe mieux à l'échelle de milliards de mots.

## Les analogies

```python-run
import numpy as np

rng = np.random.default_rng(0)
genre = rng.normal(size=50)                                  # une direction « masculin → féminin »
royaute = rng.normal(size=50)
base = {"homme": rng.normal(size=50), "acteur": rng.normal(size=50)}
v = {
    "homme": base["homme"], "femme": base["homme"] + genre,
    "roi": base["homme"] + royaute, "reine": base["homme"] + royaute + genre,
    "acteur": base["acteur"], "actrice": base["acteur"] + genre,
}
v = {m: x + rng.normal(0, 0.3, 50) for m, x in v.items()}    # du bruit, comme dans un vrai modèle


def analogie(a, b, c):                                       # a est à b ce que c est à ?
    cible = v[b] - v[a] + v[c]
    candidats = {m: x @ cible / (np.linalg.norm(x) * np.linalg.norm(cible)) for m, x in v.items() if m not in (a, b, c)}
    return max(candidats, key=candidats.get)


print("homme → femme, roi →", analogie("homme", "femme", "roi"))
print("homme → femme, acteur →", analogie("homme", "femme", "acteur"))
```

Si une relation correspond à une **direction** à peu près constante de l'espace, l'arithmétique de vecteurs la retrouve. Dans les vrais modèles, cette propriété n'est qu'approximative et on exclut toujours les mots de la question des candidats (sinon la réponse serait souvent « roi » lui-même).

## Les bibliothèques réelles

```python
from gensim.models import Word2Vec                       # pip install gensim

phrases = [p.split() for p in corpus]                    # une liste de listes de mots
modele = Word2Vec(phrases, vector_size=100, window=5, min_count=2, sg=1, negative=5, epochs=10)
print(modele.wv.most_similar("contrat", topn=5))

from sentence_transformers import SentenceTransformer     # pip install sentence-transformers

encodeur = SentenceTransformer("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
vecteurs = encodeur.encode(["Ma voiture ne démarre plus.", "Mon véhicule est en panne."], normalize_embeddings=True)
print(vecteurs @ vecteurs.T)                             # similarité élevée malgré aucun mot commun
```
