---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. pandas : des tableaux avec des étiquettes

NumPy manipule des tableaux de nombres **homogènes**, repérés par leur position. Les données réelles ressemblent plutôt à un tableur : des colonnes **nommées**, de types **différents** (texte, dates, nombres), des lignes **identifiées** et des valeurs manquantes. pandas, construit au-dessus de NumPy, apporte deux structures pour cela :

| Structure | Ce que c'est | Analogie |
|---|---|---|
| `Series` | une colonne : des valeurs d'un même type + un **index** (étiquettes des lignes) | une colonne de tableur |
| `DataFrame` | une table : plusieurs `Series` qui partagent le même index | une feuille de tableur |

```python-run
import pandas as pd

prix = pd.Series([45.0, 85.0, 25.0], index=["thé", "amlou", "savon"], name="prix")
print(prix)
print(prix["amlou"], prix.mean())

df = pd.DataFrame({
    "produit": ["thé", "amlou", "savon", "dattes"],
    "categorie": ["épicerie", "épicerie", "cosmétique", "fruits secs"],
    "prix": [45.0, 85.0, 25.0, 120.0],
    "stock": [12, 0, 40, 18],
})
print(df)
print(df.shape, list(df.columns))
print(df.dtypes)
```

## 2. Charger et inspecter

```python
df = pd.read_csv("ventes.csv", sep=";", decimal=",", parse_dates=["date"], encoding="utf-8")
df = pd.read_json("clients.json")
df = pd.read_excel("budget.xlsx", sheet_name="2026")   # nécessite le paquet openpyxl
```

Après tout chargement, ayez le réflexe de l'**inspection** :

| Méthode | Ce qu'elle montre |
|---|---|
| `df.head(n)` / `df.tail(n)` | les premières / dernières lignes |
| `df.shape` | (nombre de lignes, nombre de colonnes) |
| `df.info()` | types, valeurs non nulles, mémoire |
| `df.describe()` | statistiques des colonnes numériques |
| `df["col"].value_counts()` | effectifs de chaque valeur |
| `df.isna().sum()` | nombre de valeurs manquantes par colonne |

```python-run
import io
import pandas as pd

csv = io.StringIO("""date;magasin;produit;quantite;prix
2026-12-01;Rabat;Thé;12;45
2026-12-01;Fès;Amlou;5;85
2026-12-02;Rabat;Savon;30;25
2026-12-02;Agadir;Thé;;45
2026-12-03;Fès;Dattes;10;120
""")
ventes = pd.read_csv(csv, sep=";", parse_dates=["date"])
print(ventes.head(3))
ventes.info()
print(ventes.describe())
print(ventes["magasin"].value_counts())
print(ventes.isna().sum())
```

Remarquez que la quantité manquante a transformé la colonne `quantite` en `float64` : un entier NumPy ne sait pas représenter `NaN`.

## 3. Sélectionner

| Syntaxe | Sélectionne |
|---|---|
| `df["col"]` | une colonne (une `Series`) |
| `df[["a", "b"]]` | plusieurs colonnes (un `DataFrame`) |
| `df.loc[lignes, colonnes]` | par **étiquettes** (index et noms de colonnes) ; les bornes de tranche sont **incluses** |
| `df.iloc[lignes, colonnes]` | par **positions** entières ; la borne de fin est exclue, comme en Python |
| `df[masque]` | les lignes où le masque booléen vaut `True` |

```python-run
import pandas as pd

df = pd.DataFrame({
    "produit": ["thé", "amlou", "savon", "dattes", "ghassoul"],
    "categorie": ["épicerie", "épicerie", "cosmétique", "fruits secs", "cosmétique"],
    "prix": [45.0, 85.0, 25.0, 120.0, 30.0],
    "stock": [12, 0, 40, 18, 25],
}).set_index("produit")

print(df.loc["amlou", "prix"])
print(df.loc["savon":"ghassoul", ["prix", "stock"]])     # tranche par étiquettes, fin incluse
print(df.iloc[0:2, 1])                                    # positions, fin exclue
print(df[(df["prix"] < 50) & (df["stock"] > 20)])         # mêmes règles que les masques NumPy
print(df.query("categorie == 'cosmétique' and stock > 20"))
print(df[df["categorie"].isin(["épicerie", "fruits secs"])])
```

> [!WARNING]
> Pour **modifier** des lignes filtrées, utilisez `df.loc[masque, "colonne"] = valeur`. Écrire `df[masque]["colonne"] = valeur` modifie une copie temporaire et pandas affiche un avertissement `SettingWithCopyWarning` (ou ne modifie rien).

