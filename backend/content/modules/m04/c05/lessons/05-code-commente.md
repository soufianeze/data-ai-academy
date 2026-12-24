---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Deux programmes : une fonction de mise en forme réutilisable avec matplotlib, puis l'équivalent interactif avec Plotly.

## Programme 1 : des petits multiples mis en forme

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

rng = np.random.default_rng(2)
mois = pd.date_range("2023-01-01", periods=36, freq="MS")
villes = ["Agadir", "Marrakech", "Fès", "Tanger", "Essaouira", "Ouarzazate"]
saison = 1 + 0.35 * np.sin(2 * np.pi * (mois.month - 4) / 12)
nuitees = pd.DataFrame({v: (rng.uniform(50, 200) * saison * (1 + rng.uniform(-0.01, 0.03)) ** np.arange(36)
                            * rng.lognormal(0, 0.06, 36)) for v in villes}, index=mois)


def epurer(ax):
    ax.spines[["top", "right"]].set_visible(False)            # supprime les bordures inutiles
    ax.grid(axis="y", color="#e5e5e5", linewidth=0.8)         # un quadrillage discret, horizontal seulement
    ax.set_axisbelow(True)                                    # le quadrillage passe derrière les données
    ax.tick_params(labelsize=8)


fig, axes = plt.subplots(2, 3, figsize=(12, 5.5), sharex=True, sharey=True)   # mêmes échelles partout
moyenne = nuitees.mean(axis=1)
for ax, ville in zip(axes.flat, villes):
    ax.plot(mois, moyenne, color="#cccccc", linewidth=1)      # la référence commune, en gris
    ax.plot(mois, nuitees[ville], color="#1f5fa8", linewidth=1.8)
    croissance = nuitees[ville].iloc[-12:].sum() / nuitees[ville].iloc[:12].sum() - 1
    ax.set_title(f"{ville}  ({croissance:+.0%} en 2 ans)", fontsize=10, loc="left")
    epurer(ax)
fig.suptitle("Nuitées hôtelières mensuelles (milliers) — en gris, la moyenne des six villes", x=0.01, ha="left")
fig.autofmt_xdate()
plt.tight_layout()
plt.show()
```

**Ce qu'il faut remarquer**

- `sharex=True, sharey=True` garantit des comparaisons honnêtes : toutes les vignettes utilisent les mêmes échelles.
- La moyenne en gris dans chaque vignette sert de **référence** : on voit immédiatement quelles villes sont au-dessus.
- Le titre de chaque vignette porte une **information** (la croissance), pas seulement un nom.
- La fonction `epurer` applique le même style partout : c'est le début d'une charte graphique.

## Programme 2 : la version interactive avec Plotly

À exécuter dans un notebook Jupyter (`pip install plotly`) :

```python
import plotly.express as px

long = nuitees.reset_index(names="mois").melt(id_vars="mois", var_name="ville", value_name="nuitees")  # format long
fig = px.line(long, x="mois", y="nuitees", color="ville",
              facet_col="ville", facet_col_wrap=3,             # petits multiples automatiques
              labels={"nuitees": "Nuitées (milliers)", "mois": ""},
              title="Nuitées hôtelières mensuelles")
fig.update_layout(showlegend=False, template="simple_white")    # un style épuré
fig.for_each_annotation(lambda a: a.update(text=a.text.split("=")[-1]))   # titres « ville=Agadir » -> « Agadir »
fig.write_html("nuitees.html")                                  # un fichier autonome à partager
fig.show()
```

**Ce qu'il faut remarquer**

- Plotly Express attend des données au **format long** (une ligne par observation) : `melt` transforme le tableau large.
- `facet_col` crée les petits multiples ; le survol affiche la valeur exacte de chaque point.
- `write_html` produit un fichier qui s'ouvre dans n'importe quel navigateur, sans Python.
