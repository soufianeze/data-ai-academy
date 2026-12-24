---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations qui ressemblent à de vraies situations d'entrepôt. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : l'effet d'un index, mesuré

```python-run
import sqlite3
import time
import numpy as np
import pandas as pd

rng = np.random.default_rng(1)
n = 100_000
faits = pd.DataFrame({"client": rng.integers(1, 50_000, n), "montant": rng.gamma(3, 50, n).round(2)})
con = sqlite3.connect(":memory:")
faits.to_sql("fait_ventes", con, index=False)

def mesurer():
    debut = time.perf_counter()
    for client in range(1, 101):
        con.execute("SELECT SUM(montant) FROM fait_ventes WHERE client = ?", (client,)).fetchone()
    return time.perf_counter() - debut

sans = mesurer()
con.execute("CREATE INDEX idx_client ON fait_ventes(client)")
avec = mesurer()
print(f"100 requêtes sans index : {sans:.3f} s ; avec index : {avec:.3f} s (x{sans / avec:.0f})")
print(con.execute("EXPLAIN QUERY PLAN SELECT SUM(montant) FROM fait_ventes WHERE client = 7").fetchall())
```

**Défi** : mesurez le temps d'insertion de 100 000 lignes supplémentaires avec et sans l'index.

## Démonstration 2 : un index composite et l'ordre de ses colonnes

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE f (date TEXT, magasin INTEGER, montant REAL)")
con.execute("CREATE INDEX idx_date_magasin ON f(date, magasin)")
for requete in ["SELECT SUM(montant) FROM f WHERE date = '2026-06-01' AND magasin = 3",
                "SELECT SUM(montant) FROM f WHERE date = '2026-06-01'",
                "SELECT SUM(montant) FROM f WHERE magasin = 3"]:
    plan = con.execute("EXPLAIN QUERY PLAN " + requete).fetchall()[0][-1]
    print(f"{requete.split('WHERE')[1]:<45} -> {plan}")
```

Un index sur `(date, magasin)` sert les filtres sur `date` seule ou sur `date` et `magasin`, mais pas sur `magasin` seul : comme un annuaire trié par nom puis prénom, inutile pour chercher un prénom.

**Défi** : ajoutez l'index qui accélère la troisième requête.

## Démonstration 3 : simuler le partitionnement

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
for mois in ["2026_04", "2026_05", "2026_06"]:                        # une table par mois
    con.execute(f"CREATE TABLE fait_ventes_{mois} (date TEXT, montant REAL)")
    con.execute(f"INSERT INTO fait_ventes_{mois} VALUES ('{mois.replace('_', '-')}-10', 100), ('{mois.replace('_', '-')}-20', 250)")
con.execute("""CREATE VIEW fait_ventes AS
               SELECT * FROM fait_ventes_2026_04 UNION ALL
               SELECT * FROM fait_ventes_2026_05 UNION ALL
               SELECT * FROM fait_ventes_2026_06""")
print(pd.read_sql("SELECT substr(date, 1, 7) AS mois, SUM(montant) AS ca FROM fait_ventes GROUP BY mois", con))
con.execute("DROP TABLE fait_ventes_2026_04")                         # purger un mois : instantané
con.execute("DROP VIEW fait_ventes")
print("Tables restantes :", [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type = 'table'")])
```

Les SGBD modernes font ce découpage automatiquement (`PARTITION BY RANGE (date)` dans PostgreSQL). Avantages : lecture limitée aux partitions utiles, rechargement d'un mois sans toucher aux autres, purge instantanée des données anciennes.

**Défi** : rechargez le mois de mai en remplaçant uniquement sa table.

## Démonstration 4 : moyenne de taux ou taux global ?

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE fait_rayon (magasin TEXT, ca REAL, marge REAL);
INSERT INTO fait_rayon VALUES ('Rabat', 100000, 30000), ('Fès', 5000, 2500), ('Agadir', 40000, 8000);
""")
print(pd.read_sql("""
SELECT ROUND(AVG(marge / ca) * 100, 1)       AS moyenne_des_taux_pct,
       ROUND(SUM(marge) / SUM(ca) * 100, 1)  AS taux_global_pct
FROM fait_rayon
""", con))
```

La moyenne des taux donne autant de poids au petit magasin de Fès (50 %) qu'à Rabat. Le taux global, recalculé à partir des mesures additives, est le seul correct pour le réseau.

**Défi** : calculez le panier moyen du réseau à partir d'une table qui contient `ca` et `tickets` par magasin.
