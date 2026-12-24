---
title: Explications et exemples concrets
kind: explications
duration: 30
---

Les exemples ci-dessous reproduisent en Python ce que fait Power BI, pour que vous compreniez la logique avant de cliquer.

## Passer d'un tableau plat à un modèle en étoile

Un export Excel typique répète les informations à chaque ligne :

```python-run
import pandas as pd

plat = pd.DataFrame({
    "date": pd.to_datetime(["2025-01-03", "2025-01-03", "2025-01-04", "2025-02-10", "2025-02-11"]),
    "pharmacie": ["Agdal", "Maârif", "Agdal", "Guéliz", "Maârif"],
    "ville": ["Rabat", "Casablanca", "Rabat", "Marrakech", "Casablanca"],
    "produit": ["Doliprane", "Crème solaire", "Crème solaire", "Doliprane", "Vitamine C"],
    "categorie": ["Médicaments", "Cosmétiques", "Cosmétiques", "Médicaments", "Compléments"],
    "quantite": [12, 3, 5, 8, 4],
    "prix": [18.5, 129.0, 129.0, 18.5, 75.0],
})

dim_pharmacie = plat[["pharmacie", "ville"]].drop_duplicates().reset_index(drop=True)
dim_pharmacie["id_pharmacie"] = dim_pharmacie.index + 1
dim_produit = plat[["produit", "categorie", "prix"]].drop_duplicates().reset_index(drop=True)
dim_produit["id_produit"] = dim_produit.index + 1

jointure = plat.merge(dim_pharmacie, on=["pharmacie", "ville"]).merge(dim_produit, on=["produit", "categorie", "prix"])
jointure["montant"] = jointure["quantite"] * jointure["prix"]
faits = jointure[["date", "id_pharmacie", "id_produit", "quantite", "montant"]]
print(dim_pharmacie, dim_produit, faits, sep="\n\n")
```

Chaque attribut n'est stocké **qu'une fois** dans sa dimension ; la table de faits ne contient que des clés et des nombres. Si une pharmacie change de ville, on modifie une seule ligne.

## La propagation des filtres

```python-run
import pandas as pd

dim_produit = pd.DataFrame({"id_produit": [1, 2, 3], "categorie": ["Médicaments", "Cosmétiques", "Compléments"]})
faits = pd.DataFrame({"id_produit": [1, 2, 2, 1, 3], "montant": [222.0, 387.0, 645.0, 148.0, 300.0]})

# Sélectionner « Cosmétiques » dans un segment : le filtre suit la relation de la dimension vers les faits
ids = dim_produit.loc[dim_produit["categorie"] == "Cosmétiques", "id_produit"]
print("CA Cosmétiques :", faits.loc[faits["id_produit"].isin(ids), "montant"].sum())
```

C'est exactement ce que fait Power BI : le filtre posé sur `Produits[categorie]` sélectionne des clés, et seules les lignes de faits correspondantes sont agrégées.

## Une mesure recalculée dans chaque contexte

```python-run
import pandas as pd

ventes = pd.DataFrame({"categorie": ["Médicaments", "Cosmétiques", "Cosmétiques", "Médicaments", "Compléments"],
                       "ville": ["Rabat", "Casablanca", "Rabat", "Marrakech", "Casablanca"],
                       "montant": [222.0, 387.0, 645.0, 148.0, 300.0]})


def ca(donnees):                                   # la mesure CA = SUM(Ventes[montant])
    return donnees["montant"].sum()


total = ca(ventes)
matrice = ventes.groupby(["ville", "categorie"]).apply(ca, include_groups=False).unstack()   # le contexte : chaque cellule
print(matrice)
print()
part = ventes.groupby("categorie").apply(lambda d: ca(d) / total, include_groups=False)       # DIVIDE([CA], CALCULATE([CA], ALL(...)))
print(part.round(3))
```

La même définition `ca` donne un résultat différent dans chaque cellule : c'est le **contexte de filtre**. La part du CA utilise le total **sans filtre** au dénominateur, comme `ALL`.

## Les calculs de temps

```python-run
import pandas as pd

mensuel = pd.Series([100, 120, 90, 130, 110, 140, 105, 125, 95, 150, 115, 160],
                    index=pd.period_range("2024-01", periods=12, freq="M"))
mensuel = pd.concat([mensuel, (mensuel * 1.08).round().iloc[:6].set_axis(pd.period_range("2025-01", periods=6, freq="M"))])
df = mensuel.to_frame("ca")
df["annee"] = df.index.year
df["ca_cumul_annuel"] = df.groupby("annee")["ca"].cumsum()               # TOTALYTD
df["ca_n_1"] = df["ca"].shift(12)                                        # SAMEPERIODLASTYEAR
df["evolution"] = (df["ca"] / df["ca_n_1"] - 1).round(3)
print(df.tail(6))
```

`TOTALYTD` cumule depuis le 1er janvier de chaque année ; `SAMEPERIODLASTYEAR` va chercher la même période un an plus tôt. Ces fonctions exigent une **table de dates continue**.
