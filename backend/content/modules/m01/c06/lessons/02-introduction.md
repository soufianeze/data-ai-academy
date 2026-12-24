---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi visualiser ?

Un tableau de chiffres répond à la question « combien ? ». Un graphique répond à « qu'est-ce qui se passe ? » : une tendance, une anomalie, un écart entre deux groupes saute aux yeux en une seconde. La visualisation sert à deux moments du travail :

- **explorer** : comprendre ses données, repérer les erreurs et les pistes (graphiques rapides, pour soi) ;
- **communiquer** : convaincre un décideur (graphiques soignés, une idée par graphique).

Un exemple célèbre, le quartet d'Anscombe, montre quatre jeux de données aux moyennes, variances et corrélations **identiques**, mais aux graphiques radicalement différents. Les statistiques résument ; seul le graphique montre la forme des données.

## 2. L'anatomie d'une figure Matplotlib

Matplotlib est la bibliothèque de référence ; pandas et Seaborn s'appuient sur elle.

- La **figure** (`Figure`) est la feuille entière.
- Les **axes** (`Axes`) sont une zone de tracé, avec ses deux axes, son titre et ses éléments. Une figure peut contenir plusieurs axes.
- On travaille de préférence avec l'**interface objet** : `fig, ax = plt.subplots()`, puis les méthodes de `ax`.

```python-run
import matplotlib.pyplot as plt

mois = ["jan", "fév", "mar", "avr", "mai", "jun"]
ca = [52, 48, 61, 58, 63, 67]

fig, ax = plt.subplots(figsize=(7, 4))          # une figure, un système d'axes
ax.plot(mois, ca, marker="o", color="#2952E3", label="CA 2026")
ax.set_title("Chiffre d'affaires mensuel (milliers de MAD)")
ax.set_xlabel("Mois")
ax.set_ylabel("Milliers de MAD")
ax.set_ylim(0, 80)                              # l'axe part de zéro : comparaison honnête
ax.grid(alpha=0.3)
ax.legend()
fig.tight_layout()                              # ajuste les marges
plt.show()
```

## 3. Les graphiques fondamentaux

| Question | Graphique | Matplotlib |
|---|---|---|
| Comparer des catégories | barres | `ax.bar`, `ax.barh` |
| Suivre une évolution dans le temps | courbe | `ax.plot` |
| Voir une distribution | histogramme, boîte à moustaches | `ax.hist`, `ax.boxplot` |
| Étudier la relation entre deux variables | nuage de points | `ax.scatter` |
| Montrer une composition (parts d'un tout) | barres empilées (camembert avec modération) | `ax.bar(..., bottom=...)`, `ax.pie` |

```python-run
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(1)
fig, axes = plt.subplots(2, 2, figsize=(9, 6))    # grille 2 × 2 : axes est un tableau NumPy d'Axes

axes[0, 0].bar(["Rabat", "Fès", "Agadir", "Tanger"], [3115, 3800, 2620, 1980], color="#2952E3")
axes[0, 0].set_title("Comparer : barres")

axes[0, 1].plot(range(1, 13), np.cumsum(rng.normal(5, 3, 12)), marker=".")
axes[0, 1].set_title("Évolution : courbe")

axes[1, 0].hist(rng.normal(170, 8, 500), bins=20, color="#16A34A", edgecolor="white")
axes[1, 0].set_title("Distribution : histogramme")

x = rng.uniform(1000, 5000, 60)
axes[1, 1].scatter(x, 0.05 * x + rng.normal(0, 30, 60), alpha=0.7)
axes[1, 1].set_title("Relation : nuage de points")

fig.suptitle("Les quatre familles de graphiques", fontweight="bold")
fig.tight_layout()
plt.show()
```

## 4. Tracer directement depuis pandas

Un `DataFrame` et une `Series` ont une méthode `.plot()` qui appelle Matplotlib et renvoie l'objet `Axes`, que l'on peut ensuite personnaliser.

```python-run
import pandas as pd
import matplotlib.pyplot as plt

ventes = pd.DataFrame({"Rabat": [1200, 1500, 1700], "Fès": [800, 950, 1100], "Agadir": [600, 640, 900]},
                      index=["oct", "nov", "déc"])
ax = ventes.plot(kind="bar", figsize=(7, 4), rot=0, title="Ventes par magasin")
ax.set_ylabel("MAD")
plt.show()
```

## 5. Seaborn : des graphiques statistiques en une ligne

Seaborn travaille directement avec des DataFrames au **format long** : on nomme les colonnes à placer en `x`, en `y` et en couleur (`hue`), et Seaborn se charge des regroupements, des moyennes, des intervalles de confiance et de la légende.

```python-run
import numpy as np
import pandas as pd
import seaborn as sns
import matplotlib.pyplot as plt

rng = np.random.default_rng(7)
df = pd.DataFrame({
    "magasin": np.repeat(["Rabat", "Fès", "Agadir"], 40),
    "panier": np.concatenate([rng.normal(420, 90, 40), rng.normal(350, 60, 40), rng.normal(300, 120, 40)]),
    "canal": np.tile(["web", "boutique"], 60),
})
sns.set_theme(style="whitegrid")
fig, axes = plt.subplots(1, 2, figsize=(10, 4))
sns.boxplot(data=df, x="magasin", y="panier", ax=axes[0])
axes[0].set_title("Distribution du panier par magasin")
sns.barplot(data=df, x="magasin", y="panier", hue="canal", ax=axes[1])
axes[1].set_title("Panier moyen par canal")
fig.tight_layout()
plt.show()
```

Les fonctions Seaborn les plus utiles : `histplot` et `kdeplot` (distributions), `boxplot` et `violinplot` (comparaisons de distributions), `barplot` et `countplot` (comparaisons), `scatterplot` et `regplot` (relations), `lineplot` (évolutions), `heatmap` (matrices, comme une matrice de corrélation), `pairplot` (toutes les relations deux à deux).

## 6. Les règles d'un graphique lisible

1. **Un titre qui dit l'essentiel** : « Les ventes de Fès dépassent Rabat depuis novembre » plutôt que « Ventes ».
2. **Des axes annotés avec leur unité** (MAD, %, jours).
3. **Des barres qui partent de zéro** : tronquer l'axe exagère les écarts.
4. **Peu de couleurs**, porteuses de sens : une couleur d'accent pour l'élément à remarquer, du gris pour le reste.
5. **Pas d'effets inutiles** : pas de 3D, pas d'ombres, pas de camembert à douze parts.
6. **Des catégories triées** quand l'ordre n'a pas de sens propre (de la plus grande à la plus petite).

## 7. Enregistrer une figure

```python
fig.savefig("ventes.png", dpi=150, bbox_inches="tight")   # image matricielle, pour un document
fig.savefig("ventes.svg")                                # image vectorielle, nette à toutes les tailles
```

## À retenir

- Travaillez avec `fig, ax = plt.subplots()` et les méthodes de `ax` (`set_title`, `set_xlabel`, `set_ylabel`, `legend`).
- Choisissez le graphique selon la question : comparer, suivre une évolution, voir une distribution, étudier une relation.
- pandas (`df.plot`) et Seaborn (`sns.boxplot(data=df, x=..., y=...)`) produisent des `Axes` Matplotlib que vous pouvez personnaliser.
- Un graphique de communication porte un message, des unités et des choix de couleur assumés.
