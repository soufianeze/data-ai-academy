---
title: Explications et exemples concrets
kind: explications
duration: 50
---

Chaque notion est illustrée par une question métier, posée sur la même table de commandes. Exécutez les blocs, puis modifiez les requêtes.

## La table utilisée

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client TEXT, ville TEXT, canal TEXT, date TEXT, montant REAL, statut TEXT);
INSERT INTO commandes (client, ville, canal, date, montant, statut) VALUES
  ('Sara','Rabat','web','2026-01-04',320,'livrée'), ('Mehdi','Fès','boutique','2026-01-09',85,'livrée'),
  ('Ines','Rabat','web','2026-01-15',1250,'livrée'), ('Karim','Agadir','web','2026-01-21',40,'annulée'),
  ('Sara','Rabat','boutique','2026-02-02',610,'livrée'), ('Salma','Casablanca','web','2026-02-11',95,'retournée'),
  ('Mehdi','Fès','web','2026-02-18',430,'livrée'), ('Adil','Casablanca','boutique','2026-02-25',2100,'livrée'),
  ('Ines','Rabat','web','2026-03-03',150,'livrée'), ('Nadia','Marrakech','web','2026-03-10',780,'livrée'),
  ('Sara','Rabat','web','2026-03-17',NULL,'en cours'), ('Adil','Casablanca','web','2026-03-24',560,'livrée');
""")
print(pd.read_sql("SELECT * FROM commandes", con))
```

## « Quelles commandes web livrées dépassent 300 MAD ? »

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client TEXT, ville TEXT, canal TEXT, date TEXT, montant REAL, statut TEXT);
INSERT INTO commandes (client, ville, canal, date, montant, statut) VALUES
  ('Sara','Rabat','web','2026-01-04',320,'livrée'), ('Mehdi','Fès','boutique','2026-01-09',85,'livrée'),
  ('Ines','Rabat','web','2026-01-15',1250,'livrée'), ('Karim','Agadir','web','2026-01-21',40,'annulée'),
  ('Sara','Rabat','boutique','2026-02-02',610,'livrée'), ('Salma','Casablanca','web','2026-02-11',95,'retournée'),
  ('Mehdi','Fès','web','2026-02-18',430,'livrée'), ('Adil','Casablanca','boutique','2026-02-25',2100,'livrée'),
  ('Ines','Rabat','web','2026-03-03',150,'livrée'), ('Nadia','Marrakech','web','2026-03-10',780,'livrée'),
  ('Sara','Rabat','web','2026-03-17',NULL,'en cours'), ('Adil','Casablanca','web','2026-03-24',560,'livrée');
""")
print(pd.read_sql("""
SELECT id, client, montant
FROM commandes
WHERE canal = 'web' AND statut = 'livrée' AND montant > 300
ORDER BY montant DESC
""", con))
```

## Le piège de NULL

`NULL` signifie « valeur inconnue ». Toute comparaison avec `NULL` donne « inconnu », jamais vrai : `montant = NULL` ne trouve rien, il faut écrire `montant IS NULL`. Les agrégats ignorent les `NULL`, sauf `COUNT(*)` qui compte les lignes.

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE commandes (id INTEGER PRIMARY KEY, montant REAL);
INSERT INTO commandes (montant) VALUES (320), (85), (NULL), (1250);
""")
print(con.execute("SELECT COUNT(*), COUNT(montant), AVG(montant) FROM commandes").fetchone())
print("= NULL  :", con.execute("SELECT COUNT(*) FROM commandes WHERE montant = NULL").fetchone())
print("IS NULL :", con.execute("SELECT COUNT(*) FROM commandes WHERE montant IS NULL").fetchone())
print("COALESCE :", con.execute("SELECT SUM(COALESCE(montant, 0)) FROM commandes").fetchone())
```

`AVG` divise par 3 et non par 4 : la commande sans montant n'est pas comptée. `COALESCE(x, valeur)` remplace un `NULL` par une valeur choisie.

## « Quel est le chiffre d'affaires par mois ? »

SQLite stocke les dates en texte ISO (`AAAA-MM-JJ`) : `substr(date, 1, 7)` extrait le mois, et `strftime('%Y-%m', date)` fait de même. (PostgreSQL : `date_trunc('month', date)`.)

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client TEXT, ville TEXT, canal TEXT, date TEXT, montant REAL, statut TEXT);
INSERT INTO commandes (client, ville, canal, date, montant, statut) VALUES
  ('Sara','Rabat','web','2026-01-04',320,'livrée'), ('Mehdi','Fès','boutique','2026-01-09',85,'livrée'),
  ('Ines','Rabat','web','2026-01-15',1250,'livrée'), ('Karim','Agadir','web','2026-01-21',40,'annulée'),
  ('Sara','Rabat','boutique','2026-02-02',610,'livrée'), ('Salma','Casablanca','web','2026-02-11',95,'retournée'),
  ('Mehdi','Fès','web','2026-02-18',430,'livrée'), ('Adil','Casablanca','boutique','2026-02-25',2100,'livrée'),
  ('Ines','Rabat','web','2026-03-03',150,'livrée'), ('Nadia','Marrakech','web','2026-03-10',780,'livrée'),
  ('Sara','Rabat','web','2026-03-17',NULL,'en cours'), ('Adil','Casablanca','web','2026-03-24',560,'livrée');
