---
title: Explications et exemples concrets
kind: explications
duration: 35
---

Chaque méthode est illustrée sur un cas concret. Exécutez les blocs, puis modifiez les paramètres.

## L'effet de masque du z-score

```python-run
import numpy as np

delais = np.array([2, 3, 2, 4, 3, 2, 3, 5, 3, 2, 4, 3, 60, 75, 90], dtype=float)   # jours de livraison
z = (delais - delais.mean()) / delais.std(ddof=1)
mad = np.median(np.abs(delais - np.median(delais)))
z_rob = (delais - np.median(delais)) / (1.4826 * mad)
print("Moyenne", delais.mean().round(1), "| écart-type", delais.std(ddof=1).round(1))
print("|z| > 3        :", delais[np.abs(z) > 3])
print("|z robuste| > 3:", delais[np.abs(z_rob) > 3])
```

Les trois livraisons de 60 à 90 jours gonflent tellement l'écart-type qu'aucune n'atteint un z-score de 3 : elles se **masquent** mutuellement. Le z-score robuste, fondé sur la médiane, les détecte toutes.

## L'IQR sur des données asymétriques

```python-run
import numpy as np

rng = np.random.default_rng(1)
paniers = rng.lognormal(5, 0.8, 5000)

def hors_iqr(x):
    q1, q3 = np.percentile(x, [25, 75])
    return (x < q1 - 1.5 * (q3 - q1)) | (x > q3 + 1.5 * (q3 - q1))

print(f"IQR sur les montants    : {hors_iqr(paniers).mean():.1%} de valeurs signalées")
print(f"IQR sur le logarithme   : {hors_iqr(np.log(paniers)).mean():.1%} de valeurs signalées")
```

Sur des montants naturellement asymétriques, la règle signale 7 à 8 % de paniers parfaitement normaux. Sur le logarithme, on retrouve une proportion raisonnable.

## Une anomalie invisible variable par variable

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(2)
taille = rng.normal(172, 8, 500)
poids = 0.9 * (taille - 172) + 70 + rng.normal(0, 5, 500)
X = np.column_stack([np.append(taille, 188), np.append(poids, 58)])   # 1,88 m et 58 kg

z_max = np.abs((X - X.mean(axis=0)) / X.std(axis=0)).max(axis=1)
print(f"Plus grand |z| du dernier individu : {z_max[-1]:.2f}")

centre, cov = X.mean(axis=0), np.cov(X, rowvar=False)
ecart = X - centre
d2 = np.einsum("ij,jk,ik->i", ecart, np.linalg.inv(cov), ecart)    # distance de Mahalanobis au carré
seuil = stats.chi2.ppf(0.999, df=2)
print(f"Mahalanobis² du dernier individu : {d2[-1]:.1f} (seuil à 99,9 % : {seuil:.1f})")
print("Individus au-delà du seuil :", np.where(d2 > seuil)[0])
```

Ni sa taille ni son poids ne sont extrêmes, mais la **combinaison** l'est, compte tenu de la corrélation entre les deux : la distance de Mahalanobis le repère.

## Isolation Forest

```python-run
import numpy as np
from sklearn.ensemble import IsolationForest

rng = np.random.default_rng(3)
normales = rng.normal(0, 1, (980, 4))
anomalies = rng.uniform(-6, 6, (20, 4))
X = np.vstack([normales, anomalies])
verite = np.r_[np.zeros(980), np.ones(20)].astype(bool)

foret = IsolationForest(contamination=0.02, random_state=0).fit(X)
signale = foret.predict(X) == -1                           # -1 : anomalie, 1 : normal
print(f"Signalés : {signale.sum()} | dont vraies anomalies : {(signale & verite).sum()} / {verite.sum()}")
print("Scores (plus bas = plus anormal) :", foret.score_samples(X[[0, -1]]).round(3))
```

`predict` renvoie -1 pour une anomalie ; `score_samples` donne un score continu, utile pour classer les alertes de la plus suspecte à la moins suspecte.

## Une anomalie dans son contexte temporel

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(4)
heures = pd.date_range("2025-05-01", periods=24 * 14, freq="h")
connexions = pd.Series(200 + 150 * np.sin(2 * np.pi * (heures.hour - 9) / 24) + rng.normal(0, 15, len(heures)), index=heures)
connexions["2025-05-09 03:00"] = 330                       # une valeur banale en journée, anormale à 3 h

z_global = (connexions - connexions.mean()) / connexions.std()
reference = connexions.groupby(connexions.index.hour).transform("median")
residu = connexions - reference
z_contexte = residu / (1.4826 * np.median(np.abs(residu - np.median(residu))))
print(f"z global à 3 h le 9 mai      : {z_global['2025-05-09 03:00']:.2f}")
print(f"z par rapport à la même heure : {z_contexte['2025-05-09 03:00']:.2f}")
```

330 connexions est une valeur banale à l'échelle de la journée, mais très anormale pour 3 h du matin. Comparer à la médiane de la même heure fait apparaître l'anomalie.
