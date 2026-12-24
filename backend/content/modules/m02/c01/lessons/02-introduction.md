---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Pourquoi une base de données ?

Un fichier CSV convient pour une analyse ponctuelle. Dès que plusieurs personnes et applications lisent et écrivent les mêmes données, il faut un **système de gestion de base de données** (SGBD) qui garantit :

- la **cohérence** : types imposés, contraintes (une commande référence un client qui existe) ;
- l'**accès concurrent** : des milliers d'utilisateurs simultanés sans corruption ;
- la **performance** : des index permettent de retrouver une ligne parmi des milliards ;
- la **sécurité** : droits d'accès par utilisateur, journalisation.

Une base **relationnelle** range les données dans des **tables** : chaque ligne est un enregistrement, chaque colonne a un type. Une **clé primaire** identifie chaque ligne de façon unique ; une **clé étrangère** référence la clé primaire d'une autre table. Le langage pour interroger ces tables est le **SQL** (*Structured Query Language*), un langage **déclaratif** : on décrit le résultat voulu, le SGBD choisit comment l'obtenir.

## 2. SQL depuis Python avec SQLite

SQLite stocke une base entière dans un fichier (ou en mémoire). Il est inclus dans Python : idéal pour apprendre et pour les petites applications.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")            # une base temporaire, en mémoire
con.executescript("""
CREATE TABLE ventes (
    id INTEGER PRIMARY KEY,
    date TEXT NOT NULL,
    ville TEXT NOT NULL,
    categorie TEXT NOT NULL,
    quantite INTEGER NOT NULL,
    prix REAL NOT NULL
);
INSERT INTO ventes (date, ville, categorie, quantite, prix) VALUES
  ('2026-01-05', 'Rabat', 'épicerie', 3, 45.0),
  ('2026-01-07', 'Fès', 'cosmétique', 1, 180.0),
  ('2026-01-12', 'Rabat', 'cosmétique', 2, 95.0),
  ('2026-02-02', 'Casablanca', 'épicerie', 10, 12.5),
  ('2026-02-14', 'Fès', 'épicerie', 4, 45.0),
  ('2026-02-20', 'Casablanca', 'textile', 1, 350.0),
  ('2026-03-03', 'Rabat', 'textile', 2, 220.0),
  ('2026-03-09', 'Casablanca', 'cosmétique', 5, 60.0);
""")
print(pd.read_sql("SELECT * FROM ventes", con))
```

`pd.read_sql(requete, connexion)` exécute une requête et renvoie un DataFrame : c'est le pont entre le SQL et tout ce que vous savez faire avec pandas.

## 3. Anatomie d'un SELECT

```sql
SELECT   colonnes, expressions AS alias     -- 5. ce qu'on affiche
FROM     table                              -- 1. d'où viennent les lignes
WHERE    condition sur les lignes           -- 2. filtre les lignes
GROUP BY colonnes                           -- 3. forme des groupes
HAVING   condition sur les groupes          -- 4. filtre les groupes
ORDER BY colonnes                           -- 6. trie le résultat
LIMIT    n                                  -- 7. garde les n premières lignes
```

L'**ordre d'écriture** n'est pas l'**ordre d'exécution** (les numéros). C'est pourquoi on ne peut pas utiliser un alias du `SELECT` dans le `WHERE` : au moment du filtre, il n'existe pas encore.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (id INTEGER PRIMARY KEY, date TEXT, ville TEXT, categorie TEXT, quantite INTEGER, prix REAL);
INSERT INTO ventes (date, ville, categorie, quantite, prix) VALUES
  ('2026-01-05','Rabat','épicerie',3,45.0), ('2026-01-07','Fès','cosmétique',1,180.0),
  ('2026-01-12','Rabat','cosmétique',2,95.0), ('2026-02-02','Casablanca','épicerie',10,12.5),
  ('2026-02-14','Fès','épicerie',4,45.0), ('2026-02-20','Casablanca','textile',1,350.0),
  ('2026-03-03','Rabat','textile',2,220.0), ('2026-03-09','Casablanca','cosmétique',5,60.0);
""")
requete = """
SELECT date, ville, quantite * prix AS montant
FROM ventes
WHERE ville IN ('Rabat', 'Casablanca') AND date >= '2026-02-01'
ORDER BY montant DESC
LIMIT 3
"""
print(pd.read_sql(requete, con))
```