""")
print(pd.read_sql("""
SELECT strftime('%Y-%m', date) AS mois,
       COUNT(*) AS nb,
       SUM(montant) AS ca
FROM commandes
WHERE statut = 'livrée'
GROUP BY mois
ORDER BY mois
""", con))
```

SQLite accepte l'alias `mois` dans le `GROUP BY` ; d'autres SGBD exigent de répéter l'expression. Répéter l'expression fonctionne partout.

## « Quels clients ont commandé au moins deux fois ? »

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client TEXT, ville TEXT, canal TEXT, date TEXT, montant REAL, statut TEXT);
INSERT INTO commandes (client, ville, canal, date, montant, statut) VALUES
  ('Sara','Rabat','web','2026-01-04',320,'livrée'), ('Mehdi','Fès','boutique','2026-01-09',85,'livrée'),
  ('Ines','Rabat','web','2026-01-15',1250,'livrée'), ('Karim','Agadir','web','2026-01-21',40,'annulée'),
  ('Sara','Rabat','boutique','2026-02-02',610,'livrée'), ('Salma','Casablanca','web','2026-02-11',95,'retournée'),
  ('Mehdi','Fès','web','2026-02-18',430,'livrée'), ('Adil','Casablanca','boutique','2026-02-25',2100,'livrée'),
  ('Ines','Rabat','web','2026-03-03',150,'livrée'), ('Nadia','Marrakech','web','2026-03-10',780,'livrée'),
  ('Sara','Rabat','web','2026-03-17',NULL,'en cours'), ('Adil','Casablanca','web','2026-03-24',560,'livrée');
""")
print(pd.read_sql("""
SELECT client, COUNT(*) AS nb_commandes, SUM(montant) AS total
FROM commandes
WHERE statut = 'livrée'
GROUP BY client
HAVING COUNT(*) >= 2
ORDER BY total DESC
""", con))
```

## Pivoter avec CASE : « CA web et boutique par ville »

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client TEXT, ville TEXT, canal TEXT, date TEXT, montant REAL, statut TEXT);
INSERT INTO commandes (client, ville, canal, date, montant, statut) VALUES
  ('Sara','Rabat','web','2026-01-04',320,'livrée'), ('Mehdi','Fès','boutique','2026-01-09',85,'livrée'),
  ('Ines','Rabat','web','2026-01-15',1250,'livrée'), ('Karim','Agadir','web','2026-01-21',40,'annulée'),
  ('Sara','Rabat','boutique','2026-02-02',610,'livrée'), ('Salma','Casablanca','web','2026-02-11',95,'retournée'),
  ('Mehdi','Fès','web','2026-02-18',430,'livrée'), ('Adil','Casablanca','boutique','2026-02-25',2100,'livrée'),
  ('Ines','Rabat','web','2026-03-03',150,'livrée'), ('Nadia','Marrakech','web','2026-03-10',780,'livrée'),
  ('Sara','Rabat','web','2026-03-17',NULL,'en cours'), ('Adil','Casablanca','web','2026-03-24',560,'livrée');
""")
print(pd.read_sql("""
SELECT ville,
       SUM(CASE WHEN canal = 'web' THEN montant ELSE 0 END)      AS ca_web,
       SUM(CASE WHEN canal = 'boutique' THEN montant ELSE 0 END) AS ca_boutique,
       ROUND(100.0 * SUM(CASE WHEN statut IN ('annulée', 'retournée') THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct_perdues
FROM commandes
GROUP BY ville
ORDER BY ville
""", con))
```

## Une CTE pour comparer chaque client à la moyenne

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client TEXT, ville TEXT, canal TEXT, date TEXT, montant REAL, statut TEXT);
INSERT INTO commandes (client, ville, canal, date, montant, statut) VALUES
  ('Sara','Rabat','web','2026-01-04',320,'livrée'), ('Mehdi','Fès','boutique','2026-01-09',85,'livrée'),
  ('Ines','Rabat','web','2026-01-15',1250,'livrée'), ('Karim','Agadir','web','2026-01-21',40,'annulée'),
  ('Sara','Rabat','boutique','2026-02-02',610,'livrée'), ('Salma','Casablanca','web','2026-02-11',95,'retournée'),
  ('Mehdi','Fès','web','2026-02-18',430,'livrée'), ('Adil','Casablanca','boutique','2026-02-25',2100,'livrée'),
  ('Ines','Rabat','web','2026-03-03',150,'livrée'), ('Nadia','Marrakech','web','2026-03-10',780,'livrée'),
  ('Sara','Rabat','web','2026-03-17',NULL,'en cours'), ('Adil','Casablanca','web','2026-03-24',560,'livrée');
""")
print(pd.read_sql("""
WITH par_client AS (
    SELECT client, SUM(montant) AS total
    FROM commandes
    WHERE statut = 'livrée'
    GROUP BY client
),
moyenne AS (
    SELECT AVG(total) AS moy FROM par_client
)
SELECT client, total,
       ROUND(total - moy, 1) AS ecart_moyenne,
       CASE WHEN total >= moy THEN 'au-dessus' ELSE 'en dessous' END AS position
FROM par_client CROSS JOIN moyenne
ORDER BY total DESC
""", con))
```

La CTE `par_client` est une étape nommée ; `moyenne` réutilise la première. La requête finale se lit comme une phrase.
