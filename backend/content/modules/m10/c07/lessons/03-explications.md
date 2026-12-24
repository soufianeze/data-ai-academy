---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : pourquoi une expression régulière ne suffit pas

```python-run
import re

INTERDITS = re.compile(r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|EXEC)\b", re.I)
requetes = ["SELECT nom FROM clients",
            "DELETE FROM commandes",
            "SELECT nom FROM clients WHERE commentaire = 'DROP de prix'",      # faux positif
            "SELECT nom FROM [utilisateurs_app]",                              # table sensible entre crochets
            "SELECT nom FROM clients; EXEC xp_cmdshell 'dir'"]
for sql in requetes:
    print(f"{'refusée ' if INTERDITS.search(sql) else 'acceptée'}  {sql}")
```

Le contrôle textuel refuse une requête légitime (le mot « DROP » dans une chaîne) et en accepte une dangereuse (une table interdite entre crochets). Il reste utile pour donner des messages clairs, mais seuls les **droits de la base** garantissent qu'aucune écriture ni lecture interdite n'est possible.

## Exemple 2 : requête paramétrée contre concaténation

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("CREATE TABLE clients (nom TEXT, ville TEXT); INSERT INTO clients VALUES ('Dupont', 'Lyon'), ('Martin', 'Lille');")
saisie = "Lyon' OR '1'='1"

concatenee = con.execute(f"SELECT nom FROM clients WHERE ville = '{saisie}'").fetchall()
parametree = con.execute("SELECT nom FROM clients WHERE ville = ?", (saisie,)).fetchall()
print("concaténation :", concatenee)
print("paramètre     :", parametree)
```

Avec la concaténation, la saisie modifie la logique de la requête et renvoie tous les clients. Avec un paramètre, elle reste une simple valeur. Dans un agent, les requêtes **écrites par vous** (outils spécialisés comme `ca_par_ville(ville)`) utilisent toujours des paramètres. Les requêtes **écrites par le modèle** ne peuvent pas être paramétrées de cette façon, et c'est pourquoi elles passent par les deux barrières.

## Exemple 3 : comparer des résultats, pas des requêtes

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("CREATE TABLE ventes (ville TEXT, montant REAL); INSERT INTO ventes VALUES ('Lyon', 10), ('Lyon', 5), ('Lille', 7);")
reference = "SELECT ville, SUM(montant) FROM ventes GROUP BY ville"
candidats = ["SELECT ville, SUM(montant) AS total FROM ventes GROUP BY 1 ORDER BY ville DESC",
             "SELECT ville, MAX(montant) FROM ventes GROUP BY ville"]
attendu = sorted(con.execute(reference).fetchall())
for sql in candidats:
    obtenu = sorted(con.execute(sql).fetchall())
    print(f"{'correct' if obtenu == attendu else 'faux   '}  {sql}")
```

La première requête est écrite autrement mais donne le même résultat (à l'ordre près) ; la seconde ressemble à la référence mais calcule autre chose. On compare donc les **résultats triés**, sur une base de test représentative.
