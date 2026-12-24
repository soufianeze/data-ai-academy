---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : ajuster une loi de Poisson et vérifier l'ajustement

Un service informatique compte chaque jour le nombre d'incidents critiques. Suivent-ils une loi de Poisson ?

```python-run
import numpy as np
import pandas as pd
from scipy import stats

rng = np.random.default_rng(21)
incidents = rng.poisson(2.3, size=365)                       # une année d'observations

lam = incidents.mean()                                       # estimateur de λ : la moyenne
print(f"λ estimé = {lam:.2f} ; variance observée = {incidents.var(ddof=1):.2f}")

k = np.arange(0, 8)
observes = np.array([np.sum(incidents == v) for v in k[:-1]] + [np.sum(incidents >= k[-1])])
probas = np.append(stats.poisson.pmf(k[:-1], lam), stats.poisson.sf(k[-1] - 1, lam))  # dernière classe : 7 et plus
attendus = len(incidents) * probas
tableau = pd.DataFrame({"incidents": [str(v) for v in k[:-1]] + [f"{k[-1]}+"],
                        "observés": observes, "attendus": attendus.round(1)})
print(tableau.to_string(index=False))
print(f"Jours à 5 incidents ou plus : observés {np.sum(incidents >= 5)}, attendus {len(incidents) * stats.poisson.sf(4, lam):.1f}")
```

**Ce qu'il faut remarquer**

- Pour une loi de Poisson, la meilleure estimation de $\lambda$ est la moyenne observée (estimateur du maximum de vraisemblance).
- Comparer variance et moyenne est un premier test rapide : elles doivent être proches.
- La dernière classe regroupe toutes les valeurs à partir de 7 (`sf(6)` = $P(X \ge 7)$), pour que les probabilités somment à 1. Le test du khi-deux du chapitre 5 formalisera la comparaison entre observés et attendus.

## Programme 2 : un intervalle de confiance par bootstrap

Le **bootstrap** estime l'incertitude d'un indicateur en le recalculant sur de nombreux rééchantillonnages **avec remise** de l'échantillon observé. Il fonctionne pour n'importe quel indicateur, y compris la médiane.

```python-run
import numpy as np

rng = np.random.default_rng(3)
durees = rng.lognormal(np.log(8), 0.8, size=120)             # durées de session en minutes


def bootstrap(donnees, statistique, n_boot=5000, niveau=0.95):
    n = len(donnees)
    indices = rng.integers(0, n, size=(n_boot, n))           # n_boot rééchantillons de taille n, avec remise
    valeurs = np.array([statistique(donnees[i]) for i in indices])
    alpha = (1 - niveau) / 2
    return np.quantile(valeurs, [alpha, 1 - alpha]), valeurs.std()   # intervalle percentile et erreur standard


for nom, f in [("moyenne", np.mean), ("médiane", np.median), ("90e centile", lambda x: np.quantile(x, 0.9))]:
    (bas, haut), se = bootstrap(durees, f)
    print(f"{nom:<12} {f(durees):6.2f}  IC 95 % [{bas:6.2f} ; {haut:6.2f}]  erreur standard {se:.2f}")

m, s = durees.mean(), durees.std(ddof=1)
print(f"Formule normale pour la moyenne : [{m - 1.96 * s / np.sqrt(120):.2f} ; {m + 1.96 * s / np.sqrt(120):.2f}]")
```

**Ce qu'il faut remarquer**

- Chaque ligne de `indices` est un rééchantillon : certaines observations y apparaissent plusieurs fois, d'autres pas du tout.
- L'intervalle **percentile** prend les quantiles 2,5 % et 97,5 % des valeurs recalculées.
- Pour la moyenne, le bootstrap et la formule normale donnent des intervalles proches ; pour la médiane ou un centile, aucune formule simple n'existe, et le bootstrap devient l'outil naturel.
