---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le top 2 par magasin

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
           DENSE_RANK() OVER (PARTITION BY magasin ORDER BY ca DESC) AS rang
    FROM vendeurs
)
SELECT * FROM classes WHERE rang <= 2 ORDER BY magasin, rang, nom
""", con))
```

Avec `DENSE_RANK`, le « top 2 » d'Agadir contient trois vendeurs (deux ex æquo à la première place, puis le suivant). Remplacez par `ROW_NUMBER` et observez la différence.

**Défi** : affichez le top 1 de chaque mois dans la table `ventes`.

## Démonstration 2 : le meilleur mois et son écart au précédent record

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
       MAX(ca) OVER (PARTITION BY magasin ORDER BY mois
                     ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS record_precedent,
       CASE WHEN ca > MAX(ca) OVER (PARTITION BY magasin ORDER BY mois
                                    ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)
            THEN 'nouveau record' ELSE '' END AS statut
FROM ventes
ORDER BY magasin, mois
""", con))
```

Le cadre `UNBOUNDED PRECEDING AND 1 PRECEDING` exclut la ligne courante : on compare chaque mois au meilleur des mois **précédents**.

**Défi** : comptez le nombre de records battus par magasin.

## Démonstration 3 : la même analyse en pandas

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
df = pd.read_sql("SELECT * FROM ventes ORDER BY magasin, mois", con)
g = df.groupby("magasin")["ca"]
df["cumul"] = g.cumsum()
df["mois_prec"] = g.shift(1)
df["evol_pct"] = (100 * (df["ca"] - df["mois_prec"]) / df["mois_prec"]).round(1)
df["mm3"] = g.transform(lambda s: s.rolling(3, min_periods=1).mean()).round(1)
df["rang"] = df.groupby("mois")["ca"].rank(ascending=False, method="min").astype(int)
print(df[df["magasin"] == "Fès"])
```

| SQL | pandas |
|---|---|
| `SUM(...) OVER (PARTITION BY g ORDER BY t)` | `groupby(g).cumsum()` |
| `LAG(x)` / `LEAD(x)` | `groupby(g).shift(1)` / `shift(-1)` |
| `AVG(x) OVER (... ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)` | `rolling(3, min_periods=1).mean()` |
| `RANK()` / `DENSE_RANK()` | `rank(method="min")` / `rank(method="dense")` |
| `SUM(x) OVER (PARTITION BY g)` | `groupby(g).transform("sum")` |

**Défi** : ajoutez la colonne `part_mois_pct`, la part du magasin dans le chiffre d'affaires du mois.

## Démonstration 4 : dédoublonner en gardant la version la plus récente

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE clients_import (email TEXT, telephone TEXT, maj TEXT);
INSERT INTO clients_import VALUES
  ('sara@mail.ma', '0612', '2026-01-10'), ('sara@mail.ma', '0699', '2026-06-02'),
  ('mehdi@mail.ma', '0655', '2026-03-15'), ('ines@mail.ma', '0677', '2026-04-20'),
  ('ines@mail.ma', '0678', '2026-02-01');
""")
print(pd.read_sql("""
WITH numerotes AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY email ORDER BY maj DESC) AS rn
    FROM clients_import
)
SELECT email, telephone, maj FROM numerotes WHERE rn = 1 ORDER BY email
""", con))
```

C'est l'équivalent SQL du `sort_values` + `drop_duplicates(keep="last")` du module 1, et un motif omniprésent dans les pipelines de données.

**Défi** : ajoutez une colonne qui indique combien de versions existaient pour chaque e-mail.
