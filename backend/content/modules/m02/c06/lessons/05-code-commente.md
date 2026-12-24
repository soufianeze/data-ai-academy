---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : synchroniser une dimension SCD 2 à partir d'un extrait complet

Chaque nuit, le CRM fournit la liste complète des clients. Le programme compare cet extrait à la dimension et crée les versions nécessaires.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE dim_client (client_sk INTEGER PRIMARY KEY, client_id TEXT, ville TEXT, segment TEXT,
                         date_debut TEXT, date_fin TEXT, actuel INTEGER);
INSERT INTO dim_client (client_id, ville, segment, date_debut, date_fin, actuel) VALUES
  ('C1', 'Rabat', 'standard', '2025-01-01', '9999-12-31', 1),
  ('C2', 'Fès',   'premium',  '2025-01-01', '9999-12-31', 1),
  ('C3', 'Tanger','standard', '2025-01-01', '9999-12-31', 1);
""")

extrait = pd.DataFrame({                                                 # l'état du CRM ce soir
    "client_id": ["C1", "C2", "C3", "C4"],
    "ville": ["Casablanca", "Fès", "Tanger", "Agadir"],                  # C1 a déménagé
    "segment": ["standard", "premium", "premium", "standard"],           # C3 est passé premium ; C4 est nouveau
})
date_effet = "2026-06-15"
SUIVIS = ["ville", "segment"]                                            # attributs historisés

courants = pd.read_sql("SELECT client_id, ville, segment FROM dim_client WHERE actuel = 1", con)
comparaison = extrait.merge(courants, on="client_id", how="left", suffixes=("", "_dim"), indicator=True)
nouveaux = comparaison[comparaison["_merge"] == "left_only"]             # absents de la dimension
modifies = comparaison[(comparaison["_merge"] == "both") &
                       comparaison[SUIVIS].ne(comparaison[[c + "_dim" for c in SUIVIS]].values).any(axis=1)]

with con:                                                                # une seule transaction
    for client_id in modifies["client_id"]:                              # 1. fermer les versions périmées
        con.execute("""UPDATE dim_client SET date_fin = date(?, '-1 day'), actuel = 0
                       WHERE client_id = ? AND actuel = 1""", (date_effet, client_id))
    a_inserer = pd.concat([nouveaux, modifies])[["client_id"] + SUIVIS]  # 2. insérer les nouvelles versions
    con.executemany("""INSERT INTO dim_client (client_id, ville, segment, date_debut, date_fin, actuel)
                       VALUES (?, ?, ?, ?, '9999-12-31', 1)""",
                    [(*ligne, date_effet) for ligne in a_inserer.itertuples(index=False, name=None)])

print(f"{len(nouveaux)} nouveau(x), {len(modifies)} modifié(s)")
print(pd.read_sql("SELECT * FROM dim_client ORDER BY client_id, client_sk", con).to_string(index=False))
```

**Ce qu'il faut remarquer**

- La comparaison se fait **colonne par colonne** sur les seuls attributs historisés ; un changement sur un attribut non suivi (un numéro de téléphone) serait traité en SCD 1.
- `indicator=True` ajoute la colonne `_merge` qui distingue les clients nouveaux (`left_only`) des clients connus (`both`).
- Relancer le programme avec le même extrait ne crée aucune version : il est idempotent.
- Un client absent de l'extrait (supprimé du CRM) n'est pas traité ici ; on le marquerait souvent comme inactif sans supprimer son historique.

## Programme 2 : charger une table de faits avec recherche de clés

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE dim_client (client_sk INTEGER PRIMARY KEY, client_id TEXT, ville TEXT, date_debut TEXT, date_fin TEXT);
INSERT INTO dim_client VALUES (-1, 'INCONNU', 'inconnue', '1900-01-01', '9999-12-31'),
                              (1, 'C1', 'Rabat', '2025-01-01', '2026-06-14'),
                              (4, 'C1', 'Casablanca', '2026-06-15', '9999-12-31'),
                              (2, 'C2', 'Fès', '2025-01-01', '9999-12-31');
CREATE TABLE fait_ventes (date TEXT, client_sk INTEGER NOT NULL REFERENCES dim_client(client_sk), montant REAL);
""")

ventes = pd.DataFrame({"date": ["2026-06-10", "2026-06-20", "2026-06-20", "2026-06-21"],
                       "client_id": ["C1", "C1", "C2", "C9"],                     # C9 inconnu
                       "montant": [300.0, 450.0, 120.0, 80.0]})

dim = pd.read_sql("SELECT client_sk, client_id, date_debut, date_fin FROM dim_client", con)
candidats = ventes.reset_index().merge(dim, on="client_id", how="left")         # toutes les versions du client
valides = candidats[(candidats["date"] >= candidats["date_debut"]) &            # la version valable ce jour-là
                    (candidats["date"] <= candidats["date_fin"])]
fait = (ventes.reset_index()
        .merge(valides[["index", "client_sk"]], on="index", how="left")         # retour au grain des ventes
        .fillna({"client_sk": -1}).astype({"client_sk": int})                    # membre inconnu
        [["date", "client_sk", "montant"]])
assert len(fait) == len(ventes) and fait["montant"].sum() == ventes["montant"].sum()   # rien de perdu
fait.to_sql("fait_ventes", con, if_exists="append", index=False)

print(pd.read_sql("""SELECT f.date, d.client_id, d.ville, f.montant
                     FROM fait_ventes f JOIN dim_client d USING (client_sk) ORDER BY f.date""", con))
```

**Ce qu'il faut remarquer**

- La recherche de clé tient compte des **dates de validité** : la vente du 10 juin pointe vers la version « Rabat », celle du 20 juin vers « Casablanca ».
- `reset_index()` conserve un identifiant de ligne pour revenir exactement au grain des ventes après la jointure.
- L'`assert` final vérifie qu'aucune vente n'a été perdue ni dupliquée : c'est le contrôle le plus important d'un chargement de faits.
