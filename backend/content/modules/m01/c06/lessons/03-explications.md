---
title: Explications et exemples concrets
kind: explications
duration: 50
---

Chaque notion est illustrée par un cas de la vie d'un data analyst. Exécutez les blocs, puis modifiez-les.

## Barres horizontales triées avec une couleur d'accent

Les libellés longs se lisent mieux en barres horizontales. On met en valeur un seul élément.

```python-run
import matplotlib.pyplot as plt

produits = ["Dattes Mejhoul", "Huile d'argan", "Thé vert", "Amlou", "Safran", "Savon noir"]
ca = [48200, 39500, 21300, 12800, 9100, 4200]

ordre = sorted(zip(ca, produits))                       # du plus petit au plus grand : le plus grand en haut
valeurs, libelles = zip(*ordre)
couleurs = ["#2952E3" if p == "Huile d'argan" else "#C7CCD6" for p in libelles]

fig, ax = plt.subplots(figsize=(7, 4))
ax.barh(libelles, valeurs, color=couleurs)
for i, v in enumerate(valeurs):
    ax.text(v + 500, i, f"{v / 1000:.1f} k", va="center")   # étiquette de valeur au bout de chaque barre
ax.set_title("L'huile d'argan, deuxième produit en chiffre d'affaires")
ax.set_xlabel("Chiffre d'affaires (MAD)")
ax.spines[["top", "right"]].set_visible(False)        # on retire les bordures inutiles
fig.tight_layout()
plt.show()
```

## Comparer plusieurs séries dans le temps

```python-run
import matplotlib.pyplot as plt

mois = ["jan", "fév", "mar", "avr", "mai", "jun", "jul", "aoû", "sep", "oct", "nov", "déc"]
series = {
    "Rabat": [12, 13, 15, 14, 16, 18, 17, 15, 19, 21, 23, 26],
    "Fès": [10, 10, 11, 12, 12, 13, 15, 16, 18, 20, 24, 28],
    "Agadir": [8, 9, 9, 10, 11, 14, 18, 19, 13, 11, 10, 12],
}
fig, ax = plt.subplots(figsize=(8, 4))
for ville, valeurs in series.items():
    ax.plot(mois, valeurs, marker="o", markersize=4, label=ville)
ax.axvline("aoû", color="grey", linestyle="--", linewidth=1)
ax.annotate("Saison touristique", xy=("aoû", 19), xytext=("avr", 22), arrowprops={"arrowstyle": "->"})
ax.set_title("Fès dépasse Rabat en fin d'année")
ax.set_ylabel("Ventes (milliers de MAD)")
ax.legend(frameon=False)
plt.show()
```

## Histogramme et choix du nombre de classes

```python-run
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(0)
delais = np.concatenate([rng.normal(2.5, 0.6, 400), rng.normal(6, 1, 80)])   # deux populations mélangées

fig, axes = plt.subplots(1, 3, figsize=(11, 3.5), sharey=False)
for ax, bins in zip(axes, [5, 20, 60]):
    ax.hist(delais, bins=bins, color="#2952E3", edgecolor="white")
    ax.set_title(f"{bins} classes")
    ax.set_xlabel("Délai de livraison (jours)")
fig.suptitle("Trop peu de classes cache le second groupe, trop en fait du bruit")
fig.tight_layout()
plt.show()
```

## Boîte à moustaches : comparer des distributions

```python-run
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(3)
equipes = {"Équipe A": rng.normal(30, 5, 60), "Équipe B": rng.normal(26, 9, 60), "Équipe C": rng.normal(35, 4, 60)}
equipes["Équipe B"][:3] = [70, 65, 2]                  # quelques valeurs atypiques

fig, ax = plt.subplots(figsize=(7, 4))
ax.boxplot(list(equipes.values()), tick_labels=list(equipes.keys()))
ax.set_title("Temps de traitement d'un ticket par équipe")
ax.set_ylabel("Minutes")
plt.show()
```

La boîte contient la moitié centrale des valeurs (du 1er au 3e quartile), le trait la médiane ; les points isolés sont des valeurs atypiques.

## Nuage de points avec une troisième variable

```python-run
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(5)
surface = rng.uniform(40, 160, 80)
prix = surface * rng.uniform(9000, 14000, 80)
etage = rng.integers(0, 10, 80)

fig, ax = plt.subplots(figsize=(7, 4.5))
points = ax.scatter(surface, prix / 1e6, c=etage, cmap="viridis", s=30, alpha=0.8)
fig.colorbar(points, ax=ax, label="Étage")
ax.set_title("Prix des appartements selon la surface")
ax.set_xlabel("Surface (m²)")
ax.set_ylabel("Prix (millions de MAD)")
plt.show()
```

## Carte de chaleur d'une corrélation avec Seaborn

```python-run
import numpy as np
import pandas as pd
import seaborn as sns
import matplotlib.pyplot as plt

rng = np.random.default_rng(0)
pub = rng.uniform(1000, 5000, 100)
df = pd.DataFrame({"publicité": pub})
df["visites"] = 2 * df["publicité"] + rng.normal(0, 900, 100)
df["ventes"] = 0.05 * df["visites"] + rng.normal(0, 70, 100)
df["retours"] = -0.2 * df["ventes"] + rng.normal(0, 20, 100)
df["météo"] = rng.normal(22, 4, 100)

fig, ax = plt.subplots(figsize=(6, 5))
sns.heatmap(df.corr(), annot=True, fmt=".2f", cmap="RdBu_r", vmin=-1, vmax=1, ax=ax)
ax.set_title("Corrélations entre indicateurs")
plt.show()
```

Une palette **divergente** centrée sur 0 (bleu négatif, rouge positif) est adaptée aux corrélations ; `vmin=-1, vmax=1` évite qu'une échelle automatique exagère les petites valeurs.

## Barres empilées en pourcentage

```python-run
import pandas as pd
import matplotlib.pyplot as plt

ventes = pd.DataFrame({"web": [420, 300, 150], "boutique": [580, 500, 450], "marketplace": [100, 200, 400]},
                      index=["Rabat", "Fès", "Agadir"])
parts = ventes.div(ventes.sum(axis=1), axis=0) * 100
ax = parts.plot(kind="barh", stacked=True, figsize=(7, 3), color=["#2952E3", "#93A3F5", "#C7CCD6"])
ax.set_title("Agadir réalise près de 40 % de ses ventes sur les marketplaces")
ax.set_xlabel("% des ventes")
ax.legend(ncol=3, loc="lower center", bbox_to_anchor=(0.5, -0.45), frameon=False)
plt.show()
```
