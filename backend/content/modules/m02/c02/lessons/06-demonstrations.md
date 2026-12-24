---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le tableau croisé catégories × villes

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
SELECT cl.ville,
       SUM(CASE WHEN pr.categorie = 'cosmétique' THEN li.quantite * pr.prix ELSE 0 END) AS cosmetique,
       SUM(CASE WHEN pr.categorie = 'épicerie'   THEN li.quantite * pr.prix ELSE 0 END) AS epicerie,
       SUM(li.quantite * pr.prix) AS total
FROM clients cl
JOIN commandes co ON co.client_id = cl.id
JOIN lignes li    ON li.commande_id = co.id
JOIN produits pr  ON pr.id = li.produit_id
GROUP BY cl.ville
ORDER BY total DESC
""", con))
```

**Défi** : ajoutez une colonne avec le nombre de clients distincts par ville.

## Démonstration 2 : les produits achetés ensemble

Une **auto-jointure** joint une table à elle-même : ici, deux lignes de la même commande.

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
SELECT p1.nom AS produit_a, p2.nom AS produit_b, COUNT(*) AS nb_commandes
FROM lignes a
JOIN lignes b    ON b.commande_id = a.commande_id AND a.produit_id < b.produit_id
JOIN produits p1 ON p1.id = a.produit_id
JOIN produits p2 ON p2.id = b.produit_id
GROUP BY p1.nom, p2.nom
ORDER BY nb_commandes DESC, produit_a
""", con))
```

La condition `a.produit_id < b.produit_id` évite d'associer un produit à lui-même et de compter chaque paire deux fois. C'est le point de départ des systèmes de recommandation « souvent achetés ensemble ».

**Défi** : limitez l'analyse aux paires qui contiennent du thé vert.

## Démonstration 3 : UNION pour empiler des résultats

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
SELECT 'client sans commande' AS anomalie, nom AS element
FROM clients cl WHERE NOT EXISTS (SELECT 1 FROM commandes co WHERE co.client_id = cl.id)
UNION ALL
SELECT 'produit jamais vendu', nom
FROM produits pr WHERE NOT EXISTS (SELECT 1 FROM lignes li WHERE li.produit_id = pr.id)
UNION ALL
SELECT 'commande orpheline', 'commande ' || co.id
FROM commandes co WHERE NOT EXISTS (SELECT 1 FROM clients cl WHERE cl.id = co.client_id)
""", con))
```

`UNION ALL` empile des résultats qui ont le même nombre de colonnes ; `UNION` (sans ALL) supprime en plus les doublons, ce qui coûte un tri. `||` concatène des textes.

**Défi** : ajoutez une quatrième anomalie : les commandes de plus de 300 MAD.

## Démonstration 4 : IN contre EXISTS face aux NULL

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE produits (id INTEGER, nom TEXT);
CREATE TABLE ventes (produit_id INTEGER);
INSERT INTO produits VALUES (1, 'Thé'), (2, 'Dattes'), (3, 'Safran');
INSERT INTO ventes VALUES (1), (NULL);
""")
print("NOT IN     :", con.execute("SELECT nom FROM produits WHERE id NOT IN (SELECT produit_id FROM ventes)").fetchall())
print("NOT EXISTS :", con.execute("""SELECT nom FROM produits p
                                     WHERE NOT EXISTS (SELECT 1 FROM ventes v WHERE v.produit_id = p.id)""").fetchall())
```

Avec une valeur `NULL` dans la sous-requête, `NOT IN` ne peut jamais être vrai (on ne sait pas si 2 est « différent de NULL ») : il ne renvoie rien. `NOT EXISTS` renvoie correctement les dattes et le safran.

**Défi** : corrigez la version `NOT IN` en filtrant les `NULL` dans la sous-requête.
