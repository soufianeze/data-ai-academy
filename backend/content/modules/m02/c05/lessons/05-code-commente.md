---
title: Code source commenté ligne par ligne
kind: code
duration: 35
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : un pipeline ETL idempotent avec quarantaine

```python-run
import io
import sqlite3
import pandas as pd

SOURCE = """id;date;magasin;montant
1;2026-06-01;rabat;320,50
2;2026-06-01;FES;85
3;2026-06-02;Rabat;1 250
3;2026-06-02;Rabat;1 250
4;2026-06-02;Agadir;-40
5;2026-06-31;Tanger;60
"""


def extraire(texte):
    return pd.read_csv(io.StringIO(texte), sep=";", dtype=str)          # tout en texte


def transformer(brut):
    df = brut.drop_duplicates().copy()                                   # doublons exacts
    df["id"] = pd.to_numeric(df["id"], errors="coerce")
    df["date"] = pd.to_datetime(df["date"], format="%Y-%m-%d", errors="coerce").dt.strftime("%Y-%m-%d")
    df["magasin"] = df["magasin"].str.strip().str.capitalize()
    df["montant"] = pd.to_numeric(df["montant"].str.replace(" ", "").str.replace(",", "."), errors="coerce")
    motif = (df["date"].isna().map({True: "date invalide", False: ""})   # une règle par motif
             + (df["montant"] < 0).map({True: " montant négatif", False: ""})).str.strip()
    return df[motif == ""], df[motif != ""].assign(motif=motif[motif != ""])


def charger(con, valides, rejets):
    con.executemany("""
        INSERT INTO ventes (id, date, magasin, montant) VALUES (?, ?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET date = excluded.date, magasin = excluded.magasin,
                                      montant = excluded.montant""",   # upsert : idempotent
        valides[["id", "date", "magasin", "montant"]].itertuples(index=False, name=None))
    rejets[["id", "motif"]].to_sql("quarantaine", con, if_exists="append", index=False)
    con.commit()


con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE ventes (id INTEGER PRIMARY KEY, date TEXT NOT NULL, magasin TEXT, montant REAL CHECK (montant >= 0))")
for execution in (1, 2):                                                 # on lance deux fois : même résultat
    valides, rejets = transformer(extraire(SOURCE))
    charger(con, valides, rejets)
    n = con.execute("SELECT COUNT(*) FROM ventes").fetchone()[0]
    print(f"Exécution {execution} : {len(valides)} valides, {len(rejets)} rejetées, {n} lignes en base")
print(pd.read_sql("SELECT * FROM ventes", con))
print(pd.read_sql("SELECT * FROM quarantaine", con))
```

**Ce qu'il faut remarquer**

- Trois fonctions, une par étape : chacune se teste séparément.
- La table `ventes` reste à 3 lignes après deux exécutions (upsert), mais la quarantaine reçoit les rejets **deux fois** : elle n'est pas idempotente. En production, on la vide pour le lot traité, ou on y ajoute un identifiant d'exécution.
- La contrainte `CHECK (montant >= 0)` de la table est un dernier filet de sécurité si la transformation laissait passer une erreur.

## Programme 2 : un chargement incrémental avec filigrane

```python-run
import sqlite3
import pandas as pd

source = pd.DataFrame({                                                  # la table de la source
    "id": [1, 2, 3, 4, 5],
    "statut": ["livrée", "en cours", "livrée", "en cours", "annulée"],
    "maj": ["2026-06-01 08:00", "2026-06-01 09:30", "2026-06-02 10:00", "2026-06-02 14:00", "2026-06-02 16:45"],
})

cible = sqlite3.connect(":memory:")
cible.executescript("""
CREATE TABLE commandes (id INTEGER PRIMARY KEY, statut TEXT, maj TEXT);
CREATE TABLE controle (pipeline TEXT PRIMARY KEY, filigrane TEXT);      -- mémoire du pipeline
INSERT INTO controle VALUES ('commandes', '1970-01-01 00:00');
""")


def executer(source):
    filigrane = cible.execute("SELECT filigrane FROM controle WHERE pipeline = 'commandes'").fetchone()[0]
    nouveautes = source[source["maj"] > filigrane]                       # uniquement ce qui a changé
    cible.executemany("""INSERT INTO commandes VALUES (?, ?, ?)
                         ON CONFLICT (id) DO UPDATE SET statut = excluded.statut, maj = excluded.maj""",
                      nouveautes.itertuples(index=False, name=None))
    if len(nouveautes):                                                  # on n'avance le filigrane que si on a chargé
        cible.execute("UPDATE controle SET filigrane = ? WHERE pipeline = 'commandes'", (nouveautes["maj"].max(),))
    cible.commit()
    print(f"filigrane {filigrane} -> {len(nouveautes)} ligne(s) chargée(s)")


executer(source)                                                         # premier passage : tout
executer(source)                                                         # rien de nouveau
source.loc[source["id"] == 2, ["statut", "maj"]] = ["livrée", "2026-06-03 09:00"]   # la commande 2 évolue
executer(source)                                                         # une seule ligne
print(pd.read_sql("SELECT * FROM commandes", cible))
```

**Ce qu'il faut remarquer**

- Le filigrane est stocké **dans la cible**, dans une table de contrôle : il survit au redémarrage du script.
- La comparaison `maj > filigrane` fonctionne sur du texte parce que les dates sont au format ISO.
- Piège classique : une ligne écrite dans la source **avec** l'horodatage du filigrane, juste après l'extraction, serait perdue. On extrait donc souvent avec une marge (`maj >= filigrane - 5 minutes`), l'upsert absorbant les doublons.
