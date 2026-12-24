---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : une facture détaillée

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE clients (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT);
CREATE TABLE produits (id INTEGER PRIMARY KEY, nom TEXT, categorie TEXT, prix REAL);
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client_id INTEGER, date TEXT);
CREATE TABLE lignes (commande_id INTEGER, produit_id INTEGER, quantite INTEGER);
INSERT INTO clients VALUES (1,'Sara','Rabat'), (2,'Mehdi','Fès'), (3,'Ines','Rabat'), (4,'Karim','Agadir'), (5,'Salma','Casablanca'), (6,'Nadia','Marrakech');
INSERT INTO produits VALUES (1,'Huile d''argan','cosmétique',180), (2,'Dattes','épicerie',95), (3,'Thé vert','épicerie',45), (4,'Savon noir','cosmétique',25), (5,'Caftan brodé','textile',950);
INSERT INTO commandes VALUES (1,1,'2026-01-04'), (2,2,'2026-01-09'), (3,1,'2026-02-02'), (4,3,'2026-02-11'), (5,5,'2026-02-18'), (6,7,'2026-03-01'), (7,2,'2026-03-10');
INSERT INTO lignes VALUES (1,1,1), (1,3,2), (2,2,3), (3,4,4), (3,1,1), (4,2,1), (4,3,5), (5,1,2), (6,2,1), (7,4,2), (7,3,1);
""")

numero = 3                                                     # la commande dont on veut la facture
facture = pd.read_sql("""
SELECT pr.nom                     AS produit,                  -- le libellé vient de produits
       li.quantite,                                            -- la quantité vient de lignes
       pr.prix                    AS prix_unitaire,
       li.quantite * pr.prix      AS total_ligne               -- colonne calculée
FROM lignes AS li
JOIN produits AS pr ON pr.id = li.produit_id                  -- n lignes -> 1 produit : pas de duplication
WHERE li.commande_id = ?                                       -- paramètre : numéro de commande
ORDER BY total_ligne DESC
""", con, params=(numero,))

entete = con.execute("""
SELECT co.date, cl.nom, cl.ville
FROM commandes co
JOIN clients cl ON cl.id = co.client_id
WHERE co.id = ?
""", (numero,)).fetchone()                                     # une seule ligne attendue

print(f"Facture n° {numero} du {entete[0]} : {entete[1]} ({entete[2]})")
print(facture.to_string(index=False))
print(f"Total : {facture['total_ligne'].sum():.2f} MAD")
```

**Ce qu'il faut remarquer**

- Deux requêtes distinctes, chacune à sa **granularité** : l'en-tête (une ligne par commande) et le détail (une ligne par produit). Les mélanger dans une seule requête répéterait l'en-tête sur chaque ligne.
- Le numéro de commande est passé en paramètre dans les deux requêtes.

## Programme 2 : un contrôle d'intégrité référentielle

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE clients (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT);
CREATE TABLE produits (id INTEGER PRIMARY KEY, nom TEXT, categorie TEXT, prix REAL);
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client_id INTEGER, date TEXT);
CREATE TABLE lignes (commande_id INTEGER, produit_id INTEGER, quantite INTEGER);
INSERT INTO clients VALUES (1,'Sara','Rabat'), (2,'Mehdi','Fès'), (3,'Ines','Rabat'), (4,'Karim','Agadir'), (5,'Salma','Casablanca'), (6,'Nadia','Marrakech');
INSERT INTO produits VALUES (1,'Huile d''argan','cosmétique',180), (2,'Dattes','épicerie',95), (3,'Thé vert','épicerie',45), (4,'Savon noir','cosmétique',25), (5,'Caftan brodé','textile',950);
INSERT INTO commandes VALUES (1,1,'2026-01-04'), (2,2,'2026-01-09'), (3,1,'2026-02-02'), (4,3,'2026-02-11'), (5,5,'2026-02-18'), (6,7,'2026-03-01'), (7,2,'2026-03-10');
INSERT INTO lignes VALUES (1,1,1), (1,3,2), (2,2,3), (3,4,4), (3,1,1), (4,2,1), (4,3,5), (5,1,2), (6,2,1), (7,4,2), (7,3,1);
""")


def controler_integrite(con):
    """Renvoie un dictionnaire {nom du contrôle: liste des identifiants en défaut}."""
    controles = {
        # commandes dont le client n'existe pas (anti-jointure LEFT JOIN + IS NULL)
        "commandes_orphelines": """
            SELECT co.id FROM commandes co
            LEFT JOIN clients cl ON cl.id = co.client_id
            WHERE cl.id IS NULL""",
        # lignes qui référencent un produit inexistant (NOT EXISTS)
        "lignes_sans_produit": """
            SELECT li.commande_id FROM lignes li
            WHERE NOT EXISTS (SELECT 1 FROM produits pr WHERE pr.id = li.produit_id)""",
        # commandes vides : aucune ligne
        "commandes_vides": """
            SELECT co.id FROM commandes co
            WHERE NOT EXISTS (SELECT 1 FROM lignes li WHERE li.commande_id = co.id)""",
    }
    return {nom: [ligne[0] for ligne in con.execute(sql)] for nom, sql in controles.items()}


for nom, defauts in controler_integrite(con).items():
    statut = "OK" if not defauts else f"{len(defauts)} défaut(s) : {defauts}"
    print(f"{nom:<22} {statut}")
```

**Ce qu'il faut remarquer**

- Chaque contrôle est une requête qui renvoie les identifiants **en défaut** : une liste vide signifie « contrôle réussi ».
- Les contrôles sont rangés dans un dictionnaire : en ajouter un ne demande qu'une entrée.
- Dans une base de production, des **contraintes de clé étrangère** (`FOREIGN KEY ... REFERENCES`) empêcheraient ces défauts à la source. Avec SQLite, elles doivent être activées par `PRAGMA foreign_keys = ON`.
