---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne. Lisez chaque commentaire, prédisez le graphique, puis exécutez.

## Programme 1 : un tableau de bord en quatre graphiques

```python-run
import numpy as np                                           # données simulées
import pandas as pd                                          # préparation des données
import matplotlib.pyplot as plt                              # tracé

rng = np.random.default_rng(42)                              # graine : la figure est reproductible
jours = pd.date_range("2026-10-01", "2026-12-31", freq="D")  # un trimestre, jour par jour
ventes = pd.DataFrame({
    "date": jours,
    "ca": 1500 + 8 * np.arange(len(jours)) + rng.normal(0, 250, len(jours)),   # tendance + bruit
    "canal": rng.choice(["web", "boutique", "marketplace"], len(jours), p=[0.5, 0.35, 0.15]),
})
ventes["mois"] = ventes["date"].dt.strftime("%b")            # nom abrégé du mois

fig, axes = plt.subplots(2, 2, figsize=(11, 7))              # grille de 2 × 2 graphiques
fig.suptitle("Tableau de bord du 4e trimestre 2026", fontsize=14, fontweight="bold")

ax = axes[0, 0]                                              # 1. évolution quotidienne + moyenne mobile
ax.plot(ventes["date"], ventes["ca"], color="#C7CCD6", linewidth=1, label="CA quotidien")
ax.plot(ventes["date"], ventes["ca"].rolling(7).mean(), color="#2952E3", linewidth=2, label="Moyenne 7 jours")
ax.set_title("Une croissance régulière sur le trimestre")
ax.set_ylabel("MAD")
ax.legend(frameon=False)
ax.tick_params(axis="x", rotation=30)                        # dates inclinées pour rester lisibles

ax = axes[0, 1]                                              # 2. comparaison mensuelle
par_mois = ventes.groupby("mois", sort=False)["ca"].sum() / 1000   # sort=False garde l'ordre chronologique
ax.bar(par_mois.index, par_mois.values, color="#2952E3")
for i, v in enumerate(par_mois.values):                      # étiquettes de valeurs
    ax.text(i, v + 1, f"{v:.0f} k", ha="center")
ax.set_title("Chiffre d'affaires par mois")
ax.set_ylabel("Milliers de MAD")

ax = axes[1, 0]                                              # 3. distribution du CA quotidien
ax.hist(ventes["ca"], bins=20, color="#16A34A", edgecolor="white")
ax.axvline(ventes["ca"].median(), color="black", linestyle="--", label="Médiane")
ax.set_title("Distribution du CA quotidien")
ax.set_xlabel("MAD")
ax.legend(frameon=False)

ax = axes[1, 1]                                              # 4. composition par canal
parts = ventes["canal"].value_counts(normalize=True).sort_values()
ax.barh(parts.index, parts.values * 100, color=["#C7CCD6", "#93A3F5", "#2952E3"])
ax.set_title("Répartition des jours par canal principal")
ax.set_xlabel("%")

for ax in axes.flat:                                         # style commun à tous les axes
    ax.spines[["top", "right"]].set_visible(False)
fig.tight_layout()
plt.show()
```

**Ce qu'il faut remarquer**

- Chaque graphique a un **titre qui porte un message** ou une question précise.
- `axes.flat` parcourt tous les axes de la grille pour leur appliquer un style commun.
- `groupby(..., sort=False)` conserve l'ordre d'apparition des mois au lieu de l'ordre alphabétique.

## Programme 2 : explorer un jeu de données avec Seaborn

```python-run
import numpy as np
import pandas as pd
import seaborn as sns
import matplotlib.pyplot as plt

rng = np.random.default_rng(11)
n = 150
clients = pd.DataFrame({
    "age": rng.integers(18, 70, n),                                  # âge du client
    "segment": rng.choice(["étudiant", "actif", "retraité"], n, p=[0.25, 0.55, 0.2]),
})
clients["revenu"] = 3000 + clients["age"] * 120 + rng.normal(0, 1500, n)      # le revenu croît avec l'âge
clients["depenses"] = 0.12 * clients["revenu"] + rng.normal(0, 250, n)        # les dépenses suivent le revenu

sns.set_theme(style="whitegrid", palette="Set2")                     # style et palette cohérents
fig, axes = plt.subplots(1, 3, figsize=(13, 4))

sns.histplot(data=clients, x="revenu", hue="segment", multiple="stack", bins=20, ax=axes[0])
axes[0].set_title("Revenus par segment")                             # distribution empilée par segment

sns.boxplot(data=clients, x="segment", y="depenses", order=["étudiant", "actif", "retraité"], ax=axes[1])
axes[1].set_title("Dépenses mensuelles par segment")                 # comparaison de distributions

sns.regplot(data=clients, x="revenu", y="depenses", scatter_kws={"alpha": 0.5}, ax=axes[2])
axes[2].set_title("Les dépenses augmentent avec le revenu")          # relation + droite de régression

for ax in axes:
    ax.set_xlabel(ax.get_xlabel().capitalize())                      # petites finitions de libellés
fig.tight_layout()
plt.show()
```

**Ce qu'il faut remarquer**

- Seaborn reçoit le DataFrame entier (`data=`) et les **noms de colonnes** : aucune préparation manuelle des groupes.
- `hue` ajoute une dimension par la couleur ; `order` impose un ordre logique des catégories.
- `regplot` superpose au nuage la droite de régression et son intervalle de confiance.
