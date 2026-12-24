---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. À quoi sert un pipeline de données ?

Les données utiles à l'analyse sont dispersées : la base de l'application de vente, le fichier Excel de la comptabilité, l'API du transporteur, le CRM… Un **pipeline** les réunit automatiquement, chaque jour ou chaque heure, dans un lieu unique et fiable : l'**entrepôt de données**. Le métier du **data engineer** est de construire et de faire vivre ces pipelines.

Trois étapes :

1. **Extraire** (*Extract*) : lire les données dans les systèmes sources, sans les perturber.
2. **Transformer** (*Transform*) : nettoyer, typer, joindre, agréger, appliquer les règles métier.
3. **Charger** (*Load*) : écrire le résultat dans la cible (entrepôt, base, fichiers).

## 2. ETL ou ELT ?

| | **ETL** | **ELT** |
|---|---|---|
| Ordre | transformer **avant** de charger | charger les données brutes, transformer **dans** l'entrepôt |
| Où se fait le calcul | un serveur ou un script dédié (Python, Spark) | le moteur SQL de l'entrepôt (BigQuery, Snowflake) |
| Données brutes conservées | rarement | oui, dans une zone *raw* / *staging* |
| Outils typiques | scripts Python, Talend, Informatica | Fivetran / Airbyte pour charger, **dbt** pour transformer en SQL |
| Avantage | ne charge que des données propres | rejouer une transformation sans réextraire ; profite de la puissance de l'entrepôt |

Avec l'arrivée des entrepôts cloud, l'ELT est devenu la norme : on charge d'abord, on transforme en SQL ensuite. L'ETL reste pertinent quand les données doivent être filtrées avant d'entrer (données personnelles à anonymiser) ou quand la cible n'a pas de moteur de calcul.

Dans les deux cas, on organise souvent l'entrepôt en **couches** : *raw* (copie brute des sources), *staging* (données nettoyées et typées), *marts* (tables prêtes pour l'analyse, souvent en étoile).

## 3. Extraire

```python-run
import io
import json
import pandas as pd

csv_source = io.StringIO("""id;date;magasin;montant
1;2026-06-01;Rabat;320,50
2;2026-06-01;Fès;85
3;2026-06-02;Rabat;1 250
""")
ventes = pd.read_csv(csv_source, sep=";", dtype=str)              # tout en texte : on type plus tard

reponse_api = '''{"date": "2026-06-02", "taux": [{"devise": "EUR", "mad": 10.82}, {"devise": "USD", "mad": 9.95}]}'''
donnees = json.loads(reponse_api)                                    # avec une vraie API : requests.get(url).json()
taux = pd.json_normalize(donnees, record_path="taux", meta=["date"])
print(ventes, taux, sep="\n\n")
```

Bonnes pratiques d'extraction :

- lire en texte (`dtype=str`) et typer dans la transformation, pour ne rien perdre silencieusement ;
- extraire **le moins possible** : uniquement les nouvelles lignes (chargement incrémental) ;
- conserver une copie de ce qui a été extrait (couche *raw*), pour pouvoir rejouer ;
- gérer les erreurs de la source (délai d'attente, nouvelle tentative, pagination des API).

## 4. Transformer avec des fonctions pures

Une **fonction pure** reçoit des données et renvoie un résultat sans rien modifier d'autre (pas d'écriture de fichier, pas de variable globale). On peut la tester isolément avec un petit DataFrame.

```python-run
import pandas as pd

def typer_ventes(brut):
    """Convertit les colonnes texte d'un export de ventes. Ne modifie pas brut."""
    return brut.assign(
        id=pd.to_numeric(brut["id"], errors="coerce").astype("Int64"),
        date=pd.to_datetime(brut["date"], format="%Y-%m-%d", errors="coerce"),
        magasin=brut["magasin"].str.strip().str.title(),
        montant=pd.to_numeric(brut["montant"].str.replace(" ", "").str.replace(",", "."), errors="coerce"),
    )

brut = pd.DataFrame({"id": ["1", "2"], "date": ["2026-06-01", "2026-06-02"],
                     "magasin": [" rabat", "FÈS"], "montant": ["320,50", "1 250"]})
propre = typer_ventes(brut)
print(propre, propre.dtypes, sep="\n\n")
assert propre["montant"].tolist() == [320.5, 1250.0]          # un test minimal
```

## 5. Charger de façon idempotente

Un pipeline **idempotent** produit le même état final qu'on l'exécute une ou plusieurs fois. C'est indispensable : un pipeline planifié sera relancé (panne, correction, rattrapage). Trois techniques :

| Technique | Principe |
|---|---|
| *Truncate and load* | vider la table puis tout recharger (simple, pour de petites tables) |
| Supprimer puis insérer la partition | `DELETE FROM ventes WHERE date = '2026-06-02'` puis insérer ce jour |
| *Upsert* | insérer, ou mettre à jour si la clé existe déjà (`INSERT ... ON CONFLICT ... DO UPDATE`) |

```python-run
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE ventes (id INTEGER PRIMARY KEY, montant REAL, maj TEXT)")
UPSERT = """
INSERT INTO ventes (id, montant, maj) VALUES (?, ?, ?)
ON CONFLICT (id) DO UPDATE SET montant = excluded.montant, maj = excluded.maj
"""
lot = [(1, 320.5, "2026-06-02"), (2, 85.0, "2026-06-02")]
for _ in range(3):                                               # trois exécutions du même chargement
    con.executemany(UPSERT, lot)
print(con.execute("SELECT * FROM ventes").fetchall())           # toujours 2 lignes

con.executemany(UPSERT, [(2, 95.0, "2026-06-03")])               # une correction arrive
print(con.execute("SELECT * FROM ventes").fetchall())
```

`excluded` désigne la ligne qu'on tentait d'insérer. La syntaxe est identique dans PostgreSQL ; MySQL utilise `ON DUPLICATE KEY UPDATE`.

## 6. Chargement complet ou incrémental ?

- **Complet** : on extrait tout à chaque exécution. Simple et robuste, mais coûteux quand la source grossit.
- **Incrémental** : on n'extrait que ce qui a changé depuis la dernière exécution, repéré par un **filigrane** (*watermark*) : la plus grande date de mise à jour déjà chargée. On le stocke dans une petite table de contrôle.

L'incrémental suppose que la source a une colonne de mise à jour fiable, et il ne voit pas les **suppressions** : un chargement complet périodique (chaque semaine) reste une bonne sécurité.

## 7. Qualité et observabilité

Un pipeline qui charge silencieusement des données fausses est pire qu'un pipeline en panne. On ajoute donc :

- des **contrôles de qualité** avant le chargement : schéma attendu, clés uniques et non nulles, valeurs dans les bornes, volume plausible (une baisse de 90 % du nombre de lignes signale un problème de source) ;
- une stratégie pour les lignes invalides : les **rejeter dans une table de quarantaine**, avec le motif, plutôt que de tout bloquer ou de tout laisser passer ;
- une **journalisation** (module `logging`) : début, fin, nombre de lignes à chaque étape, durée, erreurs.

## À retenir

- Extraire, transformer, charger ; en ELT, on charge le brut puis on transforme dans l'entrepôt.
- Les transformations sont des fonctions pures, testables isolément.
- Un pipeline doit être idempotent : *upsert*, ou suppression puis réinsertion de la partition.
- Le chargement incrémental s'appuie sur un filigrane ; il ne détecte pas les suppressions.
- Contrôles de qualité, quarantaine et journalisation rendent un pipeline digne de confiance.
