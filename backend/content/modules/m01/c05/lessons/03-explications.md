---
title: Explications et exemples concrets
kind: explications
duration: 60
---

Chaque notion est illustrée par un cas de la vie d'un data analyst. Exécutez les blocs, puis modifiez-les.

## Un jeu de données de travail

Tous les exemples de cette section utilisent les commandes fictives d'une boutique en ligne. Chaque bloc s'exécute indépendamment des autres : les données sont donc rechargées en tête de chaque bloc.

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

print(commandes.head())
print(commandes.shape)
```

## Indicateurs simples

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

print(f"CA total : {commandes['montant'].sum():.2f} MAD")
print(f"Panier moyen : {commandes['montant'].mean():.2f} MAD | médian : {commandes['montant'].median():.2f}")
print("Clients distincts :", commandes["client"].nunique())
print(commandes["categorie"].value_counts(normalize=True).round(2))   # proportions plutôt qu'effectifs
print(commandes.nlargest(3, "montant")[["id", "client", "montant"]])
```

## Filtrer avec plusieurs conditions

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

gros_rabat = commandes[(commandes["ville"] == "Rabat") & (commandes["montant"] > 200)]
print(gros_rabat[["date", "client", "montant"]])

decembre = commandes.query("date >= '2026-12-01' and categorie in ['thé', 'cosmétique']")
print(decembre[["date", "categorie", "montant"]])

print(commandes[commandes["client"].str.startswith("S")]["client"].unique())
```

## Nouvelles colonnes à partir des dates

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

commandes["mois"] = commandes["date"].dt.to_period("M")
commandes["jour"] = commandes["date"].dt.day_name()
commandes["semaine"] = commandes["date"].dt.isocalendar().week
print(commandes[["date", "mois", "jour", "semaine"]].head())
print(commandes.groupby("mois")["montant"].sum())
```

## `groupby` avec plusieurs agrégations nommées

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

par_client = (commandes
              .groupby("client")
              .agg(nb_commandes=("id", "count"),
                   ca=("montant", "sum"),
                   panier_moyen=("montant", "mean"),
                   derniere=("date", "max"))
              .sort_values("ca", ascending=False))
print(par_client.round(1))
```

L'écriture **en chaîne** (une méthode par ligne, entre parenthèses) se lit de haut en bas comme une recette : grouper, agréger, trier.

## `transform` : ramener un résultat de groupe sur chaque ligne

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

commandes["ca_client"] = commandes.groupby("client")["montant"].transform("sum")
commandes["part_dans_client"] = (commandes["montant"] / commandes["ca_client"]).round(2)
commandes["rang_dans_ville"] = commandes.groupby("ville")["montant"].rank(ascending=False).astype(int)
print(commandes[["client", "ville", "montant", "ca_client", "part_dans_client", "rang_dans_ville"]])
```

`agg` réduit chaque groupe à une ligne ; `transform` renvoie une valeur **par ligne d'origine**, ce qui permet de comparer chaque commande à son groupe.

## Tableau croisé dynamique

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

tableau = commandes.pivot_table(index="ville", columns="categorie", values="montant",
                                aggfunc="sum", fill_value=0)
print(tableau)
print(tableau.div(tableau.sum(axis=1), axis=0).round(2))   # répartition de chaque ville en %
print(pd.crosstab(commandes["ville"], commandes["categorie"]))   # effectifs plutôt que sommes
```

## Joindre une table de référence

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

objectifs = pd.DataFrame({"ville": ["Rabat", "Fès", "Agadir", "Casablanca"],
                          "objectif_trimestre": [2000, 800, 900, 1500]})
bilan = (commandes.groupby("ville", as_index=False)["montant"].sum()
         .merge(objectifs, on="ville", how="left"))
bilan["atteinte"] = (bilan["montant"] / bilan["objectif_trimestre"]).round(2)
print(bilan)
print("Villes sans objectif :", bilan.loc[bilan["objectif_trimestre"].isna(), "ville"].tolist())
```

La jointure `left` conserve Tanger, qui n'a pas d'objectif : la valeur manquante révèle un oubli dans le référentiel. Une jointure `inner` l'aurait fait disparaître silencieusement.

## Format long et format large

```python-run
import pandas as pd

large = pd.DataFrame({"magasin": ["Rabat", "Fès"], "oct": [1200, 800], "nov": [1500, 950], "dec": [1700, 1100]})
long = large.melt(id_vars="magasin", var_name="mois", value_name="ca")
print(long)
print(long.pivot(index="magasin", columns="mois", values="ca"))
```

Le format **long** (une observation par ligne) convient à `groupby` et aux graphiques ; le format **large** convient à la lecture humaine.

## Exporter

```python-run
import io
import pandas as pd

# Données de travail (identiques dans chaque bloc de cette section)
commandes = pd.read_csv(io.StringIO("""id,date,client,ville,categorie,montant
1001,2026-10-03,Sara,Rabat,thé,180
1002,2026-10-11,Mehdi,Fès,cosmétique,420
1003,2026-10-19,Sara,Rabat,thé,95
1004,2026-10-27,Ines,Agadir,épicerie,640
1005,2026-11-04,Karim,Tanger,épicerie,310
1006,2026-11-09,Sara,Rabat,cosmétique,255
1007,2026-11-18,Mehdi,Fès,thé,120
1008,2026-11-25,Salma,Rabat,épicerie,880
1009,2026-12-02,Ines,Agadir,cosmétique,205
1010,2026-12-08,Sara,Rabat,thé,150
1011,2026-12-15,Karim,Tanger,thé,90
1012,2026-12-21,Salma,Rabat,cosmétique,470
"""), parse_dates=["date"], dtype={"montant": float})

resume = commandes.groupby("categorie", as_index=False)["montant"].sum()
resume.to_csv("resume_categories.csv", index=False, sep=";", decimal=",")
print(open("resume_categories.csv", encoding="utf-8").read())
print(resume.to_json(orient="records", force_ascii=False))
```
