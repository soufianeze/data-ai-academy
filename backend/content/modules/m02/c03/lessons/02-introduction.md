---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Le problème : garder le détail **et** l'agrégat

Avec `GROUP BY`, chaque groupe est réduit à une ligne : on perd le détail. Or beaucoup de questions demandent les deux à la fois : « le chiffre d'affaires de chaque vendeur **et** sa part dans son magasin », « chaque mois **et** le cumul depuis janvier », « chaque mois **et** l'évolution par rapport au mois précédent ».

Une **fonction de fenêtre** calcule une valeur sur un ensemble de lignes liées à la ligne courante (sa « fenêtre »), **sans regrouper** : chaque ligne d'origine est conservée.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (magasin TEXT, mois TEXT, ca REAL);
CREATE TABLE vendeurs (nom TEXT, magasin TEXT, ca REAL);
INSERT INTO ventes VALUES ('Rabat','2026-01',120), ('Rabat','2026-02',135), ('Rabat','2026-03',128), ('Rabat','2026-04',150), ('Rabat','2026-05',162), ('Rabat','2026-06',158);
INSERT INTO ventes VALUES ('Fès','2026-01',90), ('Fès','2026-02',88), ('Fès','2026-03',97), ('Fès','2026-04',105), ('Fès','2026-05',99), ('Fès','2026-06',112);
INSERT INTO ventes VALUES ('Agadir','2026-01',70), ('Agadir','2026-02',82), ('Agadir','2026-03',95), ('Agadir','2026-04',91), ('Agadir','2026-05',104), ('Agadir','2026-06',118);
INSERT INTO vendeurs VALUES ('Sara','Rabat',48), ('Mehdi','Rabat',52), ('Ines','Rabat',48), ('Karim','Fès',39), ('Salma','Fès',44), ('Adil','Agadir',41), ('Nadia','Agadir',41), ('Hamza','Agadir',35);
""")
print(pd.read_sql("SELECT magasin, SUM(ca) AS total FROM vendeurs GROUP BY magasin", con))
print(pd.read_sql("""
SELECT nom, magasin, ca,
       SUM(ca) OVER (PARTITION BY magasin) AS total_magasin
FROM vendeurs
ORDER BY magasin, nom
""", con))
```

## 2. La syntaxe OVER

```sql
fonction(...) OVER (
    PARTITION BY colonnes      -- découpe en groupes indépendants (facultatif)
    ORDER BY colonnes          -- ordonne les lignes dans chaque groupe (facultatif)
    ROWS BETWEEN ... AND ...   -- le cadre : quelles lignes autour de la ligne courante (facultatif)
)
```

- Sans `PARTITION BY`, la fenêtre est la table entière.
- Sans `ORDER BY`, toutes les lignes de la partition forment la fenêtre (utile pour un total ou une moyenne de groupe).
- Avec `ORDER BY` et une fonction d'agrégation, le cadre par défaut va **du début de la partition jusqu'à la ligne courante** : on obtient un cumul.

Les fonctions de fenêtre sont évaluées **après** `WHERE`, `GROUP BY` et `HAVING`, juste avant `ORDER BY`. On ne peut donc pas les utiliser dans un `WHERE` : il faut passer par une CTE.

## 3. Numéroter et classer

| Fonction | Égalités (48, 48) | Exemple de rangs |
|---|---|---|
| `ROW_NUMBER()` | numéros différents, ordre arbitraire si rien ne départage | 1, 2, 3, 4 |
| `RANK()` | même rang, puis un saut | 1, 2, 2, 4 |
| `DENSE_RANK()` | même rang, sans saut | 1, 2, 2, 3 |

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (magasin TEXT, mois TEXT, ca REAL);
CREATE TABLE vendeurs (nom TEXT, magasin TEXT, ca REAL);
INSERT INTO ventes VALUES ('Rabat','2026-01',120), ('Rabat','2026-02',135), ('Rabat','2026-03',128), ('Rabat','2026-04',150), ('Rabat','2026-05',162), ('Rabat','2026-06',158);
INSERT INTO ventes VALUES ('Fès','2026-01',90), ('Fès','2026-02',88), ('Fès','2026-03',97), ('Fès','2026-04',105), ('Fès','2026-05',99), ('Fès','2026-06',112);
INSERT INTO ventes VALUES ('Agadir','2026-01',70), ('Agadir','2026-02',82), ('Agadir','2026-03',95), ('Agadir','2026-04',91), ('Agadir','2026-05',104), ('Agadir','2026-06',118);
INSERT INTO vendeurs VALUES ('Sara','Rabat',48), ('Mehdi','Rabat',52), ('Ines','Rabat',48), ('Karim','Fès',39), ('Salma','Fès',44), ('Adil','Agadir',41), ('Nadia','Agadir',41), ('Hamza','Agadir',35);
""")
print(pd.read_sql("""
SELECT nom, ca,
       ROW_NUMBER() OVER (ORDER BY ca DESC, nom) AS row_number,
       RANK()       OVER (ORDER BY ca DESC)      AS rank,
       DENSE_RANK() OVER (ORDER BY ca DESC)      AS dense_rank
FROM vendeurs
ORDER BY ca DESC, nom
""", con))
```

Avec `ROW_NUMBER`, ajoutez toujours une colonne de départage (`nom`) dans le `ORDER BY` : sinon, deux exécutions peuvent donner des numéros différents aux lignes ex æquo.

## 4. PARTITION BY : un classement par groupe

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (magasin TEXT, mois TEXT, ca REAL);
CREATE TABLE vendeurs (nom TEXT, magasin TEXT, ca REAL);
INSERT INTO ventes VALUES ('Rabat','2026-01',120), ('Rabat','2026-02',135), ('Rabat','2026-03',128), ('Rabat','2026-04',150), ('Rabat','2026-05',162), ('Rabat','2026-06',158);
INSERT INTO ventes VALUES ('Fès','2026-01',90), ('Fès','2026-02',88), ('Fès','2026-03',97), ('Fès','2026-04',105), ('Fès','2026-05',99), ('Fès','2026-06',112);
INSERT INTO ventes VALUES ('Agadir','2026-01',70), ('Agadir','2026-02',82), ('Agadir','2026-03',95), ('Agadir','2026-04',91), ('Agadir','2026-05',104), ('Agadir','2026-06',118);
INSERT INTO vendeurs VALUES ('Sara','Rabat',48), ('Mehdi','Rabat',52), ('Ines','Rabat',48), ('Karim','Fès',39), ('Salma','Fès',44), ('Adil','Agadir',41), ('Nadia','Agadir',41), ('Hamza','Agadir',35);
""")
print(pd.read_sql("""
SELECT magasin, nom, ca,
       RANK() OVER (PARTITION BY magasin ORDER BY ca DESC) AS rang_dans_magasin
FROM vendeurs
ORDER BY magasin, rang_dans_magasin
""", con))
```

