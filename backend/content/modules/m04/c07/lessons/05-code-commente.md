---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Deux programmes : une **table de dates** construite comme dans Power BI, puis les équivalents Python des **mesures DAX** les plus courantes.

## Programme 1 : la table de dates

En DAX, on l'écrit ainsi :

```text
Dates =
ADDCOLUMNS(
    CALENDAR(DATE(2024, 1, 1), DATE(2025, 12, 31)),
    "Année", YEAR([Date]),
    "Mois", FORMAT([Date], "mmm"),
    "N° mois", MONTH([Date]),
    "Trimestre", "T" & QUARTER([Date]),
    "Jour semaine", WEEKDAY([Date], 2),
    "Week-end", WEEKDAY([Date], 2) >= 6
)
```

Le même calcul en Python :

```python-run
import pandas as pd

dates = pd.DataFrame({"Date": pd.date_range("2024-01-01", "2025-12-31", freq="D")})   # une ligne par jour, sans trou
dates["Annee"] = dates["Date"].dt.year
dates["NumMois"] = dates["Date"].dt.month                     # pour trier les mois dans l'ordre (et non alphabétiquement)
dates["Mois"] = dates["Date"].dt.strftime("%b")
dates["Trimestre"] = "T" + dates["Date"].dt.quarter.astype(str)
dates["JourSemaine"] = dates["Date"].dt.day_of_week + 1       # 1 = lundi, comme WEEKDAY(..., 2)
dates["WeekEnd"] = dates["JourSemaine"] >= 6
print(dates.head(8))
print(len(dates), "jours ; continue :", dates["Date"].diff().dropna().dt.days.eq(1).all())
```

**Ce qu'il faut remarquer**

- La table couvre des **années entières** et n'a **aucun trou** : c'est une condition des fonctions de temps.
- `NumMois` sert de **colonne de tri** pour `Mois` (« Trier par colonne » dans Power BI), sinon avril précède janvier.

## Programme 2 : les mesures DAX en Python

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(7)
dates = pd.date_range("2024-01-01", "2025-06-30", freq="D")
ventes = pd.DataFrame({"date": rng.choice(dates, 3000), "categorie": rng.choice(["Médicaments", "Cosmétiques", "Compléments"], 3000),
                       "montant": rng.gamma(2, 60, 3000).round(2), "cout": 0.0})
ventes["cout"] = (ventes["montant"] * rng.uniform(0.55, 0.75, 3000)).round(2)


def CA(v):                                                    # CA = SUM(Ventes[montant])
    return v["montant"].sum()


def marge_pct(v):                                             # Marge % = DIVIDE([CA] - SUM(Ventes[cout]), [CA])
    ca = CA(v)
    return (ca - v["cout"].sum()) / ca if ca else np.nan      # DIVIDE renvoie vide si le dénominateur est nul


def CALCULATE(mesure, v, **filtres):                          # CALCULATE([mesure], colonne = valeur, ...)
    for colonne, valeur in filtres.items():
        v = v[v[colonne] == valeur]
    return mesure(v)


contexte = ventes[ventes["date"].dt.year == 2025]             # un segment « Année = 2025 »
print(f"CA 2025 : {CA(contexte):,.0f} MAD")
print(f"Marge 2025 : {marge_pct(contexte):.1%}")
print(f"CA Cosmétiques 2025 : {CALCULATE(CA, contexte, categorie='Cosmétiques'):,.0f} MAD")
print(f"Part des Cosmétiques : {CALCULATE(CA, contexte, categorie='Cosmétiques') / CA(contexte):.1%}")

premier_semestre = lambda annee: ventes[(ventes["date"].dt.year == annee) & (ventes["date"].dt.month <= 6)]
ca_n, ca_n_1 = CA(premier_semestre(2025)), CA(premier_semestre(2024))   # SAMEPERIODLASTYEAR
print(f"Évolution S1 2025 / S1 2024 : {ca_n / ca_n_1 - 1:+.1%}")
```

**Ce qu'il faut remarquer**

- Une mesure est une **fonction** appliquée aux lignes visibles dans le contexte : c'est l'idée centrale de DAX.
- `CALCULATE` **ajoute** des filtres au contexte existant (ici l'année 2025 reste active).
- L'évolution compare des **périodes équivalentes** : le premier semestre 2025 avec le premier semestre 2024, et non avec toute l'année 2024.
