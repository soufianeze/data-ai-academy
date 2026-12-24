---
title: Code source commenté ligne par ligne
kind: code
duration: 35
---

Deux programmes complets, commentés ligne par ligne. Les commentaires SQL commencent par `--`.

## Programme 1 : créer, remplir et interroger une base

```python-run
import sqlite3                                       # SQLite est inclus dans Python
import pandas as pd

con = sqlite3.connect(":memory:")                    # base temporaire ; un nom de fichier la rendrait persistante
con.execute("""
CREATE TABLE produits (
    id        INTEGER PRIMARY KEY,                   -- identifiant unique, attribué automatiquement
    nom       TEXT    NOT NULL UNIQUE,               -- obligatoire et sans doublon
    categorie TEXT    NOT NULL,
    prix      REAL    NOT NULL CHECK (prix > 0),     -- la base refuse un prix nul ou négatif
    stock     INTEGER NOT NULL DEFAULT 0             -- valeur par défaut si non fournie
)
""")
lignes = [("Huile d'argan", "cosmétique", 180.0, 12), ("Dattes Medjool", "épicerie", 95.0, 40),
          ("Thé vert", "épicerie", 45.0, 0), ("Savon noir", "cosmétique", 25.0, 55),
          ("Caftan brodé", "textile", 950.0, 3)]
con.executemany("INSERT INTO produits (nom, categorie, prix, stock) VALUES (?, ?, ?, ?)", lignes)
con.commit()                                         # valide les insertions (indispensable avec un fichier)

try:
    con.execute("INSERT INTO produits (nom, categorie, prix) VALUES ('Erreur', 'test', -5)")
except sqlite3.IntegrityError as erreur:             # la contrainte CHECK protège les données
    print("Refusé :", erreur)

rapport = pd.read_sql("""
SELECT categorie,
       COUNT(*)                     AS nb_produits,
       SUM(stock)                   AS unites,
       SUM(prix * stock)            AS valeur_stock,      -- valeur du stock par catégorie
       SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) AS en_rupture
FROM produits
GROUP BY categorie
ORDER BY valeur_stock DESC
""", con)
print(rapport)
con.close()                                          # libère la connexion
```

**Ce qu'il faut remarquer**

- Les **contraintes** (`NOT NULL`, `UNIQUE`, `CHECK`) placent les règles de qualité dans la base elle-même : une donnée invalide est refusée, quelle que soit l'application qui l'envoie.
- `executemany` avec des `?` insère plusieurs lignes de façon sûre et rapide.
- Le compte des ruptures utilise le motif `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`.

## Programme 2 : une fonction de rapport paramétrée

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (id INTEGER PRIMARY KEY, date TEXT, magasin TEXT, montant REAL);
INSERT INTO ventes (date, magasin, montant) VALUES
  ('2026-01-03','Rabat',420), ('2026-01-17','Fès',310), ('2026-02-05','Rabat',980),
  ('2026-02-09','Fès',150), ('2026-02-21','Agadir',640), ('2026-03-02','Rabat',275),
  ('2026-03-15','Agadir',890), ('2026-03-28','Fès',505);
""")


def rapport_periode(con, debut, fin, seuil=0):
    """CA par magasin entre deux dates, pour les magasins au-dessus d'un seuil."""
    requete = """
    WITH periode AS (                                   -- étape 1 : les ventes de la période
        SELECT magasin, montant
        FROM ventes
        WHERE date BETWEEN :debut AND :fin
    )
    SELECT magasin,                                     -- étape 2 : agrégation par magasin
           COUNT(*)     AS nb_ventes,
           SUM(montant) AS ca
    FROM periode
    GROUP BY magasin
    HAVING SUM(montant) >= :seuil                       -- filtre sur les groupes
    ORDER BY ca DESC
    """
    parametres = {"debut": debut, "fin": fin, "seuil": seuil}   # paramètres nommés
    return pd.read_sql(requete, con, params=parametres)


print(rapport_periode(con, "2026-01-01", "2026-02-28"))
print(rapport_periode(con, "2026-01-01", "2026-03-31", seuil=1000))
```

**Ce qu'il faut remarquer**

- Les paramètres **nommés** (`:debut`) rendent une longue requête plus lisible que des `?` anonymes.
- La fonction rend la requête **réutilisable** : on change la période sans toucher au SQL.
- `BETWEEN` inclut ses deux bornes ; avec des dates comportant une heure, préférez `date >= :debut AND date < :lendemain_fin`.
