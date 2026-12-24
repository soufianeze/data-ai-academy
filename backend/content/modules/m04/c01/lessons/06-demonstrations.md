---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations sur ce que l'exploration permet de voir. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : mêmes statistiques, données différentes

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(0)
normale = rng.normal(50, 10, 1000)
bimodale = np.concatenate([rng.normal(40, 3, 500), rng.normal(60, 3, 500)])
bimodale = (bimodale - bimodale.mean()) / bimodale.std() * 10 + 50
fig, axes = plt.subplots(1, 2, figsize=(11, 3.5), sharey=True)
for ax, (nom, x) in zip(axes, [("Une seule population", normale), ("Deux populations", bimodale)]):
    ax.hist(x, bins=40)
    ax.set_title(f"{nom}\nmoyenne {x.mean():.1f}, écart-type {x.std():.1f}")
plt.tight_layout()
plt.show()
```

Moyenne et écart-type identiques, réalités opposées : à droite, deux groupes distincts (deux types de clients, deux machines…). Seul le graphique le révèle.

**Défi** : calculez la médiane des deux séries. Aide-t-elle à les distinguer ?

## Démonstration 2 : les petits multiples

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

rng = np.random.default_rng(3)
jours = pd.date_range("2025-01-01", periods=180)
fig, axes = plt.subplots(2, 3, figsize=(12, 5), sharex=True, sharey=True)
for ax, magasin in zip(axes.flat, ["Rabat", "Fès", "Tanger", "Oujda", "Agadir", "Meknès"]):
    tendance = 100 + rng.normal(0, 0.15) * np.arange(180)
    ventes = tendance + 15 * np.sin(np.arange(180) / 7 * 2 * np.pi) + rng.normal(0, 8, 180)
    if magasin == "Oujda":
        ventes[120:] -= 40                                   # une rupture à partir de mai
    ax.plot(jours, ventes, linewidth=0.8)
    ax.set_title(magasin, fontsize=10)
fig.autofmt_xdate()
plt.tight_layout()
plt.show()
```

Une grille de graphiques identiques (mêmes axes) permet de comparer des dizaines de séries et de repérer immédiatement celle qui se comporte différemment : la rupture d'Oujda saute aux yeux.

**Défi** : mettez `sharey=False`. Pourquoi la comparaison devient-elle trompeuse ?

## Démonstration 3 : une variable qui « prédit » trop bien

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(4)
n = 1000
dossiers = pd.DataFrame({"revenu": rng.normal(15000, 4000, n), "anciennete": rng.integers(0, 20, n)})
dossiers["defaut"] = rng.random(n) < 0.1
dossiers["date_relance"] = np.where(dossiers["defaut"], "2025-06-01", None)   # renseignée après le défaut !

print(dossiers.groupby(dossiers["date_relance"].notna())["defaut"].mean())
```

Une relance n'existe que **parce que** le client a fait défaut : la variable « prédit » parfaitement la cible, mais elle n'est pas connue au moment de la décision. C'est une **fuite de données** (*data leakage*) ; l'exploration permet de la repérer avant qu'elle ne fausse un modèle.

**Défi** : quelles autres variables typiques (date de clôture, motif de résiliation…) poseraient le même problème ?

## Démonstration 4 : la matrice de corrélation en carte de chaleur

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

rng = np.random.default_rng(8)
n = 400
surface = rng.uniform(40, 200, n)
df = pd.DataFrame({
    "surface": surface,
    "pieces": (surface / 30 + rng.normal(0, 0.7, n)).round(),
    "distance_centre": rng.uniform(1, 25, n),
    "etage": rng.integers(0, 10, n),
})
df["prix"] = 12000 * df["surface"] - 30000 * df["distance_centre"] + rng.normal(0, 150000, n)
corr = df.corr()
fig, ax = plt.subplots(figsize=(6, 5))
image = ax.imshow(corr, cmap="RdBu_r", vmin=-1, vmax=1)
ax.set_xticks(range(len(corr)), corr.columns, rotation=45)
ax.set_yticks(range(len(corr)), corr.columns)
for i in range(len(corr)):
    for j in range(len(corr)):
        ax.text(j, i, f"{corr.iloc[i, j]:.2f}", ha="center", va="center", fontsize=8)
fig.colorbar(image)
plt.tight_layout()
plt.show()
```

Une palette **divergente** centrée sur 0 (bleu négatif, rouge positif) rend la matrice lisible. On y lit la cible (prix) et les redondances entre variables explicatives (surface et pièces).

**Défi** : ajoutez la corrélation de Spearman et comparez.
