---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Qu'est-ce qu'une loi de probabilité ?

Une **loi de probabilité** décrit comment se répartissent les valeurs d'une variable aléatoire. Reconnaître la loi d'un phénomène permet de calculer des probabilités, de simuler des scénarios et de construire des modèles. Les mêmes quelques lois reviennent sans cesse en data science.

- Une loi **discrète** donne une probabilité à chaque valeur : c'est la fonction de masse $P(X = k)$.
- Une loi **continue** est décrite par une **densité** $f(x)$ : la probabilité d'un intervalle est l'aire sous la courbe, $P(a \le X \le b) = \int_a^b f(x)\,dx$. La probabilité d'une valeur exacte est nulle.
- Dans les deux cas, la **fonction de répartition** $F(x) = P(X \le x)$ va de 0 à 1.

## 2. Les lois discrètes

| Loi | Modélise | Paramètres | Espérance | Variance |
|---|---|---|---|---|
| **Bernoulli** | un succès ou un échec | $p$ | $p$ | $p(1-p)$ |
| **Binomiale** $B(n, p)$ | le nombre de succès en $n$ essais indépendants | $n, p$ | $np$ | $np(1-p)$ |
| **Poisson** $\mathcal{P}(\lambda)$ | un nombre d'événements dans un intervalle (appels par heure, pannes par mois) | $\lambda$ | $\lambda$ | $\lambda$ |
| **Géométrique** | le nombre d'essais jusqu'au premier succès | $p$ | $1/p$ | $(1-p)/p^2$ |

$$P(X = k) = \binom{n}{k} p^k (1-p)^{n-k} \quad \text{(binomiale)} \qquad P(X = k) = e^{-\lambda} \frac{\lambda^k}{k!} \quad \text{(Poisson)}$$

```python-run
from scipy import stats

clics = stats.binom(n=200, p=0.03)                   # 200 visiteurs, 3 % de clics
print(f"P(exactement 6 clics) = {clics.pmf(6):.4f}")
print(f"P(au plus 3 clics) = {clics.cdf(3):.4f}")
print(f"P(plus de 10 clics) = {clics.sf(10):.4f}")    # sf = 1 - cdf
print(f"Espérance {clics.mean():.1f}, écart-type {clics.std():.2f}")

appels = stats.poisson(mu=4)                         # 4 appels par heure en moyenne
print(f"P(aucun appel en une heure) = {appels.pmf(0):.4f}")
print(f"P(au moins 8 appels) = {appels.sf(7):.4f}")
```

`scipy.stats` utilise les mêmes méthodes pour toutes les lois : `pmf` (masse, lois discrètes), `pdf` (densité, lois continues), `cdf` (répartition), `sf` (survie, $1 - F$), `ppf` (quantile, inverse de `cdf`) et `rvs` (tirages).

## 3. Les lois continues

| Loi | Modélise | Paramètres |
|---|---|---|
| **Uniforme** $U(a, b)$ | une valeur « au hasard » dans un intervalle | $a, b$ |
| **Normale** $\mathcal{N}(\mu, \sigma^2)$ | des mesures soumises à de nombreuses petites causes (tailles, erreurs de mesure, moyennes) | $\mu, \sigma$ |
| **Exponentielle** | une durée d'attente entre deux événements de Poisson | $\lambda$ (moyenne $1/\lambda$) |
| **Log-normale** | une grandeur positive asymétrique (revenus, prix, durées de session) | $\mu, \sigma$ du logarithme |

## 4. La loi normale

La loi normale, ou gaussienne, a une densité en cloche symétrique autour de $\mu$ :

$$f(x) = \frac{1}{\sigma\sqrt{2\pi}} \, e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

- **Centrer-réduire** : si $X \sim \mathcal{N}(\mu, \sigma^2)$, alors $Z = \frac{X - \mu}{\sigma} \sim \mathcal{N}(0, 1)$, la loi normale standard.
- **Règle 68-95-99,7** : environ 68 % des valeurs sont à moins d'un écart-type de la moyenne, 95 % à moins de deux (plus précisément 1,96), 99,7 % à moins de trois.

