---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : un tableau de bord mensuel complet en une requête

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE ventes (magasin TEXT, mois TEXT, ca REAL);
CREATE TABLE vendeurs (nom TEXT, magasin TEXT, ca REAL);
INSERT INTO ventes VALUES ('Rabat','2026-01',120), ('Rabat','2026-02',135), ('Rabat','2026-03',128), ('Rabat','2026-04',150), ('Rabat','2026-05',162), ('Rabat','2026-06',158);
INSERT INTO ventes VALUES ('Fès','2026-01',90), ('Fès','2026-02',88), ('Fès','2026-03',97), ('Fès','2026-04',105), ('Fès','2026-05',99), ('Fès','2026-06',112);
INSERT INTO ventes VALUES ('Agadir','2026-01',70), ('Agadir','2026-02',82), ('Agadir','2026-03',95), ('Agadir','2026-04',91), ('Agadir','2026-05',104), ('Agadir','2026-06',118);
INSERT INTO vendeurs VALUES ('Sara','Rabat',48), ('Mehdi','Rabat',52), ('Ines','Rabat',48), ('Karim','Fès',39), ('Salma','Fès',44), ('Adil','Agadir',41), ('Nadia','Agadir',41), ('Hamza','Agadir',35);
""")

tableau = pd.read_sql("""
SELECT magasin,
       mois,
       ca,
       LAG(ca) OVER w                                    AS ca_mois_prec,     -- valeur du mois précédent
       ROUND(100.0 * (ca - LAG(ca) OVER w) / LAG(ca) OVER w, 1) AS evol_pct,  -- évolution en %
       SUM(ca) OVER (w ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cumul,
       ROUND(AVG(ca) OVER (w ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 1) AS mm3,
       RANK() OVER (PARTITION BY mois ORDER BY ca DESC)  AS rang_du_mois       -- autre fenêtre : par mois
FROM ventes
WINDOW w AS (PARTITION BY magasin ORDER BY mois)                              -- fenêtre nommée, réutilisée
ORDER BY magasin, mois
""", con)
print(tableau.to_string(index=False))
```

**Ce qu'il faut remarquer**

- La fenêtre nommée `w` est réutilisée cinq fois ; on peut lui **ajouter** un cadre (`w ROWS BETWEEN ...`).
- Une même requête peut utiliser plusieurs fenêtres différentes : par magasin pour l'évolution, par mois pour le classement.
- Chaque ligne d'origine est conservée : 18 lignes en entrée, 18 lignes en sortie.

## Programme 2 : sessions d'utilisateurs (« gaps and islands »)

Un classique de l'analyse de journaux : regrouper les événements d'un utilisateur en **sessions**, une nouvelle session commençant après 30 minutes d'inactivité.

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE evenements (utilisateur TEXT, horodatage TEXT);
INSERT INTO evenements VALUES
  ('sara', '2026-05-01 09:00'), ('sara', '2026-05-01 09:10'), ('sara', '2026-05-01 09:25'),
  ('sara', '2026-05-01 11:00'), ('sara', '2026-05-01 11:05'),
  ('mehdi', '2026-05-01 10:00'), ('mehdi', '2026-05-01 10:50'), ('mehdi', '2026-05-01 10:55');
""")

sessions = pd.read_sql("""
WITH ecarts AS (
    SELECT utilisateur, horodatage,
           (julianday(horodatage)                                                  -- date en jours décimaux
            - julianday(LAG(horodatage) OVER (PARTITION BY utilisateur ORDER BY horodatage)))
            * 24 * 60 AS minutes_depuis_prec                                       -- écart en minutes
    FROM evenements
),
debuts AS (
    SELECT *, CASE WHEN minutes_depuis_prec IS NULL OR minutes_depuis_prec > 30
                   THEN 1 ELSE 0 END AS nouvelle_session                           -- 1 = début de session
    FROM ecarts
),
numerotes AS (
    SELECT *, SUM(nouvelle_session) OVER (PARTITION BY utilisateur ORDER BY horodatage
                                          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS session
    FROM debuts                                                                    -- cumul des débuts = numéro
)
SELECT utilisateur, session, COUNT(*) AS evenements,
       MIN(horodatage) AS debut, MAX(horodatage) AS fin
FROM numerotes
GROUP BY utilisateur, session
ORDER BY utilisateur, session
""", con)
print(sessions.to_string(index=False))
```

**Ce qu'il faut remarquer**

- L'astuce centrale : le **cumul** d'un indicateur « début de session » numérote les sessions.
- Trois CTE, trois étapes : écart avec l'événement précédent, détection des débuts, numérotation. Puis un `GROUP BY` classique.
- Ce motif sert aussi à détecter des séries (jours consécutifs de connexion, périodes de panne).
