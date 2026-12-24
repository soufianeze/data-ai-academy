---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée sur un cas d'entrepôt réel. Exécutez les blocs, puis modifiez-les.

## SCD 1 : écraser une correction

Le type 1 convient aux **corrections** (une faute de frappe dans un nom) et aux attributs dont l'historique n'intéresse personne.

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE dim_produit (produit_sk INTEGER PRIMARY KEY, sku TEXT UNIQUE, nom TEXT, categorie TEXT);
INSERT INTO dim_produit VALUES (1, 'THE-01', 'Thé vret', 'boissons'), (2, 'DAT-02', 'Dattes', 'fruits secs');
""")
con.execute("UPDATE dim_produit SET nom = ? WHERE sku = ?", ("Thé vert", "THE-01"))
print(con.execute("SELECT * FROM dim_produit").fetchall())
```

## SCD 2 : historiser un changement

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE dim_client (client_sk INTEGER PRIMARY KEY, client_id TEXT, segment TEXT,
                         date_debut TEXT, date_fin TEXT, actuel INTEGER);
INSERT INTO dim_client VALUES (1, 'C42', 'standard', '2024-01-01', '9999-12-31', 1);
""")

def scd2(con, client_id, segment, date_effet):
    with con:
        courant = con.execute("SELECT segment FROM dim_client WHERE client_id = ? AND actuel = 1", (client_id,)).fetchone()
        if courant and courant[0] == segment:
            return "aucun changement"
        con.execute("""UPDATE dim_client SET date_fin = date(?, '-1 day'), actuel = 0
                       WHERE client_id = ? AND actuel = 1""", (date_effet, client_id))
        con.execute("""INSERT INTO dim_client (client_id, segment, date_debut, date_fin, actuel)
                       VALUES (?, ?, ?, '9999-12-31', 1)""", (client_id, segment, date_effet))
        return "nouvelle version"

print(scd2(con, "C42", "premium", "2026-04-01"))
print(scd2(con, "C42", "premium", "2026-05-01"))      # rejouer ne crée pas de doublon
print(pd.read_sql("SELECT * FROM dim_client", con))
```

Points clés : la fonction ne crée une version que si la valeur a **réellement** changé (idempotence) ; l'ancienne version est fermée la veille de la date d'effet ; tout se fait dans une transaction.

## Interroger « à date »

Si la table de faits stocke la clé **naturelle** (et non la clé de substitution), on retrouve la bonne version par une jointure sur l'intervalle de validité.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE dim_client (client_sk INTEGER PRIMARY KEY, client_id TEXT, segment TEXT, date_debut TEXT, date_fin TEXT, actuel INTEGER);
INSERT INTO dim_client VALUES (1, 'C42', 'standard', '2024-01-01', '2026-03-31', 0),
                              (2, 'C42', 'premium',  '2026-04-01', '9999-12-31', 1),
                              (3, 'C77', 'standard', '2025-01-01', '9999-12-31', 1);
CREATE TABLE ventes (date TEXT, client_id TEXT, montant REAL);
INSERT INTO ventes VALUES ('2026-02-15', 'C42', 300), ('2026-04-20', 'C42', 900), ('2026-04-22', 'C77', 150);
""")
print(pd.read_sql("""
SELECT d.segment, SUM(v.montant) AS ca_au_moment_de_la_vente
FROM ventes v
JOIN dim_client d ON d.client_id = v.client_id AND v.date BETWEEN d.date_debut AND d.date_fin
GROUP BY d.segment
""", con))
print(pd.read_sql("""
SELECT d.segment, SUM(v.montant) AS ca_selon_segment_actuel
FROM ventes v JOIN dim_client d ON d.client_id = v.client_id AND d.actuel = 1
GROUP BY d.segment
""", con))
```

Les deux questions sont légitimes et donnent des réponses différentes : « combien avons-nous vendu à des clients premium ? » (à date) et « combien nous rapportent nos clients premium d'aujourd'hui ? » (situation actuelle).

## Le membre inconnu

Une vente arrive avec un produit qui n'existe pas (encore) dans la dimension. Plutôt que de perdre la vente (INNER JOIN) ou de stocker une clé NULL, on la rattache à un **membre inconnu**, une ligne spéciale de clé `-1`.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE dim_produit (produit_sk INTEGER PRIMARY KEY, sku TEXT, nom TEXT);
INSERT INTO dim_produit VALUES (-1, 'INCONNU', 'Produit inconnu'), (1, 'THE-01', 'Thé vert'), (2, 'DAT-02', 'Dattes');
""")
ventes = pd.DataFrame({"sku": ["THE-01", "NOUV-99", "DAT-02"], "montant": [90.0, 45.0, 95.0]})
dim = pd.read_sql("SELECT produit_sk, sku FROM dim_produit", con)
fait = ventes.merge(dim, on="sku", how="left").fillna({"produit_sk": -1}).astype({"produit_sk": int})
print(fait)
print("Montant total conservé :", fait["montant"].sum() == ventes["montant"].sum())
```

Le chiffre d'affaires total reste juste, et un rapport sur le membre `-1` signale les produits à ajouter dans la dimension.

## Une table d'agrégats

```python-run
import sqlite3
import numpy as np
import pandas as pd

rng = np.random.default_rng(0)
n = 20000
faits = pd.DataFrame({"date": pd.to_datetime("2026-01-01") + pd.to_timedelta(rng.integers(0, 181, n), unit="D"),
                      "magasin": rng.integers(1, 6, n), "montant": rng.gamma(3, 60, n).round(2)})
faits["date"] = faits["date"].dt.strftime("%Y-%m-%d")
con = sqlite3.connect(":memory:")
faits.to_sql("fait_ventes", con, index=False)
con.executescript("""
CREATE TABLE agg_ventes_mois AS
SELECT substr(date, 1, 7) AS mois, magasin, COUNT(*) AS tickets, SUM(montant) AS ca
FROM fait_ventes GROUP BY mois, magasin;
""")
print("Lignes de faits :", con.execute("SELECT COUNT(*) FROM fait_ventes").fetchone()[0])
print("Lignes d'agrégats :", con.execute("SELECT COUNT(*) FROM agg_ventes_mois").fetchone()[0])
total_faits = con.execute("SELECT ROUND(SUM(montant), 2) FROM fait_ventes").fetchone()[0]
total_agg = con.execute("SELECT ROUND(SUM(ca), 2) FROM agg_ventes_mois").fetchone()[0]
print("Contrôle de cohérence :", total_faits == total_agg)
```

Un tableau de bord mensuel lit 30 lignes au lieu de 20 000. Le contrôle de cohérence (même total) est indispensable après chaque recalcul.

## Un instantané cumulatif

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE fait_commandes (commande TEXT PRIMARY KEY, date_commande TEXT, date_expedition TEXT, date_livraison TEXT);
INSERT INTO fait_commandes VALUES ('A1', '2026-06-01', NULL, NULL), ('A2', '2026-06-01', '2026-06-02', NULL);
""")
con.execute("UPDATE fait_commandes SET date_expedition = '2026-06-03' WHERE commande = 'A1'")   # étape franchie
con.execute("UPDATE fait_commandes SET date_livraison = '2026-06-05' WHERE commande = 'A2'")
print(pd.read_sql("""
SELECT commande,
       julianday(date_expedition) - julianday(date_commande) AS jours_avant_expedition,
       julianday(date_livraison)  - julianday(date_expedition) AS jours_de_transport
FROM fait_commandes
""", con))
```

Contrairement aux faits de transaction, une ligne d'instantané cumulatif est **mise à jour** à chaque étape du processus.
