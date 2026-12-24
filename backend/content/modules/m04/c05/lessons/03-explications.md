---
title: Explications et exemples concrets
kind: explications
duration: 35
---

Chaque principe est illustré par une version « avant » et une version « après ». Exécutez les blocs, puis modifiez-les.

## Comparer : du camembert aux barres triées

```python-run
import matplotlib.pyplot as plt

parts = {"Casablanca-Settat": 32.2, "Rabat-Salé-Kénitra": 16.1, "Tanger-Tétouan": 10.5, "Fès-Meknès": 8.6,
         "Marrakech-Safi": 8.4, "Souss-Massa": 6.6, "Oriental": 4.9, "Autres": 12.7}
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 4.5))
ax1.pie(parts.values(), labels=parts.keys(), textprops={"fontsize": 7})
ax1.set_title("Avant : difficile de comparer les parts")
tri = dict(sorted(parts.items(), key=lambda kv: kv[1]))
barres = ax2.barh(list(tri), list(tri.values()), color="#9aa5b1")
barres[-1].set_color("#1f5fa8")
ax2.bar_label(barres, fmt="%.1f %%", padding=3, fontsize=8)
ax2.spines[["top", "right"]].set_visible(False)
ax2.set_title("Après : Casablanca-Settat pèse un tiers du PIB (données illustratives)", loc="left", fontsize=10)
plt.tight_layout()
plt.show()
```

Les barres triées, étiquetées directement, permettent une lecture immédiate et précise ; la couleur ne sert qu'à mettre en avant le message.

## Évoluer : étiqueter directement et mettre en avant

```python-run
import matplotlib.pyplot as plt
import numpy as np

annees = np.arange(2018, 2026)
canaux = {"Magasin": [80, 79, 62, 70, 68, 66, 63, 60], "Web": [12, 14, 28, 30, 34, 38, 43, 48],
          "Téléphone": [8, 7, 10, 9, 8, 7, 6, 5]}
fig, ax = plt.subplots(figsize=(8, 4))
for nom, valeurs in canaux.items():
    couleur = "#d95f02" if nom == "Web" else "#b0b0b0"
    ax.plot(annees, valeurs, color=couleur, linewidth=2.5 if nom == "Web" else 1.5)
    ax.text(annees[-1] + 0.15, valeurs[-1], nom, color=couleur, va="center", fontweight="bold" if nom == "Web" else None)
ax.spines[["top", "right"]].set_visible(False)
ax.set_xlim(2018, 2026.2)
ax.set_ylabel("Part des ventes (%)")
ax.set_title("Le web a quadruplé sa part des ventes depuis 2018", loc="left")
ax.annotate("Confinement", xy=(2020, 28), xytext=(2020.3, 40), arrowprops={"arrowstyle": "->"})
plt.show()
```

Pas de légende à chercher, une seule couleur vive pour le message, une annotation pour expliquer la rupture de 2020.

## Distribuer : au-delà de la moyenne

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(0)
agences = {"Agence A": rng.normal(30, 4, 300), "Agence B": np.r_[rng.normal(22, 3, 150), rng.normal(38, 3, 150)],
           "Agence C": rng.exponential(10, 300) + 18}
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4))
ax1.bar(list(agences), [v.mean() for v in agences.values()], color="#9aa5b1")
ax1.set_title("Moyennes : les trois agences semblent identiques")
ax2.violinplot(list(agences.values()), showmedians=True)
ax2.set_xticks([1, 2, 3], list(agences))
ax2.set_title("Distributions : trois réalités très différentes")
for ax in (ax1, ax2):
    ax.set_ylabel("Délai de traitement (min)")
plt.tight_layout()
plt.show()
```

Même moyenne, distributions opposées : l'agence B a deux types de dossiers, l'agence C quelques dossiers très longs. Le graphique en violon le montre.

## Mettre en relation : la carte de chaleur annotée

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(1)
jours = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"]
heures = list(range(8, 23))
profil = np.outer([0.8, 0.8, 0.9, 0.9, 1.1, 1.5, 1.3], np.exp(-((np.array(heures) - 19) ** 2) / 18))
frequentation = np.round(100 * profil + rng.normal(0, 3, profil.shape)).clip(0)
fig, ax = plt.subplots(figsize=(10, 3.8))
image = ax.imshow(frequentation, cmap="viridis", aspect="auto")
ax.set_xticks(range(len(heures)), [f"{h} h" for h in heures], fontsize=8)
ax.set_yticks(range(7), jours)
fig.colorbar(image, label="clients par heure")
ax.set_title("Le pic de fréquentation : samedi soir entre 18 h et 20 h", loc="left")
plt.show()
```

Une palette **séquentielle** convient à une grandeur qui va de faible à fort.

## Repérer un graphique trompeur

```python-run
import matplotlib.pyplot as plt

partis = ["Liste A", "Liste B"]
voix = [50.8, 49.2]
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 3.5))
ax1.bar(partis, voix, color=["#1f5fa8", "#9aa5b1"])
ax1.set_ylim(49, 51)
ax1.set_title("Axe tronqué : une victoire « écrasante »")
ax2.bar(partis, voix, color=["#1f5fa8", "#9aa5b1"])
ax2.set_ylim(0, 60)
ax2.set_title("Axe à partir de 0 : un résultat serré")
for ax in (ax1, ax2):
    ax.bar_label(ax.containers[0], fmt="%.1f %%")
plt.tight_layout()
plt.show()
```

Sur le graphique de gauche, la barre A paraît quatre fois plus haute que la barre B pour un écart de 1,6 point.