Opérateurs utiles dans `WHERE` : `=`, `<>`, `<`, `>=`, `BETWEEN a AND b`, `IN (...)`, `LIKE 'Ca%'` (motif, `%` = n'importe quelle suite de caractères), `IS NULL`, `AND`, `OR`, `NOT`.

## 4. Agréger : GROUP BY et HAVING

Les **fonctions d'agrégation** réduisent plusieurs lignes à une valeur : `COUNT(*)`, `COUNT(DISTINCT col)`, `SUM`, `AVG`, `MIN`, `MAX`. Avec `GROUP BY`, elles sont calculées **par groupe**.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (id INTEGER PRIMARY KEY, date TEXT, ville TEXT, categorie TEXT, quantite INTEGER, prix REAL);
INSERT INTO ventes (date, ville, categorie, quantite, prix) VALUES
  ('2026-01-05','Rabat','épicerie',3,45.0), ('2026-01-07','Fès','cosmétique',1,180.0),
  ('2026-01-12','Rabat','cosmétique',2,95.0), ('2026-02-02','Casablanca','épicerie',10,12.5),
  ('2026-02-14','Fès','épicerie',4,45.0), ('2026-02-20','Casablanca','textile',1,350.0),
  ('2026-03-03','Rabat','textile',2,220.0), ('2026-03-09','Casablanca','cosmétique',5,60.0);
""")
print(pd.read_sql("""
SELECT ville,
       COUNT(*)               AS nb_ventes,
       SUM(quantite * prix)   AS ca,
       ROUND(AVG(quantite * prix), 2) AS panier_moyen
FROM ventes
GROUP BY ville
HAVING SUM(quantite * prix) > 500
ORDER BY ca DESC
""", con))
```

Règle d'or : toute colonne du `SELECT` qui n'est pas dans une fonction d'agrégation doit figurer dans le `GROUP BY`. `WHERE` filtre les **lignes avant** le regroupement ; `HAVING` filtre les **groupes après**.

## 5. CASE WHEN : le « si » du SQL

```sql
CASE
    WHEN quantite * prix >= 300 THEN 'gros'
    WHEN quantite * prix >= 100 THEN 'moyen'
    ELSE 'petit'
END AS taille
```

Les conditions sont testées dans l'ordre ; la première vraie l'emporte. Combiné à `SUM`, `CASE` permet de « pivoter » : `SUM(CASE WHEN categorie = 'textile' THEN quantite * prix ELSE 0 END) AS ca_textile`.

## 6. Les CTE : nommer les étapes

Une **CTE** (*Common Table Expression*) est une sous-requête nommée, définie avec `WITH`, que la requête principale utilise comme une table. Elle découpe un calcul complexe en étapes lisibles, comme des variables intermédiaires en Python.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (id INTEGER PRIMARY KEY, date TEXT, ville TEXT, categorie TEXT, quantite INTEGER, prix REAL);
INSERT INTO ventes (date, ville, categorie, quantite, prix) VALUES
  ('2026-01-05','Rabat','épicerie',3,45.0), ('2026-01-07','Fès','cosmétique',1,180.0),
  ('2026-01-12','Rabat','cosmétique',2,95.0), ('2026-02-02','Casablanca','épicerie',10,12.5),
  ('2026-02-14','Fès','épicerie',4,45.0), ('2026-02-20','Casablanca','textile',1,350.0),
  ('2026-03-03','Rabat','textile',2,220.0), ('2026-03-09','Casablanca','cosmétique',5,60.0);
""")
print(pd.read_sql("""
WITH ca_ville AS (
    SELECT ville, SUM(quantite * prix) AS ca
    FROM ventes
    GROUP BY ville
),
total AS (
    SELECT SUM(ca) AS ca_total FROM ca_ville
)
SELECT ville, ca, ROUND(100.0 * ca / ca_total, 1) AS part_pct
FROM ca_ville, total
ORDER BY part_pct DESC
""", con))
```

## 7. Paramètres : ne jamais concaténer

Quand une valeur vient de l'extérieur (un formulaire, un fichier), on la passe en **paramètre** (`?`) au lieu de l'insérer dans le texte de la requête. Le SGBD la traite comme une donnée, jamais comme du code : c'est la protection contre l'**injection SQL**.

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE clients (nom TEXT, ville TEXT)")
con.executemany("INSERT INTO clients VALUES (?, ?)", [("Sara", "Rabat"), ("Mehdi", "Fès"), ("Ines", "Rabat")])

ville_saisie = "Rabat"
print(con.execute("SELECT nom FROM clients WHERE ville = ?", (ville_saisie,)).fetchall())

saisie_malveillante = "x' OR '1'='1"
print(con.execute("SELECT nom FROM clients WHERE ville = ?", (saisie_malveillante,)).fetchall())   # [] : rien ne fuit
```

Avec une concaténation (`f"... WHERE ville = '{saisie}'"`), la seconde saisie aurait renvoyé **tous** les clients.

## À retenir

- SQL est déclaratif ; l'ordre d'exécution est FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT.
- `WHERE` filtre les lignes, `HAVING` filtre les groupes.
- Toute colonne non agrégée du `SELECT` figure dans le `GROUP BY`.
- `CASE WHEN` exprime des conditions ; combiné à `SUM`, il pivote des données.
- Les CTE (`WITH`) nomment les étapes d'une requête complexe.
- Les valeurs externes passent toujours en paramètres (`?`), jamais par concaténation.