## 4. Créer et transformer des colonnes

Les opérations sur colonnes sont vectorisées, comme avec NumPy.

```python-run
import pandas as pd

df = pd.DataFrame({"client": [" sara ALAMI", "Mehdi  bennani", "ines tazi"],
                   "date_commande": ["2026-11-28", "2026-12-03", "2026-12-15"],
                   "montant_ht": [1200.0, 480.0, 950.0]})

df["montant_ttc"] = df["montant_ht"] * 1.2
df["client"] = df["client"].str.strip().str.title().str.replace(r"\s+", " ", regex=True)
df["date_commande"] = pd.to_datetime(df["date_commande"])
df["mois"] = df["date_commande"].dt.month
df["jour_semaine"] = df["date_commande"].dt.day_name()
df["taille"] = pd.cut(df["montant_ht"], bins=[0, 500, 1000, float("inf")], labels=["petite", "moyenne", "grande"])
df = df.assign(remise=lambda d: (d["montant_ht"] >= 900) * 0.05)
print(df)
```

- `.str` donne accès aux méthodes de texte, appliquées à toute la colonne.
- `.dt` donne accès aux composantes des dates (année, mois, jour, jour de la semaine…).
- `pd.cut` découpe une variable numérique en classes.
- `apply` applique une fonction Python ligne par ligne ou valeur par valeur ; c'est souple mais plus lent : préférez les opérations vectorisées quand elles existent.

## 5. Agréger avec `groupby`

`groupby` suit le schéma **séparer – appliquer – combiner** (*split-apply-combine*) : on sépare les lignes en groupes selon une ou plusieurs colonnes, on applique une agrégation à chaque groupe, puis pandas combine les résultats dans une nouvelle table.

```python-run
import pandas as pd

ventes = pd.DataFrame({
    "magasin": ["Rabat", "Fès", "Rabat", "Agadir", "Fès", "Rabat"],
    "categorie": ["épicerie", "épicerie", "cosmétique", "épicerie", "cosmétique", "épicerie"],
    "montant": [540, 425, 750, 405, 300, 960],
})
print(ventes.groupby("magasin")["montant"].sum())
print(ventes.groupby("magasin").agg(ca=("montant", "sum"), tickets=("montant", "size"),
                                    panier_moyen=("montant", "mean")))
print(ventes.groupby(["magasin", "categorie"])["montant"].sum().reset_index())
print(ventes.pivot_table(index="magasin", columns="categorie", values="montant",
                         aggfunc="sum", fill_value=0, margins=True, margins_name="Total"))
```

Vous avez écrit ce motif à la main au chapitre 1 avec `dico.get(cle, 0) + valeur` : `groupby` le fait en une ligne, pour des millions de lignes.

## 6. Combiner des tables

```python-run
import pandas as pd

commandes = pd.DataFrame({"id_commande": [1, 2, 3, 4], "id_client": [10, 11, 10, 13], "montant": [300, 120, 450, 80]})
clients = pd.DataFrame({"id_client": [10, 11, 12], "nom": ["Sara", "Mehdi", "Ines"], "ville": ["Rabat", "Fès", "Agadir"]})

print(commandes.merge(clients, on="id_client", how="inner"))    # seulement les correspondances
print(commandes.merge(clients, on="id_client", how="left"))     # toutes les commandes
print(pd.concat([clients, pd.DataFrame({"id_client": [13], "nom": ["Karim"], "ville": ["Tanger"]})],
                ignore_index=True))
```

| `how` | Lignes conservées |
|---|---|
| `"inner"` | seulement les clés présentes dans les deux tables |
| `"left"` | toutes les lignes de la table de gauche (NaN si pas de correspondance) |
| `"right"` | toutes les lignes de la table de droite |
| `"outer"` | toutes les lignes des deux tables |

Vous retrouverez exactement ces notions avec les jointures SQL au module 2.

## À retenir

- Un `DataFrame` est un ensemble de colonnes (`Series`) partageant un index.
- Inspectez toujours après chargement : `head`, `info`, `describe`, `isna().sum()`.
- `loc` sélectionne par étiquettes (bornes incluses), `iloc` par positions (fin exclue).
- `groupby(...).agg(...)` agrège, `pivot_table` croise, `merge` joint, `concat` empile.
- Privilégiez les opérations vectorisées (`.str`, `.dt`, arithmétique sur colonnes) à `apply`.
