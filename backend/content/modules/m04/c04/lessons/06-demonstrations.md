---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : l'encodage cyclique

```python-run
import matplotlib.pyplot as plt
import numpy as np

heures = np.arange(24)
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 4))
ax1.plot(heures, heures, "o")
ax1.set_title("Heure brute : 23 h et 0 h sont éloignées")
x, y = np.sin(2 * np.pi * heures / 24), np.cos(2 * np.pi * heures / 24)
ax2.scatter(x, y)
for h in [0, 6, 12, 18, 23]:
    ax2.annotate(f"{h} h", (x[h], y[h]))
ax2.set_aspect("equal")
ax2.set_title("Encodage (sin, cos) : un cercle")
plt.tight_layout()
plt.show()
d_brut = abs(23 - 0)
d_cycl = np.hypot(x[23] - x[0], y[23] - y[0])
print(f"Distance 23 h – 0 h : brute {d_brut}, cyclique {d_cycl:.2f} (comme 0 h – 1 h : {np.hypot(x[1] - x[0], y[1] - y[0]):.2f})")
```

**Défi** : appliquez le même encodage au mois de l'année (12 valeurs).

## Démonstration 2 : la standardisation change les voisins

```python-run
import numpy as np
from sklearn.neighbors import KNeighborsClassifier
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(7)
n = 800
age = rng.uniform(18, 70, n)
revenu = rng.uniform(3000, 60000, n)
y = (age > 40).astype(int)                                   # la cible ne dépend que de l'âge
X = np.column_stack([age, revenu])
brut = cross_val_score(KNeighborsClassifier(), X, y, cv=5).mean()
std = cross_val_score(make_pipeline(StandardScaler(), KNeighborsClassifier()), X, y, cv=5).mean()
print(f"k plus proches voisins : brut {brut:.2f} | standardisé {std:.2f}")
```

Sans standardisation, les distances sont dominées par le revenu (des dizaines de milliers) et l'âge, pourtant seul utile, est ignoré.

**Défi** : remplacez les k plus proches voisins par un arbre de décision. La standardisation change-t-elle quelque chose ?

## Démonstration 3 : discrétiser pour capter une relation non linéaire

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import cross_val_score

rng = np.random.default_rng(8)
age = rng.uniform(18, 80, 2000)
depense_sante = 2000 + 0.9 * (age - 45) ** 2 + rng.normal(0, 200, 2000)   # relation en U
X_lin = age.reshape(-1, 1)
X_tranches = pd.get_dummies(pd.cut(age, bins=[17, 30, 40, 50, 60, 70, 80]), dtype=float)
for nom, X in [("âge brut", X_lin), ("tranches d'âge", X_tranches)]:
    print(f"{nom:<15} R² = {cross_val_score(LinearRegression(), X, depense_sante, cv=5).mean():.3f}")
```

Un modèle linéaire sur l'âge brut ne voit pas la forme en U ; des tranches encodées en one-hot lui permettent d'estimer un niveau par tranche.

**Défi** : ajoutez plutôt la variable `age ** 2`. Quel R² obtenez-vous ?

## Démonstration 4 : une fuite par la moyenne glissante

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(9)
y = pd.Series(np.cumsum(rng.normal(0, 1, 600)))              # une marche aléatoire, imprévisible
df = pd.DataFrame({"y": y, "variation": y.diff()})
df["moy3_fuite"] = df["variation"].rolling(3).mean()                  # inclut la variation du jour
df["moy3_passee"] = df["variation"].shift(1).rolling(3).mean()        # n'utilise que le passé
df = df.dropna()
app, test = df.iloc[:400], df.iloc[400:]
for col in ["moy3_fuite", "moy3_passee"]:
    m = LinearRegression().fit(app[[col]], app["variation"])
    print(f"{col:<12} R² sur le test : {m.score(test[[col]], test['variation']):.3f}")
```

Les variations d'une marche aléatoire sont imprévisibles. La moyenne glissante « avec fuite » semble pourtant expliquer un tiers de la variance, parce qu'elle contient la valeur à prédire. Sans fuite, le R² retombe à zéro : la vérité.

**Défi** : essayez une fenêtre de 1 jour (sans décalage). Que vaut le R² ?