Le classement repart à 1 dans chaque magasin. Pour obtenir le **meilleur vendeur de chaque magasin** (le « top 1 par groupe »), on filtre ce rang dans une CTE :

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (magasin TEXT, mois TEXT, ca REAL);
CREATE TABLE vendeurs (nom TEXT, magasin TEXT, ca REAL);
INSERT INTO ventes VALUES ('Rabat','2026-01',120), ('Rabat','2026-02',135), ('Rabat','2026-03',128), ('Rabat','2026-04',150), ('Rabat','2026-05',162), ('Rabat','2026-06',158);
INSERT INTO ventes VALUES ('Fès','2026-01',90), ('Fès','2026-02',88), ('Fès','2026-03',97), ('Fès','2026-04',105), ('Fès','2026-05',99), ('Fès','2026-06',112);
INSERT INTO ventes VALUES ('Agadir','2026-01',70), ('Agadir','2026-02',82), ('Agadir','2026-03',95), ('Agadir','2026-04',91), ('Agadir','2026-05',104), ('Agadir','2026-06',118);
INSERT INTO vendeurs VALUES ('Sara','Rabat',48), ('Mehdi','Rabat',52), ('Ines','Rabat',48), ('Karim','Fès',39), ('Salma','Fès',44), ('Adil','Agadir',41), ('Nadia','Agadir',41), ('Hamza','Agadir',35);
""")
print(pd.read_sql("""
WITH classes AS (
    SELECT magasin, nom, ca,
           ROW_NUMBER() OVER (PARTITION BY magasin ORDER BY ca DESC, nom) AS rn
    FROM vendeurs
)
SELECT magasin, nom, ca FROM classes WHERE rn = 1 ORDER BY magasin
""", con))
```

## 5. Cumuls et moyennes mobiles

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (magasin TEXT, mois TEXT, ca REAL);
CREATE TABLE vendeurs (nom TEXT, magasin TEXT, ca REAL);
INSERT INTO ventes VALUES ('Rabat','2026-01',120), ('Rabat','2026-02',135), ('Rabat','2026-03',128), ('Rabat','2026-04',150), ('Rabat','2026-05',162), ('Rabat','2026-06',158);
INSERT INTO ventes VALUES ('Fès','2026-01',90), ('Fès','2026-02',88), ('Fès','2026-03',97), ('Fès','2026-04',105), ('Fès','2026-05',99), ('Fès','2026-06',112);
INSERT INTO ventes VALUES ('Agadir','2026-01',70), ('Agadir','2026-02',82), ('Agadir','2026-03',95), ('Agadir','2026-04',91), ('Agadir','2026-05',104), ('Agadir','2026-06',118);
INSERT INTO vendeurs VALUES ('Sara','Rabat',48), ('Mehdi','Rabat',52), ('Ines','Rabat',48), ('Karim','Fès',39), ('Salma','Fès',44), ('Adil','Agadir',41), ('Nadia','Agadir',41), ('Hamza','Agadir',35);
""")
print(pd.read_sql("""
SELECT magasin, mois, ca,
       SUM(ca) OVER (PARTITION BY magasin ORDER BY mois) AS cumul,
       ROUND(AVG(ca) OVER (PARTITION BY magasin ORDER BY mois
                           ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 1) AS moyenne_mobile_3
FROM ventes
WHERE magasin = 'Agadir'
ORDER BY mois
""", con))
```

Le **cadre** `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` contient la ligne courante et les deux précédentes. Autres bornes possibles : `UNBOUNDED PRECEDING` (début de la partition), `n FOLLOWING`, `UNBOUNDED FOLLOWING`. Les deux premiers mois ont une moyenne sur moins de trois valeurs : à vous de décider s'il faut les afficher.

## 6. LAG et LEAD : regarder la ligne d'avant ou d'après

`LAG(colonne, n)` renvoie la valeur `n` lignes **avant** dans l'ordre de la fenêtre (1 par défaut) ; `LEAD` regarde **après**. Pour la première ligne, `LAG` renvoie `NULL` (ou la valeur par défaut fournie en troisième argument).

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (magasin TEXT, mois TEXT, ca REAL);
CREATE TABLE vendeurs (nom TEXT, magasin TEXT, ca REAL);
INSERT INTO ventes VALUES ('Rabat','2026-01',120), ('Rabat','2026-02',135), ('Rabat','2026-03',128), ('Rabat','2026-04',150), ('Rabat','2026-05',162), ('Rabat','2026-06',158);
INSERT INTO ventes VALUES ('Fès','2026-01',90), ('Fès','2026-02',88), ('Fès','2026-03',97), ('Fès','2026-04',105), ('Fès','2026-05',99), ('Fès','2026-06',112);
INSERT INTO ventes VALUES ('Agadir','2026-01',70), ('Agadir','2026-02',82), ('Agadir','2026-03',95), ('Agadir','2026-04',91), ('Agadir','2026-05',104), ('Agadir','2026-06',118);
INSERT INTO vendeurs VALUES ('Sara','Rabat',48), ('Mehdi','Rabat',52), ('Ines','Rabat',48), ('Karim','Fès',39), ('Salma','Fès',44), ('Adil','Agadir',41), ('Nadia','Agadir',41), ('Hamza','Agadir',35);
""")
print(pd.read_sql("""
SELECT magasin, mois, ca,
       LAG(ca) OVER (PARTITION BY magasin ORDER BY mois)  AS mois_precedent,
       ROUND(100.0 * (ca - LAG(ca) OVER (PARTITION BY magasin ORDER BY mois))
             / LAG(ca) OVER (PARTITION BY magasin ORDER BY mois), 1) AS evolution_pct,
       LEAD(ca) OVER (PARTITION BY magasin ORDER BY mois) AS mois_suivant
FROM ventes
WHERE magasin = 'Rabat'
ORDER BY mois
""", con))
```

