---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies situations de data engineering. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : non idempotent contre idempotent

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE naive (jour TEXT, ca REAL)")
con.execute("CREATE TABLE robuste (jour TEXT PRIMARY KEY, ca REAL)")
lot = [("2026-06-01", 12500.0), ("2026-06-02", 13100.0)]
for _ in range(3):                                      # le planificateur relance trois fois après des pannes
    con.executemany("INSERT INTO naive VALUES (?, ?)", lot)
    con.execute("DELETE FROM robuste WHERE jour IN ('2026-06-01', '2026-06-02')")
    con.executemany("INSERT INTO robuste VALUES (?, ?)", lot)
print("Naïve   :", con.execute("SELECT COUNT(*), SUM(ca) FROM naive").fetchone())
print("Robuste :", con.execute("SELECT COUNT(*), SUM(ca) FROM robuste").fetchone())
```

La version naïve triple le chiffre d'affaires. La version robuste supprime la partition avant de la réinsérer : trois exécutions, un seul résultat.

**Défi** : remplacez le couple DELETE + INSERT par un upsert.

## Démonstration 2 : une transaction tout ou rien

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE stock (produit TEXT PRIMARY KEY, quantite INTEGER CHECK (quantite >= 0))")
con.executemany("INSERT INTO stock VALUES (?, ?)", [("thé", 10), ("dattes", 5)])
con.commit()

mouvements = [("thé", -3), ("dattes", -8)]              # le second rendrait le stock négatif
try:
    with con:                                           # transaction : commit si tout réussit, rollback sinon
        for produit, delta in mouvements:
            con.execute("UPDATE stock SET quantite = quantite + ? WHERE produit = ?", (delta, produit))
except Exception as erreur:
    print("Lot annulé :", erreur)
print(con.execute("SELECT * FROM stock").fetchall())
```

Le premier mouvement est annulé avec le second : la base n'est jamais dans un état à moitié chargé. `with con:` est le gestionnaire de transaction du module `sqlite3`.

**Défi** : corrigez le second mouvement et vérifiez que les deux sont appliqués.

## Démonstration 3 : les couches raw, staging et mart

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
pd.DataFrame({"commande": ["1", "2", "3", "4"], "client": [" sara", "Mehdi", "SARA ", "ines"],
              "montant": ["320", "85", "610", "x"]}).to_sql("raw_commandes", con, index=False)
con.executescript("""
CREATE VIEW stg_commandes AS                                    -- nettoyage, typage
SELECT CAST(commande AS INTEGER) AS commande,
       upper(substr(trim(client), 1, 1)) || lower(substr(trim(client), 2)) AS client,
       CAST(montant AS REAL) AS montant
FROM raw_commandes
WHERE montant GLOB '[0-9]*';
CREATE VIEW mart_clients AS                                     -- table prête pour l'analyse
SELECT client, COUNT(*) AS commandes, SUM(montant) AS ca
FROM stg_commandes GROUP BY client;
""")
for couche in ["raw_commandes", "stg_commandes", "mart_clients"]:
    print(f"--- {couche}")
    print(pd.read_sql(f"SELECT * FROM {couche}", con).to_string(index=False))
```

Ici les couches supérieures sont des **vues** : elles sont recalculées à chaque lecture. Dans un entrepôt, on les **matérialise** (tables) pour la performance, et un outil comme dbt les reconstruit dans le bon ordre.

**Défi** : ajoutez à la vue mart le panier moyen de chaque client.

## Démonstration 4 : des tests de transformation

```python-run
import pandas as pd

def normaliser_telephone(serie):
    chiffres = serie.str.replace(r"\D", "", regex=True)
    chiffres = chiffres.where(~chiffres.str.startswith("212"), "0" + chiffres.str[3:])
    return chiffres.where(chiffres.str.len() == 10)

cas = {
    "06 12 34 56 78": "0612345678",
    "+212 6 12 34 56 78": "0612345678",
    "0612-34-56-78": "0612345678",
    "12345": None,
}
resultat = normaliser_telephone(pd.Series(list(cas)))
for (entree, attendu), obtenu in zip(cas.items(), resultat):
    statut = "OK " if (obtenu == attendu) or (attendu is None and pd.isna(obtenu)) else "ÉCHEC"
    print(f"{statut} {entree!r:<24} -> {obtenu}")
```

Chaque règle de transformation est accompagnée de **cas de test**, y compris les cas limites. Au module 11 (MLOps), ces tests seront lancés automatiquement avec `pytest` à chaque modification du code.

**Défi** : ajoutez un cas avec le préfixe `00212` et adaptez la fonction.
