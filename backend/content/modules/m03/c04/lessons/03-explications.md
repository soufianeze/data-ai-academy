---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée sur un cas concret. Exécutez les blocs, puis modifiez les données.

## Le quartet d'Anscombe : toujours regarder les données

```python-run
import matplotlib.pyplot as plt
import numpy as np

x = np.array([10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5])
jeux = {
    "I": (x, np.array([8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68])),
    "II": (x, np.array([9.14, 8.14, 8.74, 8.77, 9.26, 8.10, 6.13, 3.10, 9.13, 7.26, 4.74])),
    "III": (x, np.array([7.46, 6.77, 12.74, 7.11, 7.81, 8.84, 6.08, 5.39, 8.15, 6.42, 5.73])),
    "IV": (np.array([8, 8, 8, 8, 8, 8, 8, 19, 8, 8, 8]),
           np.array([6.58, 5.76, 7.71, 8.84, 8.47, 7.04, 5.25, 12.50, 5.56, 7.91, 6.89])),
}
fig, axes = plt.subplots(1, 4, figsize=(14, 3), sharey=True)
for ax, (nom, (xs, ys)) in zip(axes, jeux.items()):
    a, b = np.polyfit(xs, ys, 1)
    ax.scatter(xs, ys)
    ax.plot([3, 20], [a * 3 + b, a * 20 + b], color="crimson")
    ax.set_title(f"{nom} : r = {np.corrcoef(xs, ys)[0, 1]:.2f}, y = {a:.2f}x + {b:.2f}", fontsize=9)
plt.tight_layout()
plt.show()
```

Ces quatre jeux de données, publiés par le statisticien Francis Anscombe en 1973, ont la même moyenne, la même variance, la même corrélation (0,82) et la même droite de régression. Seul le graphique révèle une relation courbe (II), une valeur aberrante (III) ou un point unique qui crée toute la corrélation (IV).

## La corrélation de rangs à la main

```python-run
import pandas as pd

notes = pd.DataFrame({"heures_revision": [2, 5, 1, 8, 4, 12, 6],
                      "note": [8, 12, 7, 15, 11, 16, 13]})
rangs = notes.rank()
print(rangs)
print(f"Pearson sur les rangs : {rangs.corr().iloc[0, 1]:.3f}")
print(f"Spearman : {notes.corr(method='spearman').iloc[0, 1]:.3f}")
```

Spearman, c'est Pearson appliqué aux rangs : les deux calculs coïncident. Ici, plus on révise, meilleure est la note, sans exception : la liaison monotone est parfaite (1).

## Une fausse corrélation : la tendance commune

```python-run
import numpy as np

rng = np.random.default_rng(3)
annees = np.arange(2010, 2026)
abonnes_streaming = 50 + 12 * (annees - 2010) + rng.normal(0, 8, len(annees))
consommation_avocats = 20 + 3 * (annees - 2010) + rng.normal(0, 2, len(annees))
print(f"Corrélation des niveaux : {np.corrcoef(abonnes_streaming, consommation_avocats)[0, 1]:.2f}")
print(f"Corrélation des variations annuelles : {np.corrcoef(np.diff(abonnes_streaming), np.diff(consommation_avocats))[0, 1]:.2f}")
```

Deux séries qui croissent avec le temps sont fortement corrélées sans aucun lien entre elles. Corréler les **variations** d'une année à l'autre élimine la tendance commune, et la corrélation disparaît.

## L'effet d'une valeur extrême sur la droite

```python-run
import numpy as np

rng = np.random.default_rng(5)
x = rng.uniform(0, 10, 30)
y = 2 * x + 5 + rng.normal(0, 1.5, 30)
print(f"Sans valeur extrême : pente {np.polyfit(x, y, 1)[0]:.2f}, r = {np.corrcoef(x, y)[0, 1]:.2f}")
x2, y2 = np.append(x, 25), np.append(y, 5)                 # un point lointain et atypique
print(f"Avec valeur extrême : pente {np.polyfit(x2, y2, 1)[0]:.2f}, r = {np.corrcoef(x2, y2)[0, 1]:.2f}")
```

Un seul point éloigné sur l'axe des $x$ (point **influent**, ou à fort **levier**) peut changer complètement la pente. Les moindres carrés élèvent les écarts au carré : ils sont très sensibles aux extrêmes.

## Lire les résidus

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(2)
x = rng.uniform(0, 10, 150)
cas = {"bon modèle": 3 * x + rng.normal(0, 2, 150),
       "relation courbe": 0.4 * x ** 2 + rng.normal(0, 2, 150),
       "variance croissante": 3 * x + rng.normal(0, 0.4 * x + 0.1, 150)}
fig, axes = plt.subplots(1, 3, figsize=(13, 3), sharey=False)
for ax, (nom, y) in zip(axes, cas.items()):
    a, b = np.polyfit(x, y, 1)
    ax.scatter(a * x + b, y - (a * x + b), s=8)
    ax.axhline(0, color="black")
    ax.set_title(nom)
    ax.set_xlabel("valeur prédite")
axes[0].set_ylabel("résidu")
plt.tight_layout()
plt.show()
```

Un bon modèle laisse des résidus sans structure. Une forme en U révèle une relation non linéaire (ajouter $x^2$ ou transformer les variables) ; un entonnoir révèle une variance qui augmente (souvent corrigée par un logarithme).

## Le logarithme pour une croissance exponentielle

```python-run
import numpy as np

mois = np.arange(1, 25)
utilisateurs = 1200 * 1.08 ** mois * np.random.default_rng(1).lognormal(0, 0.05, 24)
a, b = np.polyfit(mois, np.log(utilisateurs), 1)
print(f"log(utilisateurs) ≈ {a:.4f} × mois + {b:.3f}")
print(f"Croissance mensuelle estimée : {np.exp(a) - 1:.1%}")
print(f"Utilisateurs au départ estimés : {np.exp(b):.0f}")
```

Une croissance de 8 % par mois est une relation multiplicative : en passant au logarithme, elle devient linéaire, et la pente donne directement le taux de croissance.
