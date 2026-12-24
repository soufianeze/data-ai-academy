---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations : la quantification en int8, l'explosion du coût de la recherche exacte, et le post-filtrage avec surréservation de candidats.

## Démonstration 1 : diviser la mémoire par quatre

```python-run
import numpy as np

rng = np.random.default_rng(3)
n, dimension = 20_000, 128
x = rng.normal(size=(n, dimension)) + rng.normal(size=(40, dimension))[rng.integers(0, 40, n)]
x = (x / np.linalg.norm(x, axis=1, keepdims=True)).astype(np.float32)

echelle = np.abs(x).max()                                            # quantification scalaire : float32 → int8
x8 = np.round(x / echelle * 127).astype(np.int8)
questions = x[rng.choice(n, 100, replace=False)]

rappels, rappels_reordonnes = [], []
for q in questions:
    exact = set(np.argsort(-(x @ q))[:10].tolist())
    approx = np.argsort(-(x8.astype(np.float32) @ q))
    rappels.append(len(exact & set(approx[:10].tolist())) / 10)
    candidats = approx[:40]                                          # réordonner 40 candidats avec les vecteurs exacts
    reordonnes = candidats[np.argsort(-(x[candidats] @ q))[:10]]
    rappels_reordonnes.append(len(exact & set(reordonnes.tolist())) / 10)
print(f"Mémoire : {x.nbytes / 1e6:.1f} Mo en float32, {x8.nbytes / 1e6:.1f} Mo en int8")
print(f"Rappel@10 en int8 : {np.mean(rappels):.3f} ; après réordonnancement de 40 candidats : {np.mean(rappels_reordonnes):.3f}")
```

Coder chaque composante sur un octet divise la mémoire par 4 et ne perd presque aucun voisin. Réordonner une petite liste de candidats avec les vecteurs exacts (conservés sur disque) récupère le reste. La quantification par produit (PQ) va plus loin, jusqu'à 30 fois moins de mémoire, avec plus de pertes.

## Démonstration 2 : quand la recherche exacte ne suffit plus

```python-run
import time
import numpy as np

rng = np.random.default_rng(0)
dimension = 384
q = rng.normal(size=dimension).astype(np.float32)
print("  vecteurs | mémoire  | temps par question")
for n in [10_000, 50_000, 200_000]:
    x = rng.normal(size=(n, dimension)).astype(np.float32)
    debut = time.perf_counter()
    for _ in range(5):
        np.argpartition(-(x @ q), 10)[:10]
    duree = (time.perf_counter() - debut) / 5
    print(f"{n:>10,} | {x.nbytes / 1e6:>5.0f} Mo | {duree * 1000:>6.1f} ms")
print("Extrapolation à 100 millions de vecteurs : environ", round(100_000_000 * dimension * 4 / 1e9), "Go de mémoire")
```

Le temps de la recherche exacte croît **linéairement** avec le nombre de vecteurs (les durées exactes dépendent de la machine). Jusqu'à quelques centaines de milliers de vecteurs, elle reste de l'ordre de la dizaine de millisecondes : inutile de compliquer. Au-delà de quelques millions, ou avec beaucoup de requêtes simultanées, un index approximatif devient nécessaire.

## Démonstration 3 : post-filtrage et surréservation

```python-run
import numpy as np

rng = np.random.default_rng(9)
n = 50_000
x = rng.normal(size=(n, 32))
x /= np.linalg.norm(x, axis=1, keepdims=True)
annee = rng.choice([2022, 2023, 2024, 2025, 2026], n, p=[0.3, 0.3, 0.2, 0.15, 0.05])
questions = x[rng.choice(n, 200, replace=False)] + 0.5 * rng.normal(size=(200, 32))
k = 5

print("candidats demandés | questions avec 5 résultats de 2026 | résultats moyens")
for facteur in [1, 4, 20, 100]:
    complets, nombres = 0, []
    for q in questions:
        top = np.argpartition(-(x @ q), k * facteur)[:k * facteur]
        gardes = [i for i in top if annee[i] == 2026][:k]
        complets += len(gardes) == k
        nombres.append(len(gardes))
    print(f"{k * facteur:>18} | {complets / len(questions):>33.0%} | {np.mean(nombres):.1f}")
```

Avec un filtre qui ne garde que 5 % des documents (l'année 2026), demander seulement 5 candidats ne laisse presque jamais 5 résultats. Il faut **surréserver** : demander environ $k / \text{sélectivité}$ candidats, et davantage pour être sûr. Pour un filtre très sélectif, le préfiltrage (ou un index par valeur de filtre) est plus sûr.

**Défi** : si le filtre ne garde que 1 % des documents, combien de candidats faut-il demander pour obtenir 5 résultats dans 95 % des cas ?