Quand une même fenêtre est répétée, SQLite et PostgreSQL permettent de la nommer : `... OVER w ... WINDOW w AS (PARTITION BY magasin ORDER BY mois)`.

## 7. Autres fonctions utiles

- `FIRST_VALUE(col)` et `LAST_VALUE(col)` : la première et la dernière valeur de la fenêtre (attention au cadre par défaut pour `LAST_VALUE`).
- `NTILE(4)` : répartit les lignes en 4 groupes de tailles égales (quartiles).
- `PERCENT_RANK()` et `CUME_DIST()` : le rang relatif, entre 0 et 1.

## À retenir

- Une fonction de fenêtre calcule sur un ensemble de lignes **sans les regrouper**.
- `PARTITION BY` découpe en groupes, `ORDER BY` ordonne, `ROWS BETWEEN` délimite le cadre.
- `ROW_NUMBER`, `RANK` et `DENSE_RANK` diffèrent par le traitement des égalités.
- Le « top N par groupe » s'écrit avec `ROW_NUMBER` dans une CTE, puis un filtre.
- `SUM(...) OVER (ORDER BY ...)` donne un cumul ; `LAG` compare à la ligne précédente.
- Les fonctions de fenêtre ne s'utilisent pas dans `WHERE` : filtrez dans la requête extérieure.
