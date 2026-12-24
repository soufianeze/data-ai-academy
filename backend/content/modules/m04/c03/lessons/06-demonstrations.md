---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Quatre démonstrations visuelles. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : supprimer les « outliers » peut fausser l'analyse

```python-run
import numpy as np

rng = np.random.default_rng(0)
ca_clients = rng.lognormal(7, 1.2, 2000)                    # chiffre d'affaires annuel par client
q1, q3 = np.percentile(ca_clients, [25, 75])
garde = ca_clients <= q3 + 1.5 * (q3 - q1)
print(f"Clients retirés par la règle de l'IQR : {(~garde).sum()} ({(~garde).mean():.0%})")
print(f"Part du chiffre d'affaires qu'ils représentent : {ca_clients[~garde].sum() / ca_clients.sum():.0%}")
print(f"CA moyen : {ca_clients.mean():.0f} avant, {ca_clients[garde].mean():.0f} après suppression")
```

Une suppression automatique ferait disparaître une poignée de clients… qui pèsent une très large part du chiffre d'affaires. Ce sont des valeurs extrêmes **légitimes** et précieuses.

**Défi** : appliquez la règle de l'IQR au logarithme du chiffre d'affaires. Combien de clients sont encore signalés ?

## Démonstration 2 : la frontière d'Isolation Forest

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.ensemble import IsolationForest

rng = np.random.default_rng(1)
X = np.vstack([rng.normal([2, 2], 0.6, (200, 2)), rng.normal([-2, -1], 0.8, (200, 2)), rng.uniform(-5, 5, (12, 2))])
foret = IsolationForest(contamination=0.03, random_state=0).fit(X)
xx, yy = np.meshgrid(np.linspace(-6, 6, 200), np.linspace(-6, 6, 200))
score = foret.decision_function(np.c_[xx.ravel(), yy.ravel()]).reshape(xx.shape)
plt.contourf(xx, yy, score, levels=20, cmap="RdBu")
plt.contour(xx, yy, score, levels=[0], colors="black")
signale = foret.predict(X) == -1
plt.scatter(X[~signale, 0], X[~signale, 1], s=8, color="white", edgecolor="k", linewidth=0.3)
plt.scatter(X[signale, 0], X[signale, 1], s=30, color="crimson")
plt.title("Score d'Isolation Forest (rouge = anormal)")
plt.show()
```

La ligne noire sépare la zone jugée normale (autour des deux groupes) de la zone anormale. Les points rouges sont signalés.

**Défi** : faites varier `contamination` (0,01 puis 0,1) et observez la frontière.

## Démonstration 3 : choisir un seuil selon les coûts

```python-run
import numpy as np

rng = np.random.default_rng(2)
score_normal = rng.normal(0, 1, 9900)
score_fraude = rng.normal(2.5, 1, 100)
scores = np.r_[score_normal, score_fraude]
fraude = np.r_[np.zeros(9900), np.ones(100)].astype(bool)

cout_controle, cout_fraude = 15, 2000                        # MAD : vérifier une alerte / laisser passer une fraude
for seuil in [1.5, 2.0, 2.5, 3.0, 3.5]:
    alerte = scores > seuil
    cout = alerte.sum() * cout_controle + (fraude & ~alerte).sum() * cout_fraude
    print(f"seuil {seuil} : {alerte.sum():>4} alertes, rappel {(alerte & fraude).sum() / fraude.sum():.0%}, "
          f"précision {(alerte & fraude).sum() / max(alerte.sum(), 1):.0%}, coût total {cout:,} MAD")
```

Un seuil bas génère beaucoup d'alertes à vérifier, un seuil haut laisse passer des fraudes. Le bon seuil minimise le **coût total**, pas le nombre d'alertes.

**Défi** : refaites le calcul avec un coût de contrôle de 100 MAD. Le seuil optimal change-t-il ?

## Démonstration 4 : une moyenne mobile robuste

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

rng = np.random.default_rng(3)
jours = pd.date_range("2025-01-01", periods=200)
ventes = pd.Series(100 + 0.3 * np.arange(200) + rng.normal(0, 6, 200), index=jours)
ventes.iloc[[40, 41, 120, 170]] = [180, 15, 175, 20]
mediane = ventes.rolling(15, center=True, min_periods=5).median()
residu = ventes - mediane
mad = residu.abs().rolling(15, center=True, min_periods=5).median()
anomalie = (residu.abs() / (1.4826 * mad)) > 4
plt.plot(ventes, linewidth=0.8)
plt.plot(mediane, color="black", linewidth=1, label="médiane mobile")
plt.scatter(ventes.index[anomalie], ventes[anomalie], color="crimson", zorder=3, label="anomalie")
plt.legend()
plt.show()
print(ventes[anomalie].round(0))
```

La médiane mobile suit la tendance sans être perturbée par les pics ; on juge chaque jour par rapport à son voisinage.

**Défi** : remplacez la médiane mobile par une moyenne mobile. Que se passe-t-il autour des jours 40 et 41 ?
