---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un programme qui construit une séquence narrative de trois graphiques : la complication, la cause, l'impact de la solution.

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

rng = np.random.default_rng(4)
semaines = pd.date_range("2025-01-06", periods=40, freq="W-MON")
ruptures = np.r_[rng.poisson(2, 15), rng.poisson(9, 25)]               # les ruptures augmentent à partir de la semaine 16
ventes = 250 - 6 * ruptures + rng.normal(0, 8, 40)                      # chaque rupture coûte environ 6 000 MAD
GRIS, ACCENT = "#b0b0b0", "#c0392b"


def epurer(ax, titre):
    ax.spines[["top", "right"]].set_visible(False)
    ax.set_title(titre, loc="left", fontsize=10, fontweight="bold")


fig, axes = plt.subplots(1, 3, figsize=(15, 4))

ax = axes[0]                                                             # 1. la complication
ax.plot(semaines, ventes, color=GRIS)
ax.plot(semaines[15:], ventes[15:], color=ACCENT, linewidth=2)            # seule la période qui pose problème est colorée
avant, apres = ventes[:15].mean(), ventes[15:].mean()
ax.axhline(avant, color=GRIS, linestyle="--", linewidth=1)
ax.text(semaines[1], avant + 4, f"moyenne avant : {avant:.0f} k MAD", fontsize=8, color="#606060")
ax.set_ylabel("Ventes hebdomadaires (milliers MAD)")
epurer(ax, f"1. Depuis avril, les ventes du Nord ont reculé de {1 - apres / avant:.0%}")

ax = axes[1]                                                             # 2. la cause
ax.scatter(ruptures, ventes, color=GRIS, s=18)
pente, origine = np.polyfit(ruptures, ventes, 1)                         # la tendance, pour guider l'œil
x = np.array([0, ruptures.max()])
ax.plot(x, origine + pente * x, color=ACCENT, linewidth=2)
ax.set_xlabel("Ruptures de stock dans la semaine")
epurer(ax, f"2. Chaque rupture coûte environ {-pente:.0f} k MAD de ventes")

ax = axes[2]                                                             # 3. la solution
gain = -pente * (ruptures[15:].mean() - 2) * 52 / 1000                   # retour à 2 ruptures par semaine, sur un an
scenarios = pd.Series({"Situation actuelle": apres * 52 / 1000, "Avec réassort bihebdomadaire": apres * 52 / 1000 + gain})
barres = ax.bar(scenarios.index, scenarios, color=[GRIS, "#1f5fa8"])
ax.bar_label(barres, fmt="%.1f M MAD", padding=3)
ax.set_ylim(0, scenarios.max() * 1.15)                                    # des barres qui partent de zéro
epurer(ax, f"3. Réduire les ruptures rapporterait environ {gain:.1f} M MAD par an")

plt.tight_layout()
plt.show()
```

**Ce qu'il faut remarquer**

- Les trois titres, lus seuls, racontent toute l'histoire : un lecteur pressé n'a pas besoin des graphiques pour comprendre le message.
- Une seule couleur d'accent (rouge) pour le problème, du bleu pour la solution, du gris pour le reste : la couleur a un **sens** constant.
- Les chiffres des titres sont **calculés** à partir des données : si les données changent, le récit reste juste.
- Le gain est une estimation : dans une présentation réelle, on l'accompagnerait d'une fourchette (voir les explications).
