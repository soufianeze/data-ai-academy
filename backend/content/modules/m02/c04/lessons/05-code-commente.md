---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : normaliser un export plat jusqu'en 3FN

```python-run
import sqlite3
import pandas as pd

export = pd.DataFrame({                                              # un export tableur typique
    "num_facture": [101, 101, 102, 103, 103, 103],
    "date": ["2026-04-02", "2026-04-02", "2026-04-03", "2026-04-05", "2026-04-05", "2026-04-05"],
    "client": ["Atlas SARL", "Atlas SARL", "Rif Distribution", "Atlas SARL", "Atlas SARL", "Atlas SARL"],
    "ville": ["Casablanca", "Casablanca", "Tanger", "Casablanca", "Casablanca", "Casablanca"],
    "article": ["Papier A4", "Stylos", "Papier A4", "Classeurs", "Stylos", "Agrafeuse"],
    "prix_unitaire": [45.0, 12.0, 45.0, 30.0, 12.0, 85.0],
    "quantite": [10, 50, 25, 8, 20, 2],
})

clients = export[["client", "ville"]].drop_duplicates().reset_index(drop=True)
clients.insert(0, "id", range(1, len(clients) + 1))                 # clé de substitution
articles = export[["article", "prix_unitaire"]].drop_duplicates().reset_index(drop=True)
articles.insert(0, "id", range(1, len(articles) + 1))
factures = (export[["num_facture", "date", "client"]].drop_duplicates()
            .merge(clients[["id", "client"]], on="client")             # remplace le nom par la clé
            .rename(columns={"num_facture": "id", "id": "client_id"})
            [["id", "date", "client_id"]])
lignes = (export.merge(articles[["id", "article"]], on="article")
          .rename(columns={"num_facture": "facture_id", "id": "article_id"})
          [["facture_id", "article_id", "quantite"]])                  # clé composée (facture, article)

con = sqlite3.connect(":memory:")
con.execute("PRAGMA foreign_keys = ON")
con.executescript("""
CREATE TABLE clients  (id INTEGER PRIMARY KEY, client TEXT NOT NULL, ville TEXT NOT NULL);
CREATE TABLE articles (id INTEGER PRIMARY KEY, article TEXT NOT NULL UNIQUE, prix_unitaire REAL NOT NULL);
CREATE TABLE factures (id INTEGER PRIMARY KEY, date TEXT NOT NULL, client_id INTEGER NOT NULL REFERENCES clients(id));
CREATE TABLE lignes   (facture_id INTEGER REFERENCES factures(id), article_id INTEGER REFERENCES articles(id),
                       quantite INTEGER NOT NULL CHECK (quantite > 0), PRIMARY KEY (facture_id, article_id));
""")
for nom, table in [("clients", clients), ("articles", articles), ("factures", factures), ("lignes", lignes)]:
    table.to_sql(nom, con, if_exists="append", index=False)          # append : garde nos contraintes

verif = pd.read_sql("""
SELECT f.id AS facture, c.client, SUM(l.quantite * a.prix_unitaire) AS total
FROM factures f JOIN clients c ON c.id = f.client_id
JOIN lignes l ON l.facture_id = f.id JOIN articles a ON a.id = l.article_id
GROUP BY f.id, c.client ORDER BY f.id
""", con)
print(verif)
print("Contrôle :", verif["total"].sum() == (export["prix_unitaire"] * export["quantite"]).sum())
```

**Ce qu'il faut remarquer**

- `if_exists="append"` insère dans les tables **créées par nous**, avec leurs contraintes ; sans lui, pandas créerait des tables sans clés.
- Le **contrôle final** recompose les totaux à partir du modèle normalisé et les compare à l'export : aucune information n'a été perdue.
- Hypothèse forte : un article a un seul prix. Si les prix changent dans le temps, le prix payé doit être stocké dans `lignes` (c'est alors un fait de la vente, et non un attribut de l'article).

## Programme 2 : un entrepôt en étoile en SQL

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.execute("PRAGMA foreign_keys = ON")
con.executescript("""
-- dimensions : contexte descriptif, une ligne par membre
CREATE TABLE dim_date (
    date_id     INTEGER PRIMARY KEY,          -- AAAAMMJJ
    date        TEXT NOT NULL,
    mois        INTEGER NOT NULL,
    trimestre   INTEGER NOT NULL,
    jour_semaine TEXT NOT NULL
);
CREATE TABLE dim_produit (
    produit_id  INTEGER PRIMARY KEY,          -- clé de substitution
    nom         TEXT NOT NULL,
    categorie   TEXT NOT NULL,                -- dénormalisé : pas de table catégorie (étoile, pas flocon)
    rayon       TEXT NOT NULL
);
CREATE TABLE dim_magasin (magasin_id INTEGER PRIMARY KEY, ville TEXT NOT NULL, region TEXT NOT NULL);
-- faits : une ligne par produit vendu dans un ticket (grain), mesures numériques
CREATE TABLE fait_ventes (
    date_id    INTEGER NOT NULL REFERENCES dim_date(date_id),
    produit_id INTEGER NOT NULL REFERENCES dim_produit(produit_id),
    magasin_id INTEGER NOT NULL REFERENCES dim_magasin(magasin_id),
    quantite   INTEGER NOT NULL,
    montant    REAL NOT NULL
);
INSERT INTO dim_date VALUES (20260302, '2026-03-02', 3, 1, 'lundi'), (20260307, '2026-03-07', 3, 1, 'samedi'),
                            (20260404, '2026-04-04', 4, 2, 'samedi');
INSERT INTO dim_produit VALUES (1, 'Thé vert', 'thé', 'épicerie'), (2, 'Dattes', 'fruits secs', 'épicerie'),
                               (3, 'Savon noir', 'savon', 'hygiène');
INSERT INTO dim_magasin VALUES (1, 'Rabat', 'Rabat-Salé-Kénitra'), (2, 'Fès', 'Fès-Meknès');
INSERT INTO fait_ventes VALUES (20260302, 1, 1, 2, 90), (20260302, 3, 2, 4, 100), (20260307, 2, 1, 1, 95),
                               (20260307, 1, 2, 3, 135), (20260404, 2, 2, 2, 190), (20260404, 3, 1, 1, 25);
""")
print(pd.read_sql("""
SELECT d.jour_semaine, p.rayon, SUM(f.montant) AS ca       -- les attributs viennent des dimensions
FROM fait_ventes f
JOIN dim_date d    ON d.date_id = f.date_id
JOIN dim_produit p ON p.produit_id = f.produit_id
GROUP BY d.jour_semaine, p.rayon
ORDER BY ca DESC
""", con))
```

**Ce qu'il faut remarquer**

- Toutes les requêtes analytiques ont la même forme : la table de faits, une jointure par dimension utile, un `GROUP BY` sur des attributs de dimensions.
- La dimension date porte les attributs calendaires : plus besoin de fonctions de dates dans chaque requête.
- La table de faits ne contient que des clés et des mesures : c'est elle qui grossit (des milliards de lignes), les dimensions restent petites.
