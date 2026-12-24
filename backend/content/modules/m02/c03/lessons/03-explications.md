---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée par une question métier. Exécutez les blocs, puis modifiez les fenêtres.

## « Quelle part chaque vendeur représente-t-il dans son magasin ? »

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
       ROUND(100.0 * ca / SUM(ca) OVER (PARTITION BY magasin), 1) AS part_magasin_pct,
       ROUND(100.0 * ca / SUM(ca) OVER (), 1)                     AS part_reseau_pct
FROM vendeurs
ORDER BY magasin, ca DESC
""", con))
```

`OVER ()` (fenêtre vide) désigne toute la table : on obtient la part dans le réseau sur la même ligne que la part dans le magasin. Sans fonction de fenêtre, il faudrait deux sous-requêtes.

## « Quels vendeurs sont au-dessus de la moyenne de leur magasin ? »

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
WITH avec_moyenne AS (
    SELECT magasin, nom, ca,
           AVG(ca) OVER (PARTITION BY magasin) AS moyenne_magasin
    FROM vendeurs
)
SELECT magasin, nom, ca, ROUND(moyenne_magasin, 1) AS moyenne_magasin
FROM avec_moyenne
WHERE ca > moyenne_magasin
ORDER BY magasin
""", con))
```

La fonction de fenêtre est calculée dans la CTE ; le filtre est appliqué dans la requête extérieure. Écrire `WHERE ca > AVG(ca) OVER (...)` provoquerait une erreur.

## Les égalités, au cas par cas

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
       ROW_NUMBER() OVER w AS row_number,
       RANK()       OVER w AS rank,
       DENSE_RANK() OVER w AS dense_rank
FROM vendeurs
WINDOW w AS (PARTITION BY magasin ORDER BY ca DESC)
ORDER BY magasin, ca DESC
""", con))
```

À Agadir, Adil et Nadia sont à égalité. Si l'on veut récompenser « le » meilleur vendeur, `ROW_NUMBER` en choisit un arbitrairement ; `RANK` les garde tous les deux. Le choix est **métier**, pas technique.

## « Quel est le cumul du chiffre d'affaires depuis janvier ? »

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
       SUM(ca) OVER (PARTITION BY magasin ORDER BY mois) AS cumul_annee,
       ROUND(100.0 * SUM(ca) OVER (PARTITION BY magasin ORDER BY mois)
             / SUM(ca) OVER (PARTITION BY magasin), 1)   AS pct_du_semestre
FROM ventes
WHERE magasin IN ('Rabat', 'Fès')
ORDER BY magasin, mois
""", con))
```

## ROWS ou RANGE ?

Le cadre peut se compter en lignes (`ROWS`) ou en valeurs (`RANGE`). Par défaut, avec un `ORDER BY`, le cadre est `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` : les lignes **ex æquo** sur la clé de tri sont incluses ensemble.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE t (jour TEXT, montant REAL);
INSERT INTO t VALUES ('lun', 10), ('mar', 20), ('mar', 5), ('mer', 30);
""")
print(pd.read_sql("""
SELECT jour, montant,
       SUM(montant) OVER (ORDER BY CASE jour WHEN 'lun' THEN 1 WHEN 'mar' THEN 2 ELSE 3 END) AS cumul_range,
       SUM(montant) OVER (ORDER BY CASE jour WHEN 'lun' THEN 1 WHEN 'mar' THEN 2 ELSE 3 END
                          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cumul_rows
FROM t
""", con))
```

Avec `RANGE`, les deux lignes du mardi affichent le même cumul (35) ; avec `ROWS`, le cumul progresse ligne par ligne. Pour un cumul « ligne à ligne », précisez `ROWS`, avec une clé de tri unique.

## « Combien de mois consécutifs de hausse ? »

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
WITH evolutions AS (
    SELECT magasin, mois, ca,
           ca > LAG(ca) OVER (PARTITION BY magasin ORDER BY mois) AS hausse
    FROM ventes
)
SELECT magasin,
       SUM(CASE WHEN hausse = 1 THEN 1 ELSE 0 END) AS mois_en_hausse,
       SUM(CASE WHEN hausse = 0 THEN 1 ELSE 0 END) AS mois_en_baisse
FROM evolutions
GROUP BY magasin
ORDER BY mois_en_hausse DESC
""", con))
```

Une fonction de fenêtre peut alimenter un `GROUP BY` placé dans la requête extérieure : on combine ainsi les deux mondes.

## Quartiles avec NTILE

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
       NTILE(4) OVER (ORDER BY ca DESC, nom) AS quartile,
       ROUND(PERCENT_RANK() OVER (ORDER BY ca), 2) AS rang_relatif
FROM vendeurs
ORDER BY ca DESC, nom
""", con))
```

`NTILE(4)` affecte chaque vendeur à un quart du classement ; `PERCENT_RANK` situe chaque valeur entre 0 (la plus petite) et 1 (la plus grande).