```python-run
from scipy import stats

taille = stats.norm(loc=175, scale=7)              # tailles en cm
print(f"P(taille < 160) = {taille.cdf(160):.4f}")
print(f"P(170 < taille < 185) = {taille.cdf(185) - taille.cdf(170):.4f}")
print(f"Taille dépassée par 5 % des personnes : {taille.ppf(0.95):.1f} cm")
for k in [1, 2, 3]:
    print(f"P(|Z| < {k}) = {stats.norm.cdf(k) - stats.norm.cdf(-k):.4f}")
print(f"Quantile 97,5 % de N(0, 1) : {stats.norm.ppf(0.975):.3f}")
```

## 5. Le théorème central limite

Soit $X_1, \dots, X_n$ des variables indépendantes de même loi, d'espérance $\mu$ et d'écart-type $\sigma$. Quand $n$ est grand, leur moyenne $\bar{X}_n$ suit approximativement une loi normale :

$$\bar{X}_n \approx \mathcal{N}\left(\mu, \frac{\sigma^2}{n}\right)$$

**quelle que soit la loi de départ**. C'est pourquoi la loi normale est partout : les moyennes, les sommes et les erreurs agrégées sont approximativement normales. L'écart-type de la moyenne, $\sigma / \sqrt{n}$, s'appelle l'**erreur standard**.

```python-run
import numpy as np

rng = np.random.default_rng(0)
sigma = 10                                          # loi exponentielle de moyenne 10 : très asymétrique
for n in [1, 5, 30, 200]:
    moyennes = rng.exponential(10, size=(20_000, n)).mean(axis=1)
    asym = ((moyennes - moyennes.mean()) ** 3).mean() / moyennes.std() ** 3
    print(f"n = {n:>3} : écart-type des moyennes {moyennes.std():.3f} (théorie {sigma / np.sqrt(n):.3f}), asymétrie {asym:.2f}")
```

L'asymétrie des moyennes tend vers 0 (la loi devient symétrique, normale) et leur écart-type suit $\sigma / \sqrt{n}$.

## 6. Échantillonnage et intervalle de confiance

On ne connaît presque jamais la vraie moyenne $\mu$ d'une population : on l'**estime** par la moyenne $\bar{x}$ d'un échantillon. Grâce au théorème central limite, un **intervalle de confiance à 95 %** de $\mu$ est :

$$\left[\bar{x} - 1{,}96 \frac{s}{\sqrt{n}} \;;\; \bar{x} + 1{,}96 \frac{s}{\sqrt{n}}\right]$$

Interprétation : si l'on répétait l'échantillonnage un grand nombre de fois, 95 % des intervalles ainsi construits contiendraient la vraie valeur. Pour une **proportion** $\hat{p}$, l'erreur standard vaut $\sqrt{\hat{p}(1-\hat{p})/n}$.

Pour de petits échantillons, on remplace 1,96 par le quantile de la **loi de Student** à $n - 1$ degrés de liberté (`stats.t.ppf(0.975, n - 1)`), un peu plus grand ; ce sera utile au chapitre sur les tests.

## À retenir

- Binomiale : nombre de succès en $n$ essais ; Poisson : nombre d'événements dans un intervalle ; exponentielle : durée entre deux événements.
- `pmf`/`pdf`, `cdf`, `sf`, `ppf`, `rvs` : la même interface pour toutes les lois de `scipy.stats`.
- Loi normale : 68 %, 95 %, 99,7 % à 1, 2, 3 écarts-types ; quantile 97,5 % ≈ 1,96.
- Théorème central limite : la moyenne de $n$ observations est approximativement normale, d'écart-type $\sigma/\sqrt{n}$.
- Intervalle de confiance à 95 % : estimation ± 1,96 × erreur standard.
