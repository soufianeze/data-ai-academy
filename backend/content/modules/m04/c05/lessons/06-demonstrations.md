---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Quatre démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le double axe peut tout faire dire

```python-run
import matplotlib.pyplot as plt
import numpy as np

annees = np.arange(2015, 2026)
glaces = 100 + 2 * (annees - 2015) + np.array([0, 3, -2, 4, 1, -3, 2, 0, 3, -1, 2])
diplomes = 5000 + 15 * (annees - 2015) + np.array([20, -10, 30, 0, 15, -20, 10, 25, -5, 10, 0])
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4))
ax1.plot(annees, glaces, color="#d95f02")
ax1b = ax1.twinx()
ax1b.plot(annees, diplomes, color="#1f5fa8")
ax1b.set_ylim(4950, 5200)
ax1.set_title("Double axe : deux courbes « liées »")
ax2.plot(annees, glaces / glaces[0] * 100, color="#d95f02", label="ventes de glaces")
ax2.plot(annees, diplomes / diplomes[0] * 100, color="#1f5fa8", label="diplômés")
ax2.set_ylabel("indice base 100 en 2015")
ax2.legend()
ax2.set_title("Base 100 : des évolutions très différentes")
plt.tight_layout()
plt.show()
```

Avec deux axes libres, on aligne n'importe quelles courbes. Ramener les séries à un **indice base 100** permet de comparer honnêtement des évolutions.

**Défi** : modifiez `set_ylim` du second axe pour faire « diverger » les deux courbes.

## Démonstration 2 : la palette change la lecture

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(3)
ecarts = rng.normal(0, 1, (6, 12)).cumsum(axis=1) / 3          # écarts à l'objectif, positifs ou négatifs
fig, axes = plt.subplots(1, 3, figsize=(14, 3))
for ax, palette in zip(axes, ["jet", "viridis", "RdBu"]):
    limite = np.abs(ecarts).max()
    image = ax.imshow(ecarts, cmap=palette, vmin=-limite, vmax=limite, aspect="auto")
    ax.set_title(palette)
    fig.colorbar(image, ax=ax)
plt.tight_layout()
plt.show()
```

Pour des écarts autour de zéro, la palette **divergente** (`RdBu`) montre immédiatement le signe ; `jet` crée de fausses frontières et n'est pas lisible par les daltoniens.

**Défi** : affichez le même tableau en `cividis`, conçue pour les daltoniens. Quand la préférer à `RdBu` ?

## Démonstration 3 : les aires trompent

```python-run
import matplotlib.pyplot as plt

valeurs = [10, 20]
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 4))
for i, v in enumerate(valeurs):
    ax1.add_patch(plt.Circle((i * 3, 0), v / 10, color="#1f5fa8", alpha=0.7))      # rayon proportionnel : faux
    ax2.add_patch(plt.Circle((i * 3, 0), (v / 10) ** 0.5, color="#1f5fa8", alpha=0.7))   # aire proportionnelle
for ax, titre in [(ax1, "Rayon proportionnel : 20 paraît 4 fois 10"), (ax2, "Aire proportionnelle : 20 paraît 2 fois 10")]:
    ax.set_xlim(-2.5, 5.5)
    ax.set_ylim(-2.5, 2.5)
    ax.set_aspect("equal")
    ax.axis("off")
    ax.set_title(titre)
plt.show()
```

Dans un graphique à bulles, c'est l'**aire** (et non le rayon) qui doit être proportionnelle à la valeur. matplotlib (`s=` de `scatter`) et Plotly (`size=`) utilisent bien l'aire.

**Défi** : tracez trois barres 10, 20, 40 et comparez la lecture avec les bulles.

## Démonstration 4 : du graphique par défaut au graphique publiable

```python-run
import matplotlib.pyplot as plt

mois = ["jan", "fév", "mar", "avr", "mai", "juin", "juil", "août", "sep", "oct", "nov", "déc"]
reel = [210, 198, 230, 245, 260, 300, 340, 355, 280, 250, 235, 270]
objectif = [220] * 6 + [300] * 6
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 4))
ax1.plot(mois, reel, marker="o", label="réel")
ax1.plot(mois, objectif, marker="s", label="objectif")
ax1.legend()
ax1.grid(True)
ax1.set_title("Par défaut")

ax2.plot(mois, objectif, color="#b0b0b0", linestyle="--", linewidth=1.2)
ax2.text(11.2, objectif[-1], "objectif", color="#808080", va="center")
ax2.plot(mois, reel, color="#1f5fa8", linewidth=2.2)
ax2.text(11.2, reel[-1], "réel", color="#1f5fa8", va="center", fontweight="bold")
sous = [i for i in range(12) if reel[i] < objectif[i]]
ax2.scatter([mois[i] for i in sous], [reel[i] for i in sous], color="#d95f02", zorder=3)
ax2.spines[["top", "right"]].set_visible(False)
ax2.set_xlim(-0.3, 12)
ax2.set_title("Objectif manqué en début d’année puis de septembre à décembre", loc="left", fontsize=10)
ax2.set_ylabel("Ventes (milliers MAD)")
plt.tight_layout()
plt.show()
```

Même données, message radicalement plus clair : titre-message, objectif en gris pointillé, mois sous l'objectif signalés en orange, étiquettes directes.

**Défi** : appliquez la même démarche à un graphique de votre choix dans un exercice précédent.
