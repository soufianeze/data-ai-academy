---
title: Code source commenté ligne par ligne
kind: code
duration: 35
---

Deux programmes complets, commentés ligne par ligne. Lisez chaque commentaire, prédisez l'affichage, puis exécutez.

## Programme 1 : de l'export brut au rapport mensuel

```python-run
import io                                                     # pour simuler un fichier à partir d'un texte
import pandas as pd                                           # convention universelle : pd

brut = io.StringIO("""date;agence;produit;quantite;prix_unitaire
03/10/2026;Rabat;Thé vert;12;45,0
05/10/2026;Fès;Amlou;5;85,0
12/10/2026;Rabat;Huile d'argan;8;95,5
21/10/2026;Agadir;Thé vert;20;45,0
04/11/2026;Fès;Dattes;10;120,0
15/11/2026;Rabat;Amlou;7;85,0
28/11/2026;Agadir;Huile d'argan;4;95,5
02/12/2026;Rabat;Dattes;14;120,0
11/12/2026;Fès;Thé vert;25;45,0
19/12/2026;Agadir;Amlou;9;85,0
""")

ventes = pd.read_csv(brut, sep=";", decimal=",")              # decimal="," : virgule décimale française
ventes["date"] = pd.to_datetime(ventes["date"], format="%d/%m/%Y")   # format explicite : jour/mois/année
ventes["ca"] = ventes["quantite"] * ventes["prix_unitaire"]   # colonne calculée, vectorisée
ventes["mois"] = ventes["date"].dt.strftime("%Y-%m")          # clé de regroupement lisible

mensuel = (ventes                                             # parenthèses : chaîne de méthodes
           .groupby(["mois", "agence"])["ca"].sum()           # CA par mois et par agence (index à 2 niveaux)
           .unstack(fill_value=0))                            # agences en colonnes, 0 si aucune vente
mensuel["Total"] = mensuel.sum(axis=1)                        # total de chaque mois (somme des colonnes)
print(mensuel)

evolution = mensuel["Total"].pct_change().mul(100).round(1)   # variation en % d'un mois sur l'autre
print("Évolution mensuelle (%) :", evolution.tolist())        # le premier mois n'a pas de précédent : NaN

top = (ventes.groupby("produit")["ca"].sum()                  # CA par produit
       .sort_values(ascending=False)                          # du plus grand au plus petit
       .head(3))                                              # les trois premiers
print("Top 3 produits :")
print(top.apply(lambda v: f"{v:,.2f} MAD"))                   # mise en forme pour l'affichage uniquement
```

**Ce qu'il faut remarquer**

- `read_csv` gère le séparateur et la virgule décimale : la conversion manuelle des chapitres précédents n'est plus nécessaire.
- `unstack` fait passer un niveau d'index en colonnes, comme `pivot_table`.
- La mise en forme (`f"{v:,.2f} MAD"`) n'intervient qu'à la toute fin : les calculs restent faits sur des nombres.

## Programme 2 : analyse de cohortes de clients

Une cohorte regroupe les clients selon le mois de leur **première** commande. On mesure combien reviennent les mois suivants.

```python-run
import pandas as pd

commandes = pd.DataFrame({
    "client": ["A", "B", "A", "C", "B", "D", "A", "C", "E", "D", "B", "F", "E", "A"],
    "date": pd.to_datetime(["2026-09-05", "2026-09-12", "2026-10-02", "2026-10-08", "2026-10-15", "2026-10-21",
                            "2026-11-03", "2026-11-09", "2026-11-14", "2026-11-28", "2026-12-04", "2026-12-06",
                            "2026-12-10", "2026-12-18"]),
})
commandes["mois"] = commandes["date"].dt.to_period("M")                     # mois de chaque commande
commandes["cohorte"] = commandes.groupby("client")["mois"].transform("min") # mois de la première commande
commandes["age"] = (commandes["mois"] - commandes["cohorte"]).apply(lambda d: d.n)   # mois écoulés depuis

actifs = (commandes
          .groupby(["cohorte", "age"])["client"].nunique()                  # clients distincts actifs
          .unstack(fill_value=0))                                           # âges en colonnes
taille = actifs[0]                                                          # effectif de chaque cohorte au mois 0
retention = actifs.div(taille, axis=0).round(2)                             # division ligne par ligne
print(actifs)
print(retention)
```

**Ce qu'il faut remarquer**

- `transform("min")` attribue à chaque commande le mois de la première commande de son client.
- La soustraction de deux périodes mensuelles donne un écart en mois, dont `.n` est la valeur entière.
- `div(..., axis=0)` divise chaque **ligne** par la taille de sa cohorte : on obtient des taux de rétention comparables entre cohortes.
