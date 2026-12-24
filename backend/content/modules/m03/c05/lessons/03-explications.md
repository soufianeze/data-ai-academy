---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque test est illustré sur un cas concret, avec le calcul à la main de sa statistique. Exécutez les blocs, puis modifiez les données.

## Le test t à la main

```python-run
import math

import numpy as np
from scipy import stats

temps = np.array([31.5, 28.0, 35.2, 33.1, 29.8, 36.4, 32.0, 30.5, 34.7, 33.9])   # minutes
mu0 = 30
n = len(temps)
t = (temps.mean() - mu0) / (temps.std(ddof=1) / math.sqrt(n))
p = 2 * stats.t.sf(abs(t), df=n - 1)                       # bilatéral : les deux queues
print(f"À la main : t = {t:.3f}, p = {p:.4f}")
print("SciPy     :", stats.ttest_1samp(temps, mu0))
```

La p-valeur est l'aire sous la loi de Student à $n - 1$ degrés de liberté au-delà de $|t|$, des deux côtés.

## Indépendant ou apparié ?

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(4)
niveau = rng.normal(60, 12, 30)                             # niveau initial très variable d'un élève à l'autre
avant = niveau + rng.normal(0, 3, 30)
apres = niveau + 3 + rng.normal(0, 3, 30)                   # progression de 3 points
print(f"Test indépendant (à tort) : p = {stats.ttest_ind(apres, avant, equal_var=False).pvalue:.4f}")
print(f"Test apparié              : p = {stats.ttest_rel(apres, avant).pvalue:.6f}")
```

Les mêmes élèves sont mesurés deux fois : il faut un test **apparié**, qui travaille sur les différences individuelles. Le test indépendant noie la progression dans la grande variabilité entre élèves et ne la détecte pas.

## Le test du khi-deux d'ajustement : un dé truqué ?

```python-run
import numpy as np
from scipy import stats

observes = np.array([18, 22, 16, 21, 15, 28])               # 120 lancers
attendus = np.full(6, observes.sum() / 6)
chi2 = ((observes - attendus) ** 2 / attendus).sum()
print(f"χ² à la main = {chi2:.2f}")
print(stats.chisquare(observes, attendus))
```

Un écart qui paraît grand (28 six contre 20 attendus) n'est pas significatif sur 120 lancers.

## Un test A/B sur des proportions

```python-run
import math

from scipy import stats

visiteurs_a, achats_a = 12_000, 480                         # 4,00 %
visiteurs_b, achats_b = 12_000, 552                         # 4,60 %
pa, pb = achats_a / visiteurs_a, achats_b / visiteurs_b
p_commun = (achats_a + achats_b) / (visiteurs_a + visiteurs_b)          # proportion sous H0
se = math.sqrt(p_commun * (1 - p_commun) * (1 / visiteurs_a + 1 / visiteurs_b))
z = (pb - pa) / se
p = 2 * stats.norm.sf(abs(z))
print(f"A : {pa:.2%} | B : {pb:.2%} | z = {z:.2f} | p = {p:.4f}")
se_diff = math.sqrt(pa * (1 - pa) / visiteurs_a + pb * (1 - pb) / visiteurs_b)
print(f"Écart {pb - pa:+.2%}, IC 95 % [{pb - pa - 1.96 * se_diff:+.2%} ; {pb - pa + 1.96 * se_diff:+.2%}]")
```

Sous $H_0$, les deux pages ont la même proportion : on l'estime en regroupant les deux groupes. L'intervalle de confiance de l'écart donne en plus l'**ampleur** plausible de l'amélioration.

## Mann-Whitney sur des données asymétriques

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(7)
paniers_a = rng.lognormal(5.3, 0.9, 80)
paniers_b = rng.lognormal(5.5, 0.9, 80)
paniers_a[0] = 25_000                                       # une commande exceptionnelle
print(f"Moyennes : A {paniers_a.mean():.0f}, B {paniers_b.mean():.0f} | médianes : A {np.median(paniers_a):.0f}, B {np.median(paniers_b):.0f}")
print(f"Welch        : p = {stats.ttest_ind(paniers_a, paniers_b, equal_var=False).pvalue:.3f}")
print(f"Mann-Whitney : p = {stats.mannwhitneyu(paniers_a, paniers_b).pvalue:.3f}")
```

Une seule commande exceptionnelle gonfle la moyenne et l'écart-type de A, et masque la différence pour le test de Welch. Le test de Mann-Whitney, fondé sur les rangs, la détecte.

## Calculer la taille d'échantillon nécessaire

```python-run
import math

from scipy import stats

def taille_par_groupe(p1, p2, alpha=0.05, puissance=0.8):
    za, zb = stats.norm.ppf(1 - alpha / 2), stats.norm.ppf(puissance)
    p_moy = (p1 + p2) / 2
    num = (za * math.sqrt(2 * p_moy * (1 - p_moy)) + zb * math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2
    return math.ceil(num / (p2 - p1) ** 2)

for p2 in [0.05, 0.045, 0.042]:
    print(f"Détecter 4,0 % -> {p2:.1%} : {taille_par_groupe(0.04, p2):,} visiteurs par groupe")
```

Détecter un petit effet demande des échantillons énormes. On calcule cette taille **avant** de lancer le test, pour ne pas l'arrêter trop tôt ni conclure à tort qu'il n'y a « pas d'effet ».
