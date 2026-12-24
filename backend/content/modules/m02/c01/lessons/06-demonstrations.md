---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : du CSV à la base

```python-run
import io
import sqlite3
import pandas as pd

csv = io.StringIO("""date,agence,type,montant
2026-04-01,Rabat,depot,5000
2026-04-01,Fès,retrait,1200
2026-04-02,Rabat,retrait,800
2026-04-03,Agadir,depot,3000
2026-04-03,Fès,depot,2500
2026-04-04,Rabat,depot,1500
""")
df = pd.read_csv(csv)
con = sqlite3.connect(":memory:")
df.to_sql("operations", con, index=False)             # pandas crée la table et insère les lignes
print(pd.read_sql("""
SELECT agence,
       SUM(CASE WHEN type = 'depot' THEN montant ELSE -montant END) AS solde_net
FROM operations
GROUP BY agence
ORDER BY solde_net DESC
""", con))
```

`DataFrame.to_sql` charge un fichier dans une base en une ligne : c'est la base d'un pipeline de chargement (chapitre 5 de ce module).

**Défi** : ajoutez le nombre de dépôts et de retraits par agence.

## Démonstration 2 : SQL ou pandas, même résultat

```python-run
import sqlite3
import pandas as pd

df = pd.DataFrame({"ville": ["Rabat", "Fès", "Rabat", "Agadir", "Fès", "Rabat"],
                   "montant": [320, 85, 1250, 40, 430, 150]})
con = sqlite3.connect(":memory:")
df.to_sql("cmd", con, index=False)

en_sql = pd.read_sql("SELECT ville, SUM(montant) AS ca FROM cmd GROUP BY ville HAVING SUM(montant) > 100 ORDER BY ca DESC", con)
en_pandas = (df.groupby("ville", as_index=False)["montant"].sum().rename(columns={"montant": "ca"})
               .query("ca > 100").sort_values("ca", ascending=False).reset_index(drop=True))
print(en_sql)
print(en_pandas)
print("Identiques :", en_sql.equals(en_pandas))
```

| SQL | pandas |
|---|---|
| `WHERE` | `df[masque]` ou `query` |
| `GROUP BY` + agrégat | `groupby(...).agg(...)` |
| `HAVING` | filtre après `groupby` |
| `ORDER BY` | `sort_values` |
| `LIMIT n` | `head(n)` |

Règle pratique : faites le travail **dans la base** quand les données sont volumineuses (seul le résultat transite), en pandas pour l'exploration fine.

**Défi** : traduisez en SQL `df[df["montant"] > 100].groupby("ville")["montant"].mean()`.

## Démonstration 3 : segmenter des clients avec CASE et une CTE

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE achats (client TEXT, date TEXT, montant REAL);
INSERT INTO achats VALUES
  ('Sara','2026-01-04',320), ('Sara','2026-02-02',610), ('Sara','2026-03-17',450),
  ('Mehdi','2026-01-09',85), ('Mehdi','2026-02-18',430), ('Ines','2026-01-15',1250),
  ('Ines','2026-03-03',150), ('Karim','2025-11-21',40), ('Adil','2026-02-25',2100),
  ('Adil','2026-03-24',560), ('Nadia','2025-12-10',780);
""")
print(pd.read_sql("""
WITH profil AS (
    SELECT client, COUNT(*) AS frequence, SUM(montant) AS total, MAX(date) AS dernier_achat
    FROM achats
    GROUP BY client
)
SELECT client, frequence, total, dernier_achat,
       CASE
           WHEN dernier_achat < '2026-01-01'          THEN 'à réactiver'
           WHEN total >= 1500 OR frequence >= 3       THEN 'fidèle'
           ELSE 'régulier'
       END AS segment
FROM profil
ORDER BY total DESC
""", con))
```

**Défi** : comptez le nombre de clients par segment avec une seconde CTE.

## Démonstration 4 : l'injection SQL, concrètement

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE comptes (identifiant TEXT, solde REAL);
INSERT INTO comptes VALUES ('sara', 1200), ('mehdi', 830), ('ines', 15400);
""")
saisie = "inconnu' OR '1'='1"

dangereuse = f"SELECT * FROM comptes WHERE identifiant = '{saisie}'"
print("Requête construite :", dangereuse)
print("Concaténation :", con.execute(dangereuse).fetchall())                  # tous les comptes fuient
print("Paramètre     :", con.execute("SELECT * FROM comptes WHERE identifiant = ?", (saisie,)).fetchall())
```

La saisie transforme la condition en « vrai pour toutes les lignes ». Avec un paramètre, elle est comparée telle quelle et ne correspond à aucun compte.

**Défi** : vérifiez qu'un identifiant valide (`"ines"`) fonctionne avec la version paramétrée.
