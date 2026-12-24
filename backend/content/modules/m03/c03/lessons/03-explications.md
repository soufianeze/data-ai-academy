---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque loi est illustrée sur un cas concret, avec un calcul exact et une simulation. Exécutez les blocs, puis modifiez les paramètres.

## Densité et fonction de répartition

```python-run
import matplotlib.pyplot as plt
import numpy as np
from scipy import stats

x = np.linspace(-4, 4, 400)
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 3.5))
for mu, sigma in [(0, 1), (0, 2), (1, 0.5)]:
    loi = stats.norm(mu, sigma)
    ax1.plot(x, loi.pdf(x), label=f"N({mu}, {sigma}²)")
    ax2.plot(x, loi.cdf(x), label=f"N({mu}, {sigma}²)")
ax1.set_title("Densité")
ax2.set_title("Fonction de répartition")
ax1.legend()
plt.tight_layout()
plt.show()
```

Une densité peut dépasser 1 (courbe verte) : ce n'est pas une probabilité, seule l'**aire** sous la courbe en est une. La fonction de répartition, elle, croît toujours de 0 à 1.

## Poisson et exponentielle : deux faces d'un même phénomène

Des clients arrivent en moyenne 12 fois par heure, indépendamment les uns des autres. Le **nombre** d'arrivées par heure suit une loi de Poisson de paramètre 12, et la **durée** entre deux arrivées suit une loi exponentielle de moyenne 5 minutes.

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(1)
intervalles = rng.exponential(scale=5, size=200_000)         # minutes entre deux arrivées
instants = np.cumsum(intervalles)
par_heure = np.bincount((instants // 60).astype(int))[:-1]   # arrivées dans chaque heure complète

print(f"Arrivées par heure : moyenne {par_heure.mean():.2f}, variance {par_heure.var():.2f}")
for k in [8, 12, 16]:
    print(f"P(X = {k}) simulée {np.mean(par_heure == k):.4f} | Poisson {stats.poisson.pmf(k, 12):.4f}")
print(f"P(attendre plus de 10 min) simulée {np.mean(intervalles > 10):.4f} | exponentielle {stats.expon.sf(10, scale=5):.4f}")
```

Pour une loi de Poisson, la moyenne et la variance sont égales. Si, sur des données réelles, la variance est bien plus grande que la moyenne (**surdispersion**), les événements ne sont pas indépendants ou leur taux varie.

## L'absence de mémoire de l'exponentielle

```python-run
from scipy import stats

attente = stats.expon(scale=5)
p_plus_de_3 = attente.sf(3)
p_plus_de_13_sachant_10 = attente.sf(13) / attente.sf(10)
print(f"P(T > 3) = {p_plus_de_3:.4f}")
print(f"P(T > 13 | T > 10) = {p_plus_de_13_sachant_10:.4f}")
```

Avoir déjà attendu 10 minutes ne change rien à la probabilité d'attendre encore 3 minutes. Cette propriété est réaliste pour des arrivées de clients, pas pour la durée de vie d'une pièce qui s'use.

## Approximations : binomiale, Poisson et normale

```python-run
from scipy import stats

n, p = 1000, 0.004                                           # événement rare, beaucoup d'essais
print(f"Binomiale : P(X <= 2) = {stats.binom.cdf(2, n, p):.5f}")
print(f"Poisson(np) : P(X <= 2) = {stats.poisson.cdf(2, n * p):.5f}")

n, p = 1000, 0.3                                             # beaucoup d'essais, p modéré
mu, sigma = n * p, (n * p * (1 - p)) ** 0.5
print(f"Binomiale : P(X <= 320) = {stats.binom.cdf(320, n, p):.5f}")
print(f"Normale (avec correction de continuité) : {stats.norm.cdf(320.5, mu, sigma):.5f}")
```

Une binomiale avec $n$ grand et $p$ petit ressemble à une Poisson de paramètre $np$ ; avec $np$ et $n(1-p)$ assez grands (plus de 10, en pratique), elle ressemble à une normale.

## La log-normale des montants

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(4)
paniers = rng.lognormal(mean=5.5, sigma=0.6, size=10_000)
log_paniers = np.log(paniers)
print(f"Paniers : moyenne {paniers.mean():.1f}, médiane {np.median(paniers):.1f}, asymétrie {stats.skew(paniers):.2f}")
print(f"log(paniers) : moyenne {log_paniers.mean():.2f}, écart-type {log_paniers.std():.2f}, asymétrie {stats.skew(log_paniers):.2f}")
print(f"Médiane théorique e^μ = {np.exp(5.5):.1f}, moyenne théorique e^(μ + σ²/2) = {np.exp(5.5 + 0.6 ** 2 / 2):.1f}")
```

Prendre le **logarithme** d'une variable log-normale la rend normale. Cette transformation est très utilisée avant d'entraîner un modèle sur des montants ou des durées.

## Un intervalle de confiance qui « marche » 95 fois sur 100

```python-run
import numpy as np

rng = np.random.default_rng(8)
mu_vrai, n, repetitions = 240, 50, 1000
contient = 0
for _ in range(repetitions):
    echantillon = rng.lognormal(np.log(200), 0.6, n)        # vraie moyenne = 200 × e^0.18 ≈ 239.4
    m, se = echantillon.mean(), echantillon.std(ddof=1) / np.sqrt(n)
    contient += (m - 1.96 * se) <= 200 * np.exp(0.18) <= (m + 1.96 * se)
print(f"{contient / repetitions:.1%} des intervalles contiennent la vraie moyenne")
```

Sur une loi asymétrique avec $n = 50$, la couverture réelle est un peu inférieure à 95 % : l'approximation normale n'est qu'une approximation. Le **bootstrap**, présenté dans le code commenté, offre une alternative sans hypothèse de loi.
