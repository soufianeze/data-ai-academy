---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée sur un cas concret. Exécutez les blocs, puis modifiez les modèles.

## Du besoin au modèle conceptuel

Le responsable d'une auto-école décrit son activité :

> « Chaque élève s'inscrit à une formule (permis B, accéléré, conduite accompagnée). Il réserve des leçons ; chaque leçon a lieu avec un moniteur et un véhicule. Un moniteur peut enseigner plusieurs formules. »

| Phrase | Élément du modèle |
|---|---|
| élève, formule, leçon, moniteur, véhicule | 5 entités |
| un élève s'inscrit à **une** formule ; une formule a **plusieurs** élèves | association 1-n → `eleves.formule_id` |
| un élève réserve **plusieurs** leçons | 1-n → `lecons.eleve_id` |
| une leçon a lieu avec **un** moniteur et **un** véhicule | deux 1-n → `lecons.moniteur_id`, `lecons.vehicule_id` |
| un moniteur enseigne **plusieurs** formules ; une formule a **plusieurs** moniteurs | n-n → table `moniteurs_formules` |

## Le modèle physique correspondant

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("PRAGMA foreign_keys = ON")
con.executescript("""
CREATE TABLE formules (id INTEGER PRIMARY KEY, nom TEXT NOT NULL UNIQUE, prix REAL NOT NULL CHECK (prix > 0));
CREATE TABLE moniteurs (id INTEGER PRIMARY KEY, nom TEXT NOT NULL);
CREATE TABLE vehicules (id INTEGER PRIMARY KEY, immatriculation TEXT NOT NULL UNIQUE, boite TEXT CHECK (boite IN ('manuelle', 'automatique')));
CREATE TABLE eleves (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, formule_id INTEGER NOT NULL REFERENCES formules(id));
CREATE TABLE lecons (
    id INTEGER PRIMARY KEY,
    eleve_id INTEGER NOT NULL REFERENCES eleves(id),
    moniteur_id INTEGER NOT NULL REFERENCES moniteurs(id),
    vehicule_id INTEGER NOT NULL REFERENCES vehicules(id),
    debut TEXT NOT NULL,
    duree_min INTEGER NOT NULL CHECK (duree_min IN (60, 90, 120))
);
CREATE TABLE moniteurs_formules (
    moniteur_id INTEGER REFERENCES moniteurs(id),
    formule_id INTEGER REFERENCES formules(id),
    PRIMARY KEY (moniteur_id, formule_id)
);
""")
for (table,) in con.execute("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"):
    cles = [f"{r[3]} -> {r[2]}.{r[4]}" for r in con.execute(f"PRAGMA foreign_key_list({table})")]
    print(f"{table:<20} clés étrangères : {cles or '-'}")
```

`PRAGMA foreign_key_list(table)` (propre à SQLite) liste les clés étrangères d'une table ; c'est ainsi que les tests de ce chapitre vérifient vos schémas. Ailleurs, on interroge `information_schema`.

## Repérer une clé candidate

```python-run
import pandas as pd

reservations = pd.DataFrame({
    "chambre": [101, 102, 101, 103, 101],
    "date": ["2026-07-01", "2026-07-01", "2026-07-02", "2026-07-02", "2026-07-03"],
    "client": ["Sara", "Mehdi", "Sara", "Ines", "Karim"],
})

def est_cle(df, colonnes):
    return bool(df[colonnes].notna().all().all() and not df.duplicated(subset=colonnes).any())

for colonnes in (["chambre"], ["date"], ["client"], ["chambre", "date"], ["client", "date"]):
    print(f"{str(colonnes):<22} clé candidate : {est_cle(reservations, colonnes)}")
```

Attention : un échantillon ne **prouve** pas qu'une combinaison est une clé (« client + date » est unique ici, mais un client peut réserver deux chambres le même jour). Seul le métier le confirme.

## Les anomalies d'une table non normalisée

```python-run
import pandas as pd

plat = pd.DataFrame({
    "commande": [1, 2, 3],
    "client": ["Sara", "Sara", "Mehdi"],
    "ville_client": ["Rabat", "Rabat", "Fès"],
    "montant": [320, 610, 85],
})
plat.loc[plat["commande"] == 2, "ville_client"] = "Casablanca"    # mise à jour partielle : Sara a déménagé
print(plat)
print("Villes de Sara :", plat.loc[plat["client"] == "Sara", "ville_client"].unique())
```

La base se contredit : où habite Sara ? Avec une table `clients` séparée, la ville n'existe qu'à un seul endroit et ce problème est impossible.

## Une première forme normale

```python-run
import pandas as pd

contacts = pd.DataFrame({"client": ["Sara", "Mehdi", "Ines"],
                         "telephones": ["0612345678, 0699001122", "0655443322", ""]})
long = (contacts.assign(telephone=contacts["telephones"].str.split(","))
                .explode("telephone")
                .assign(telephone=lambda d: d["telephone"].str.strip())
                .query("telephone != ''")[["client", "telephone"]])
print(long.to_string(index=False))
```

`str.split` puis `explode` transforment une liste dans une cellule en plusieurs lignes : une table `telephones(client_id, telephone)` en 1FN.

## Un schéma en étoile en pandas

```python-run
import pandas as pd

ventes = pd.DataFrame({
    "date": ["2026-03-01", "2026-03-01", "2026-03-02", "2026-03-02", "2026-03-03"],
    "magasin": ["Rabat", "Fès", "Rabat", "Rabat", "Fès"],
    "produit": ["Thé", "Thé", "Dattes", "Thé", "Savon"],
    "categorie": ["épicerie", "épicerie", "épicerie", "épicerie", "hygiène"],
    "quantite": [2, 1, 3, 1, 5],
    "montant": [90, 45, 285, 45, 125],
})
dim_produit = ventes[["produit", "categorie"]].drop_duplicates().reset_index(drop=True)
dim_produit.insert(0, "produit_id", range(1, len(dim_produit) + 1))          # clé de substitution
dim_magasin = ventes[["magasin"]].drop_duplicates().reset_index(drop=True)
dim_magasin.insert(0, "magasin_id", range(1, len(dim_magasin) + 1))
dates = pd.to_datetime(ventes["date"].drop_duplicates())
dim_date = pd.DataFrame({"date_id": dates.dt.strftime("%Y%m%d").astype(int), "date": dates.dt.date,
                         "jour_semaine": dates.dt.day_name(), "mois": dates.dt.month})
fait = (ventes.merge(dim_produit, on=["produit", "categorie"]).merge(dim_magasin, on="magasin")
              .assign(date_id=lambda d: pd.to_datetime(d["date"]).dt.strftime("%Y%m%d").astype(int))
              [["date_id", "magasin_id", "produit_id", "quantite", "montant"]])
print(dim_produit, dim_magasin, dim_date, fait, sep="\n\n")
```

La dimension date utilise une clé « intelligente » `AAAAMMJJ`, une convention répandue qui rend les faits lisibles et triables. Les attributs calendaires (jour de la semaine, mois) sont calculés une fois pour toutes dans la dimension.
