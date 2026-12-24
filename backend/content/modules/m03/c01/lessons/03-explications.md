---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée sur un cas concret. Exécutez les blocs, puis modifiez les données pour observer l'effet sur les indicateurs.

## Calculer à la main, puis vérifier

```python-run
import math
import statistics

temps_livraison = [32, 45, 28, 51, 39, 45, 60, 37]           # minutes
n = len(temps_livraison)
moyenne = sum(temps_livraison) / n
tries = sorted(temps_livraison)
mediane = (tries[n // 2 - 1] + tries[n // 2]) / 2 if n % 2 == 0 else tries[n // 2]
variance = sum((x - moyenne) ** 2 for x in temps_livraison) / (n - 1)
ecart_type = math.sqrt(variance)

print(f"À la main   : moyenne {moyenne:.2f}, médiane {mediane}, variance {variance:.2f}, écart-type {ecart_type:.2f}")
print(f"statistics  : moyenne {statistics.mean(temps_livraison):.2f}, médiane {statistics.median(temps_livraison)}, "
      f"variance {statistics.variance(temps_livraison):.2f}, écart-type {statistics.stdev(temps_livraison):.2f}")
print("Mode :", statistics.mode(temps_livraison))
```

Le module `statistics` de la bibliothèque standard utilise la variance d'échantillon ($n - 1$), comme pandas.

## La moyenne pondérée : le prix moyen payé

```python-run
import numpy as np

achats = {"janvier": (120, 45.0), "février": (300, 41.5), "mars": (80, 48.0)}   # (quantité, prix unitaire)
quantites = np.array([q for q, _ in achats.values()])
prix = np.array([p for _, p in achats.values()])
print(f"Moyenne simple des prix : {prix.mean():.2f} MAD")
print(f"Prix moyen payé (pondéré par les quantités) : {np.average(prix, weights=quantites):.2f} MAD")
```

La moyenne simple ignore que la plupart des unités ont été achetées en février, au prix le plus bas. Le prix moyen réellement payé est la moyenne **pondérée**.

## Comparer des dispersions : le coefficient de variation

```python-run
import pandas as pd

mesures = pd.DataFrame({
    "poids_g": [498, 502, 501, 497, 503, 499, 500, 502],          # paquets de 500 g
    "vitesse_kmh": [88, 112, 95, 130, 101, 76, 118, 92],           # véhicules sur une route
})
resume = pd.DataFrame({"moyenne": mesures.mean(), "ecart_type": mesures.std()})
resume["cv_pct"] = 100 * resume["ecart_type"] / resume["moyenne"]
print(resume.round(2))
```

Comparer directement un écart-type de 2 g à un écart-type de 18 km/h n'a pas de sens ; le coefficient de variation montre que la ligne d'emballage est très régulière (0,4 %) et la vitesse très variable (17 %).

## Les méthodes de calcul des quantiles

```python-run
import numpy as np

valeurs = np.array([1, 2, 3, 4, 5, 6, 7, 8, 9, 100])
for methode in ["linear", "lower", "higher", "nearest", "midpoint"]:
    print(f"{methode:<9} Q1 = {np.quantile(valeurs, 0.25, method=methode):>5}  Q3 = {np.quantile(valeurs, 0.75, method=methode):>5}")
```

Sur de petits échantillons, les logiciels ne donnent pas tous le même quartile : il existe plusieurs conventions d'interpolation. pandas et NumPy utilisent par défaut `linear`. Sur de grands jeux de données, les écarts deviennent négligeables.

## Les fréquences d'une variable qualitative

```python-run
import pandas as pd

satisfaction = pd.Series(["satisfait", "très satisfait", "neutre", "satisfait", "insatisfait",
                          "satisfait", "très satisfait", "neutre", "satisfait", "satisfait"])
ordre = ["insatisfait", "neutre", "satisfait", "très satisfait"]
satisfaction = pd.Categorical(satisfaction, categories=ordre, ordered=True)
effectifs = pd.Series(satisfaction).value_counts().reindex(ordre)
print(pd.DataFrame({"effectif": effectifs, "frequence_pct": 100 * effectifs / effectifs.sum(),
                    "cumul_pct": 100 * effectifs.cumsum() / effectifs.sum()}))
codes = pd.Series(satisfaction).cat.codes
print("Modalité médiane :", ordre[int(codes.median())])
```

Pour une variable **ordinale**, l'ordre des modalités permet de calculer des fréquences cumulées et une médiane ; la moyenne, elle, n'a pas de sens.

## Repérer les valeurs extrêmes : Tukey contre score z

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(5)
durees = pd.Series(np.concatenate([rng.normal(30, 5, 200), [62, 75, 2]]).round(1), name="duree_min")

q1, q3 = durees.quantile([0.25, 0.75])
iqr = q3 - q1
tukey = durees[(durees < q1 - 1.5 * iqr) | (durees > q3 + 1.5 * iqr)]
z = (durees - durees.mean()) / durees.std()
score_z = durees[z.abs() > 3]
print(f"Bornes de Tukey : [{q1 - 1.5 * iqr:.1f} ; {q3 + 1.5 * iqr:.1f}]")
print("Tukey  :", sorted(tukey.tolist()))
print("|z| > 3 :", sorted(score_z.tolist()))
```

Les deux règles ne donnent pas exactement le même résultat. La règle de Tukey, fondée sur les quartiles, est moins influencée par les extrêmes eux-mêmes.

## Visualiser une distribution

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(2)
revenus = rng.lognormal(9.2, 0.5, 3000)

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 3.5))
ax1.hist(revenus, bins=50, color="#4c72b0")
ax1.axvline(np.mean(revenus), color="crimson", label=f"moyenne {np.mean(revenus):,.0f}")
ax1.axvline(np.median(revenus), color="black", linestyle="--", label=f"médiane {np.median(revenus):,.0f}")
ax1.set_title("Histogramme des revenus mensuels")
ax1.legend()
ax2.boxplot(revenus)
ax2.set_title("Boîte à moustaches")
plt.tight_layout()
plt.show()
```

L'histogramme montre la forme générale ; la boîte à moustaches résume les quartiles (la boîte), l'étendue hors extrêmes (les moustaches) et les points atypiques selon la règle de Tukey.
