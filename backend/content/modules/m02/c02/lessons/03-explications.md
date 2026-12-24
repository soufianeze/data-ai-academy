---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée par une question métier sur le schéma clients / commandes / lignes / produits. Exécutez les blocs, puis modifiez les requêtes.

## Visualiser une jointure ligne à ligne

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
SELECT li.commande_id, pr.nom AS produit, li.quantite, pr.prix, li.quantite * pr.prix AS montant
FROM lignes AS li
JOIN produits AS pr ON pr.id = li.produit_id
ORDER BY li.commande_id
""", con))
```

Chaque ligne de `lignes` trouve exactement un produit : le résultat garde ses 11 lignes. C'est une jointure **n-1**, sans risque de duplication.

## « Combien de lignes après chaque jointure ? »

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
etapes = {
    "commandes": "SELECT COUNT(*) FROM commandes",
    "commandes ⋈ clients (INNER)": "SELECT COUNT(*) FROM commandes co JOIN clients cl ON cl.id = co.client_id",
    "commandes ⟕ clients (LEFT)": "SELECT COUNT(*) FROM commandes co LEFT JOIN clients cl ON cl.id = co.client_id",
    "commandes ⋈ lignes": "SELECT COUNT(*) FROM commandes co JOIN lignes li ON li.commande_id = co.id",
}
for nom, requete in etapes.items():
    print(f"{nom:<32} {con.execute(requete).fetchone()[0]} lignes")
```

L'INNER JOIN perd la commande orpheline (6 au lieu de 7) ; la jointure avec les lignes en multiplie le nombre (11). Ce contrôle simple évite la plupart des erreurs d'analyse.

## Le piège de la duplication, chiffré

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
       COUNT(co.id)          AS faux_nb_commandes,
       COUNT(DISTINCT co.id) AS vrai_nb_commandes
FROM clients cl
JOIN commandes co ON co.client_id = cl.id
JOIN lignes li    ON li.commande_id = co.id
GROUP BY cl.id, cl.nom
ORDER BY cl.nom
""", con))
```

## Une jointure sur une CTE agrégée

Pour éviter la duplication, on peut aussi **agréger avant de joindre** : on calcule le montant de chaque commande dans une CTE (une ligne par commande), puis on la joint aux clients.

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
WITH montants AS (
    SELECT li.commande_id, SUM(li.quantite * pr.prix) AS montant
    FROM lignes li JOIN produits pr ON pr.id = li.produit_id
    GROUP BY li.commande_id
)
SELECT cl.nom, COUNT(*) AS nb_commandes, SUM(m.montant) AS ca, ROUND(AVG(m.montant), 1) AS panier_moyen
FROM clients cl
JOIN commandes co ON co.client_id = cl.id
JOIN montants m   ON m.commande_id = co.id
GROUP BY cl.id, cl.nom
ORDER BY ca DESC
""", con))
```

## Tous les clients, même sans commande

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
WITH ca_client AS (
    SELECT co.client_id, SUM(li.quantite * pr.prix) AS ca
    FROM commandes co
    JOIN lignes li   ON li.commande_id = co.id
    JOIN produits pr ON pr.id = li.produit_id
    GROUP BY co.client_id
)
SELECT cl.nom, cl.ville, COALESCE(ca.ca, 0) AS ca
FROM clients cl
LEFT JOIN ca_client ca ON ca.client_id = cl.id
ORDER BY ca DESC, cl.nom
""", con))
```

Un rapport commercial doit souvent montrer **aussi** les clients inactifs : le LEFT JOIN depuis la table des clients les conserve, `COALESCE` remplace leur `NULL` par 0.

## Une condition dans ON ou dans WHERE ?

Avec un LEFT JOIN, la place d'une condition change le résultat.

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
dans_on = pd.read_sql("""
SELECT cl.nom, co.id AS commande_fevrier
FROM clients cl
LEFT JOIN commandes co ON co.client_id = cl.id AND co.date LIKE '2026-02%'
ORDER BY cl.id""", con)
dans_where = pd.read_sql("""
SELECT cl.nom, co.id AS commande_fevrier
FROM clients cl
LEFT JOIN commandes co ON co.client_id = cl.id
WHERE co.date LIKE '2026-02%'
ORDER BY cl.id""", con)
print(dans_on, dans_where, sep="\n\n")
```

Dans `ON`, la condition restreint les commandes **jointes** : tous les clients restent. Dans `WHERE`, elle filtre le **résultat** : les clients sans commande de février disparaissent, et le LEFT JOIN se comporte comme un INNER JOIN.

## Sous-requête corrélée : la plus grosse commande de chaque client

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
WITH montants AS (
    SELECT co.id, co.client_id, SUM(li.quantite * pr.prix) AS montant
    FROM commandes co
    JOIN lignes li   ON li.commande_id = co.id
    JOIN produits pr ON pr.id = li.produit_id
    GROUP BY co.id, co.client_id
)
SELECT cl.nom, m.id AS commande, m.montant
FROM montants m
JOIN clients cl ON cl.id = m.client_id
WHERE m.montant = (SELECT MAX(m2.montant) FROM montants m2 WHERE m2.client_id = m.client_id)
ORDER BY cl.nom
""", con))
```

La sous-requête dépend de `m.client_id`, la ligne en cours : elle renvoie le maximum **de ce client**. Vous verrez au chapitre suivant une écriture plus efficace avec les fonctions de fenêtre.
