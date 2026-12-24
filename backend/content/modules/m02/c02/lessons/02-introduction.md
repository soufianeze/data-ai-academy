---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi plusieurs tables ?

Imaginez une seule grande table de ventes qui répète, sur chaque ligne, le nom, la ville et le téléphone du client, ainsi que le nom, la catégorie et le prix du produit. Quand un client déménage, il faut modifier des centaines de lignes ; un oubli et la base se contredit. La solution relationnelle consiste à ranger **chaque information à un seul endroit** et à relier les tables par des **clés**.

Le schéma utilisé dans tout ce chapitre :

```
clients (id, nom, ville)
   ▲ 1
   │
   │ n
commandes (id, client_id → clients.id, date)
   ▲ 1
   │
   │ n
lignes (commande_id → commandes.id, produit_id → produits.id, quantite)
   │ n
   │
   ▼ 1
produits (id, nom, categorie, prix)
```

Un client passe **plusieurs** commandes (relation 1-n) ; une commande contient plusieurs lignes ; un produit apparaît dans plusieurs lignes. La table `lignes` réalise la relation **n-n** entre commandes et produits.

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
for table in ["clients", "produits", "commandes", "lignes"]:
    print(f"--- {table}")
    print(pd.read_sql(f"SELECT * FROM {table}", con).to_string(index=False))
```

## 2. INNER JOIN : les correspondances

`INNER JOIN` associe chaque ligne de la première table aux lignes de la seconde qui vérifient la **condition de jointure** (`ON`). Une ligne sans correspondance disparaît.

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
print(pd.read_sql("""
SELECT co.id AS commande, co.date, cl.nom, cl.ville
FROM commandes AS co
INNER JOIN clients AS cl ON cl.id = co.client_id
ORDER BY co.id
""", con))
```

Les **alias** (`co`, `cl`) raccourcissent l'écriture et lèvent l'ambiguïté quand deux tables ont une colonne de même nom (`id`, `nom`). La commande 6, dont le client n'existe pas, n'apparaît pas.

## 3. Les jointures externes : garder les lignes sans correspondance

| Jointure | Lignes conservées |
|---|---|
| `INNER JOIN` | uniquement les correspondances |
| `LEFT JOIN` | toutes les lignes de gauche ; `NULL` à droite si pas de correspondance |
| `RIGHT JOIN` | toutes les lignes de droite (équivaut à un LEFT JOIN en inversant les tables) |
| `FULL OUTER JOIN` | toutes les lignes des deux côtés |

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
print(pd.read_sql("""
SELECT cl.nom, co.id AS commande
FROM clients AS cl
LEFT JOIN commandes AS co ON co.client_id = cl.id
ORDER BY cl.id, co.id
""", con))
```

Karim et Nadia apparaissent avec une commande `NULL`. Le motif « LEFT JOIN puis `WHERE droite.id IS NULL` » est la façon classique de trouver les éléments **sans** correspondance (*anti-jointure*).

> [!NOTE]
> SQLite prend en charge `RIGHT JOIN` et `FULL OUTER JOIN` depuis sa version 3.39 (2022). PostgreSQL, SQL Server et Oracle les connaissent depuis longtemps ; MySQL n'a pas de `FULL OUTER JOIN` (on combine alors deux LEFT JOIN avec `UNION`).

## 4. Enchaîner les jointures

Pour connaître le chiffre d'affaires par client, il faut traverser les quatre tables : chaque `JOIN` ajoute une table au résultat intermédiaire.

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
print(pd.read_sql("""
SELECT cl.nom,
       COUNT(DISTINCT co.id)       AS nb_commandes,
       SUM(li.quantite * pr.prix)  AS ca
FROM clients AS cl
JOIN commandes AS co ON co.client_id = cl.id
JOIN lignes    AS li ON li.commande_id = co.id
JOIN produits  AS pr ON pr.id = li.produit_id
GROUP BY cl.id, cl.nom
ORDER BY ca DESC
""", con))
```

`JOIN` seul signifie `INNER JOIN`. On regroupe par `cl.id` (et non seulement par le nom) car deux clients peuvent porter le même nom.

## 5. Les deux pièges des jointures

**La duplication.** Après la jointure avec `lignes`, une commande de deux lignes apparaît deux fois. `COUNT(co.id)` compterait alors des lignes de commande, pas des commandes : d'où le `COUNT(DISTINCT co.id)`. Pire : additionner une colonne de la table commandes (des frais de port, par exemple) après la jointure la compterait plusieurs fois. Vérifiez toujours la granularité : « une ligne de mon résultat intermédiaire, c'est quoi ? ».

**La perte.** Un `INNER JOIN` fait disparaître silencieusement les lignes sans correspondance (commande orpheline, client sans commande). Comptez les lignes avant et après chaque jointure quand vous découvrez une base.

## 6. Les sous-requêtes

Une **sous-requête** est une requête placée à l'intérieur d'une autre.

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
# Dans WHERE, avec IN : les clients qui ont acheté un produit cosmétique
print(pd.read_sql("""
SELECT nom FROM clients
WHERE id IN (
    SELECT co.client_id
    FROM commandes co JOIN lignes li ON li.commande_id = co.id
    WHERE li.produit_id IN (SELECT id FROM produits WHERE categorie = 'cosmétique')
)
ORDER BY nom
""", con))

# Dans WHERE, avec une valeur unique : les produits plus chers que la moyenne
print(pd.read_sql("SELECT nom, prix FROM produits WHERE prix > (SELECT AVG(prix) FROM produits)", con))
```

Une sous-requête **corrélée** fait référence à la requête extérieure : elle est (logiquement) réévaluée pour chaque ligne.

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
print(pd.read_sql("""
SELECT nom
FROM produits AS p
WHERE NOT EXISTS (SELECT 1 FROM lignes AS l WHERE l.produit_id = p.id)
""", con))
```

`EXISTS` est vrai dès qu'une ligne correspond : c'est le test d'existence le plus efficace. Contrairement à `NOT IN`, `NOT EXISTS` reste correct si la sous-requête contient des `NULL` (un `NOT IN` sur une liste contenant `NULL` ne renvoie **rien**).

## 7. Sous-requête, CTE ou jointure ?

Ces trois outils expriment souvent la même chose. Préférez :

- la **jointure** quand vous avez besoin de colonnes des deux tables ;
- `EXISTS` / `NOT EXISTS` pour un simple test d'existence ;
- la **CTE** dès que la requête comporte plusieurs étapes, pour la lisibilité.

## À retenir

- Les données sont réparties en tables reliées par clés primaires et étrangères.
- `INNER JOIN` garde les correspondances ; `LEFT JOIN` garde toute la table de gauche.
- LEFT JOIN + `IS NULL` (ou `NOT EXISTS`) trouve les éléments sans correspondance.
- Une jointure 1-n duplique les lignes du côté « 1 » : comptez avec `COUNT(DISTINCT ...)`.
- `NOT EXISTS` est plus sûr que `NOT IN` en présence de `NULL`.
