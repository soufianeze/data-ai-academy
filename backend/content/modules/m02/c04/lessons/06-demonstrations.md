---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations qui ressemblent à de vraies situations de conception. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : la contrainte qui sauve les données

```python-run
import sqlite3

def tester(activer):
    con = sqlite3.connect(":memory:")
    if activer:
        con.execute("PRAGMA foreign_keys = ON")
    con.executescript("""
    CREATE TABLE rayons (id INTEGER PRIMARY KEY, nom TEXT);
    CREATE TABLE produits (id INTEGER PRIMARY KEY, nom TEXT, rayon_id INTEGER REFERENCES rayons(id));
    INSERT INTO rayons VALUES (1, 'épicerie');
    """)
    try:
        con.execute("INSERT INTO produits VALUES (1, 'Thé', 7)")
        return "insertion acceptée : produit orphelin créé"
    except sqlite3.IntegrityError as e:
        return f"insertion refusée ({e})"

print("Sans contrôle :", tester(False))
print("Avec contrôle :", tester(True))
```

SQLite n'active pas le contrôle des clés étrangères par défaut (pour des raisons historiques) ; PostgreSQL et MySQL (InnoDB) les contrôlent toujours.

**Défi** : ajoutez `ON DELETE CASCADE` à la clé étrangère et observez ce qui arrive aux produits quand on supprime le rayon.

## Démonstration 2 : une association n-n avec attributs

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.execute("PRAGMA foreign_keys = ON")
con.executescript("""
CREATE TABLE etudiants (id INTEGER PRIMARY KEY, nom TEXT NOT NULL);
CREATE TABLE cours (id INTEGER PRIMARY KEY, intitule TEXT NOT NULL);
CREATE TABLE inscriptions (
    etudiant_id INTEGER REFERENCES etudiants(id),
    cours_id    INTEGER REFERENCES cours(id),
    date        TEXT NOT NULL,
    note        REAL CHECK (note BETWEEN 0 AND 20),
    PRIMARY KEY (etudiant_id, cours_id)            -- un étudiant ne s'inscrit qu'une fois à un cours
);
INSERT INTO etudiants VALUES (1, 'Sara'), (2, 'Mehdi'), (3, 'Ines');
INSERT INTO cours VALUES (1, 'SQL'), (2, 'Python'), (3, 'Statistiques');
INSERT INTO inscriptions VALUES (1, 1, '2026-09-01', 16), (1, 2, '2026-09-01', 14), (2, 1, '2026-09-03', 11),
                                (3, 2, '2026-09-02', 18), (3, 3, '2026-09-02', NULL);
""")
print(pd.read_sql("""
SELECT c.intitule, COUNT(i.etudiant_id) AS inscrits, ROUND(AVG(i.note), 1) AS moyenne
FROM cours c LEFT JOIN inscriptions i ON i.cours_id = c.id
GROUP BY c.id, c.intitule ORDER BY c.id
""", con))
try:
    con.execute("INSERT INTO inscriptions VALUES (1, 1, '2026-09-10', 12)")
except sqlite3.IntegrityError as e:
    print("Double inscription refusée :", e)
```

**Défi** : ajoutez un cours sans inscrit et vérifiez qu'il apparaît avec 0 inscrit.

## Démonstration 3 : étoile ou flocon ?

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE fait (produit_id INT, montant REAL);
INSERT INTO fait VALUES (1, 100), (2, 50), (3, 80), (1, 40);
-- étoile : la catégorie est dans la dimension produit
CREATE TABLE dim_produit_etoile (produit_id INT, nom TEXT, categorie TEXT);
INSERT INTO dim_produit_etoile VALUES (1, 'Thé', 'épicerie'), (2, 'Dattes', 'épicerie'), (3, 'Savon', 'hygiène');
-- flocon : la catégorie est dans sa propre table
CREATE TABLE dim_categorie (categorie_id INT, categorie TEXT);
CREATE TABLE dim_produit_flocon (produit_id INT, nom TEXT, categorie_id INT);
INSERT INTO dim_categorie VALUES (1, 'épicerie'), (2, 'hygiène');
INSERT INTO dim_produit_flocon VALUES (1, 'Thé', 1), (2, 'Dattes', 1), (3, 'Savon', 2);
""")
etoile = pd.read_sql("""SELECT p.categorie, SUM(f.montant) AS ca FROM fait f
                        JOIN dim_produit_etoile p USING (produit_id) GROUP BY p.categorie""", con)
flocon = pd.read_sql("""SELECT c.categorie, SUM(f.montant) AS ca FROM fait f
                        JOIN dim_produit_flocon p USING (produit_id)
                        JOIN dim_categorie c USING (categorie_id) GROUP BY c.categorie""", con)
print(etoile, flocon, "Identiques :", etoile.equals(flocon), sep="\n")
```

Même résultat, une jointure de plus pour le flocon. Avec des dimensions de quelques milliers de lignes, la redondance de l'étoile ne coûte presque rien et simplifie toutes les requêtes. `USING (colonne)` est un raccourci de `ON a.colonne = b.colonne`.

**Défi** : ajoutez une sous-catégorie aux deux modèles et comptez les jointures nécessaires.

## Démonstration 4 : générer une dimension date

```python-run
import pandas as pd

jours = pd.date_range("2026-01-01", "2026-12-31", freq="D")
noms_jours = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
dim_date = pd.DataFrame({
    "date_id": jours.strftime("%Y%m%d").astype(int),
    "date": jours.date,
    "annee": jours.year,
    "trimestre": jours.quarter,
    "mois": jours.month,
    "semaine_iso": jours.isocalendar().week.to_numpy(),
    "jour_semaine": [noms_jours[d] for d in jours.day_of_week],
    "week_end": jours.day_of_week >= 5,
})
print(dim_date.head(10).to_string(index=False))
print(len(dim_date), "jours ;", dim_date["week_end"].sum(), "jours de week-end")
```

Une dimension date est générée **une fois**, indépendamment des ventes : elle contient aussi les jours sans vente, ce qui permet de les faire apparaître dans les rapports.

**Défi** : ajoutez une colonne `ferie` pour le 1er janvier, le 1er mai et le 30 juillet.
