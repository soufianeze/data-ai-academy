---
title: Explications et exemples concrets
kind: explications
duration: 50
---

Chaque notion est illustrée par un cas réel de data engineering. Exécutez les blocs, puis modifiez-les.

## Aplatir une réponse d'API imbriquée

Les API renvoient souvent du JSON imbriqué : une commande contient un client et une liste d'articles.

```python-run
import json
import pandas as pd

reponse = json.loads('''{
  "page": 1, "pages_total": 1,
  "commandes": [
    {"id": 501, "date": "2026-06-10", "client": {"id": 7, "ville": "Rabat"},
     "articles": [{"sku": "THE-01", "qte": 2, "prix": 45.0}, {"sku": "DAT-02", "qte": 1, "prix": 95.0}]},
    {"id": 502, "date": "2026-06-10", "client": {"id": 9, "ville": "Fès"},
     "articles": [{"sku": "SAV-03", "qte": 4, "prix": 25.0}]}
  ]
}''')
commandes = pd.json_normalize(reponse["commandes"])                         # client.id, client.ville deviennent des colonnes
lignes = pd.json_normalize(reponse["commandes"], record_path="articles", meta=["id"], meta_prefix="commande_")
print(commandes.drop(columns="articles"), lignes, sep="\n\n")
```

`json_normalize` aplatit les objets imbriqués (`client.ville`) ; `record_path` déplie une liste en lignes, `meta` recopie les champs du parent. On obtient directement deux tables normalisées : commandes et lignes.

## La pagination d'une API

```python-run
def api_simulee(page):
    """Simule une API qui renvoie 3 éléments par page sur 3 pages."""
    donnees = list(range(1, 9))
    debut = (page - 1) * 3
    return {"page": page, "pages_total": 3, "resultats": donnees[debut:debut + 3]}

tout = []
page = 1
while True:
    reponse = api_simulee(page)
    tout.extend(reponse["resultats"])
    if page >= reponse["pages_total"]:
        break
    page += 1
print(tout)
```

Oublier la pagination est une erreur classique : le pipeline ne charge que la première page sans le moindre message d'erreur. Un contrôle de volume l'aurait détecté.

## Rejeter plutôt que bloquer : la quarantaine

```python-run
import pandas as pd

lot = pd.DataFrame({"id": [1, 2, 3, 3, None], "montant": [120.0, -5.0, 80.0, 80.0, 40.0]})
regles = {
    "id manquant": lot["id"].isna(),
    "id en double": lot["id"].duplicated(keep="first") & lot["id"].notna(),
    "montant négatif": lot["montant"] < 0,
}
motifs = pd.Series("", index=lot.index)
for nom, masque in regles.items():
    motifs[masque] = motifs[masque] + nom + "; "
quarantaine = lot[motifs != ""].assign(motif=motifs[motifs != ""].str.rstrip("; "))
valides = lot[motifs == ""]
print("Valides :", valides, "Quarantaine :", quarantaine, sep="\n")
```

Les lignes valides sont chargées, les autres partent en quarantaine **avec leur motif** pour être corrigées à la source. Le pipeline n'est pas bloqué par une ligne isolée, mais un seuil peut l'arrêter si le taux de rejet devient anormal.

## Un contrôle de volume

```python-run
historique = [10450, 10120, 10890, 10630, 10380]               # nombre de lignes des derniers jours
aujourd_hui = 1240

moyenne = sum(historique) / len(historique)
ecart = (aujourd_hui - moyenne) / moyenne
print(f"Moyenne : {moyenne:.0f} lignes, aujourd'hui : {aujourd_hui} ({ecart:+.0%})")
if abs(ecart) > 0.5:
    print("ALERTE : volume anormal, chargement suspendu")
```

Ce contrôle simple détecte une extraction partielle, un fichier tronqué ou une pagination oubliée.

## ELT : transformer en SQL dans l'entrepôt

```python-run
import sqlite3
import pandas as pd

con = sqlite3.connect(":memory:")
brut = pd.DataFrame({"id": ["1", "2", "3"], "date": ["2026-06-01", "01/06/2026", "2026-06-02"],
                     "magasin": [" rabat", "FES", "Rabat"], "montant": ["320,5", "85", "abc"]})
brut.to_sql("raw_ventes", con, index=False)                    # E + L : le brut est chargé tel quel

con.executescript("""
DROP TABLE IF EXISTS stg_ventes;
CREATE TABLE stg_ventes AS                                     -- T : transformation en SQL
SELECT CAST(id AS INTEGER) AS id,
       CASE WHEN date LIKE '__/__/____'
            THEN substr(date, 7, 4) || '-' || substr(date, 4, 2) || '-' || substr(date, 1, 2)
            ELSE date END AS date,
       upper(substr(trim(magasin), 1, 1)) || lower(substr(trim(magasin), 2)) AS magasin,
       CAST(replace(montant, ',', '.') AS REAL) AS montant,
       montant GLOB '*[0-9]*' AS montant_valide
FROM raw_ventes;
""")
print(pd.read_sql("SELECT * FROM stg_ventes", con))
```

La table brute reste intacte : on peut corriger la transformation et la rejouer sans réextraire. C'est le principe des outils comme **dbt**, où chaque modèle est une requête `SELECT` versionnée et testée.

## Journaliser un pipeline

```python-run
import logging
import time

journal = logging.getLogger("pipeline_ventes")
journal.handlers.clear()
gestionnaire = logging.StreamHandler()
gestionnaire.setFormatter(logging.Formatter("%(asctime)s %(levelname)-7s %(name)s : %(message)s", "%H:%M:%S"))
journal.addHandler(gestionnaire)
journal.setLevel(logging.INFO)
journal.propagate = False

debut = time.perf_counter()
journal.info("extraction terminée : %d lignes", 10450)
journal.warning("%d lignes mises en quarantaine", 12)
journal.info("chargement terminé en %.2f s", time.perf_counter() - debut)
```

Les niveaux (`DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`) permettent de filtrer les messages. En production, les journaux sont envoyés vers un outil de supervision qui déclenche des alertes.
