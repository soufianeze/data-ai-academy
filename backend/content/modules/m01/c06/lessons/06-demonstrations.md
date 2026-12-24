---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le même chiffre, deux histoires

Tronquer l'axe des ordonnées transforme une petite différence en écart spectaculaire.

```python-run
import matplotlib.pyplot as plt

agences = ["Agence A", "Agence B"]
satisfaction = [86, 89]
fig, axes = plt.subplots(1, 2, figsize=(9, 3.5))
axes[0].bar(agences, satisfaction, color=["#C7CCD6", "#2952E3"])
axes[0].set_ylim(84, 90)
axes[0].set_title("Axe tronqué : B semble trois fois meilleure")
axes[1].bar(agences, satisfaction, color=["#C7CCD6", "#2952E3"])
axes[1].set_ylim(0, 100)
axes[1].set_title("Axe complet : 3 points d'écart")
for ax in axes:
    ax.set_ylabel("Satisfaction (%)")
fig.tight_layout()
plt.show()
```

**Défi** : quand un axe tronqué est-il acceptable ? (indice : pour une courbe de température, zéro n'a pas de sens particulier).

## Démonstration 2 : petits multiples

Plutôt qu'une courbe illisible avec six séries, on dessine six petits graphiques sur la même échelle.

```python-run
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(2)
villes = ["Tanger", "Rabat", "Casablanca", "Fès", "Marrakech", "Agadir"]
mois = np.arange(1, 13)
fig, axes = plt.subplots(2, 3, figsize=(10, 5), sharex=True, sharey=True)
for ax, ville in zip(axes.flat, villes):
    valeurs = 50 + np.cumsum(rng.normal(2, 6, 12))
    ax.plot(mois, valeurs, color="#2952E3")
    ax.fill_between(mois, valeurs, alpha=0.15, color="#2952E3")
    ax.set_title(ville, fontsize=10)
fig.suptitle("Commandes mensuelles par ville (même échelle)")
fig.tight_layout()
plt.show()
```

**Défi** : mettez en rouge la ville qui termine l'année au plus haut niveau.

## Démonstration 3 : une paire de graphiques Seaborn avec `pairplot`

```python-run
import numpy as np
import pandas as pd
import seaborn as sns
import matplotlib.pyplot as plt

rng = np.random.default_rng(4)
n = 90
fleurs = pd.DataFrame({"espèce": np.repeat(["A", "B", "C"], 30)})
centres = {"A": (5.0, 3.4, 1.5), "B": (5.9, 2.8, 4.3), "C": (6.6, 3.0, 5.6)}
for i, nom in enumerate(["longueur_sépale", "largeur_sépale", "longueur_pétale"]):
    fleurs[nom] = [rng.normal(centres[e][i], 0.3) for e in fleurs["espèce"]]
grille = sns.pairplot(fleurs, hue="espèce", height=2.2, corner=True)
grille.figure.suptitle("Toutes les relations deux à deux", y=1.02)
plt.show()
```

`pairplot` est un outil d'**exploration** : en un coup d'œil, on repère les variables qui séparent bien les groupes (ici la longueur des pétales).

**Défi** : retirez `corner=True` et observez les graphiques redondants qui apparaissent.

## Démonstration 4 : enregistrer une figure pour un rapport

```python-run
from pathlib import Path
import matplotlib.pyplot as plt

fig, ax = plt.subplots(figsize=(6, 3.5))
ax.bar(["T1", "T2", "T3", "T4"], [180, 205, 196, 260], color="#2952E3")
ax.set_title("Chiffre d'affaires trimestriel (k MAD)")
fig.savefig("ca_trimestriel.png", dpi=150, bbox_inches="tight")
fig.savefig("ca_trimestriel.svg", bbox_inches="tight")
plt.close(fig)
for fichier in ["ca_trimestriel.png", "ca_trimestriel.svg"]:
    print(fichier, Path(fichier).stat().st_size, "octets")
```

**Défi** : comparez la taille des fichiers PNG à 72, 150 et 300 dpi.
