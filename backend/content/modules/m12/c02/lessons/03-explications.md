---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : la relance qui double les chiffres

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE ventes (jour TEXT, n INTEGER)")
fichier = [("2026-03-02", 12), ("2026-03-02", 9)]

def naif():
    con.executemany("INSERT INTO ventes VALUES (?, ?)", fichier)

def idempotent():
    with con:
        con.execute("DELETE FROM ventes WHERE jour = '2026-03-02'")
        con.executemany("INSERT INTO ventes VALUES (?, ?)", fichier)

total = lambda: con.execute("SELECT SUM(n) FROM ventes").fetchone()[0]
naif(); naif(); print("chargement naïf lancé deux fois :", total())
idempotent(); idempotent(); print("chargement idempotent lancé deux fois :", total())
```

La version idempotente corrige même les dégâts de la précédente : elle remplace la journée au lieu d'ajouter.

## Exemple 2 : la jointure qui multiplie les lignes

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (agence INTEGER, n INTEGER); INSERT INTO ventes VALUES (1, 100), (2, 50);
CREATE TABLE agences (agence INTEGER, nom TEXT); INSERT INTO agences VALUES (1, 'Gare'), (1, 'Gare centrale'), (2, 'Parc');
""")
print("total réel :", con.execute("SELECT SUM(n) FROM ventes").fetchone()[0])
print("après jointure :", con.execute("SELECT SUM(n) FROM ventes JOIN agences USING (agence)").fetchone()[0])
print("clés en double :", con.execute("SELECT agence, COUNT(*) FROM agences GROUP BY agence HAVING COUNT(*) > 1").fetchall())
```

Une agence renommée a été **ajoutée** au lieu d'être modifiée. Comparez toujours un total avant et après une jointure, et posez une clé primaire sur vos dimensions.

## Exemple 3 : une moyenne qui triche

```python-run
locations = [20, 22, 21, 60, 23, 20, 22]            # le quatrième jour, un festival
t = 3
avec_fuite = sum(locations[t - 2: t + 1]) / 3        # inclut le jour à prévoir
honnete = sum(locations[t - 3: t]) / 3               # s'arrête à la veille
print(f"réel : {locations[t]}, moyenne avec fuite : {avec_fuite:.0f}, moyenne honnête : {honnete:.0f}")
```

La première version « devine » une partie du festival, parce qu'elle l'a déjà vu. En production, cette information n'existera pas.
