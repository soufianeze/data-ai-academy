---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un index **IVF** complet, en NumPy : apprentissage des listes par k-means, ajout des vecteurs, recherche dans les $n_{probe}$ listes les plus proches. On le compare à la recherche exacte, en rappel et en nombre de vecteurs comparés : c'est exactement ce que fait `faiss.IndexIVFFlat`.

```python-run
import numpy as np

rng = np.random.default_rng(42)
dimension, n = 64, 40_000
centres_themes = rng.normal(size=(60, dimension))
vecteurs = centres_themes[rng.integers(0, 60, n)] + rng.normal(scale=1.0, size=(n, dimension))
vecteurs = (vecteurs / np.linalg.norm(vecteurs, axis=1, keepdims=True)).astype(np.float32)


class IndexIVF:
    def __init__(self, n_listes, iterations=8, graine=0):
        self.n_listes, self.iterations, self.rng = n_listes, iterations, np.random.default_rng(graine)

    def entrainer(self, x):                                                  # 1. k-means sphérique
        self.centres = x[self.rng.choice(len(x), self.n_listes, replace=False)].copy()
        for _ in range(self.iterations):
            affectation = np.argmax(x @ self.centres.T, axis=1)              # chaque vecteur va au centre le plus proche
            for c in range(self.n_listes):
                membres = x[affectation == c]
                if len(membres):
                    moyenne = membres.mean(axis=0)
                    self.centres[c] = moyenne / np.linalg.norm(moyenne)

    def ajouter(self, x):                                                    # 2. les listes inversées
        self.vecteurs = x
        affectation = np.argmax(x @ self.centres.T, axis=1)
        self.listes = [np.where(affectation == c)[0] for c in range(self.n_listes)]

    def rechercher(self, q, k, n_probe):                                     # 3. ne parcourir que n_probe listes
        listes = np.argsort(-(self.centres @ q))[:n_probe]
        candidats = np.concatenate([self.listes[c] for c in listes])
        scores = self.vecteurs[candidats] @ q
        meilleurs = np.argsort(-scores)[:k]
        return candidats[meilleurs], len(candidats)


index = IndexIVF(n_listes=200)
index.entrainer(vecteurs[rng.choice(n, 10_000, replace=False)])              # entraîner sur un échantillon suffit
index.ajouter(vecteurs)
print(f"Index construit ; taille des listes : de {min(map(len, index.listes))} à {max(map(len, index.listes))}")

questions = vecteurs[rng.choice(n, 200, replace=False)] + rng.normal(scale=0.05, size=(200, dimension)).astype(np.float32)
questions /= np.linalg.norm(questions, axis=1, keepdims=True)
k = 10
verite = [set(np.argsort(-(vecteurs @ q))[:k]) for q in questions]           # 4. la recherche exacte, pour référence

for n_probe in [1, 4, 16, 64]:
    rappels, compares = [], []
    for q, v in zip(questions, verite):
        trouves, nb = index.rechercher(q, k, n_probe)
        rappels.append(len(v & set(trouves.tolist())) / k)                   # 5. rappel@10 par rapport à l'exact
        compares.append(nb)
    print(f"n_probe = {n_probe:>2} : rappel@10 = {np.mean(rappels):.3f}, vecteurs comparés : {np.mean(compares):>7,.0f} "
          f"({np.mean(compares) / n:.1%} de l'index)")
```

**Ce qu'il faut remarquer**

- L'**entraînement** (k-means) se fait sur un échantillon : 10 000 vecteurs suffisent pour placer 200 centres. FAISS demande de même d'appeler `train` avant `add`.
- Chaque vecteur est rangé dans la **liste** de son centre le plus proche : c'est le « fichier inversé », comme l'index d'un livre renvoie aux pages.
- À la recherche, on compare d'abord la question aux 200 **centres**, puis seulement aux vecteurs des $n_{probe}$ listes retenues.
- Avec une seule liste, on compare moins de 1 % des vecteurs, mais on rate une partie des vrais voisins, ceux qui sont rangés dans une liste voisine. En augmentant $n_{probe}$, le rappel monte vers 1 et le travail augmente proportionnellement : ici, 4 listes (2 % de l'index comparé) retrouvent déjà 98,7 % des vrais voisins, et 16 listes les retrouvent tous.
- Le **rappel** d'un index approximatif se mesure toujours contre la recherche exacte, sur un échantillon de questions : c'est le réglage à faire avant toute mise en production.
