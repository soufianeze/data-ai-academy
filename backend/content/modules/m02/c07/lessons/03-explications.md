---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque mécanisme d'Airflow est reproduit ici en Python pur, pour le voir fonctionner pas à pas. Exécutez les blocs, puis modifiez-les.

## Détecter un cycle

Un DAG avec un cycle ne peut pas être exécuté : Airflow refuse de le charger.

```python-run
from graphlib import CycleError, TopologicalSorter

dag = {
    "extraire": set(),
    "transformer": {"extraire", "controler"},
    "controler": {"transformer"},            # erreur de conception : controler dépend de transformer et inversement
}
try:
    print(list(TopologicalSorter(dag).static_order()))
except CycleError as erreur:
    print("DAG invalide, cycle :", " -> ".join(erreur.args[1]))
```

## Lire une expression cron

```python-run
def decrire_cron(expression):
    minute, heure, jour, mois, jour_semaine = expression.split()
    jours = {"*": "tous les jours", "1": "le lundi", "1-5": "du lundi au vendredi", "0": "le dimanche"}
    texte = jours.get(jour_semaine, f"jour de semaine {jour_semaine}")
    if jour != "*":
        texte = f"le {jour} du mois"
    if minute.startswith("*/"):
        return f"toutes les {minute[2:]} minutes"
    return f"{texte} à {int(heure):02d}:{int(minute):02d}"

for expression in ["0 2 * * *", "30 6 * * 1-5", "0 3 1 * *", "*/15 * * * *"]:
    print(f"{expression:<14} -> {decrire_cron(expression)}")
```

Cette fonction n'est qu'un aide-mémoire : en Python, la bibliothèque `croniter` (utilisée par Airflow) interprète toutes les formes du cron.

## Les variables de gabarit

Airflow remplace dans les paramètres des opérateurs des **gabarits** Jinja : `{{ ds }}` (date logique `AAAA-MM-JJ`), `{{ ds_nodash }}` (`AAAAMMJJ`), `{{ data_interval_start }}`, `{{ data_interval_end }}`.

```python-run
from datetime import date, timedelta

def contexte(date_logique):
    return {"ds": date_logique.isoformat(), "ds_nodash": date_logique.strftime("%Y%m%d"),
            "data_interval_end": (date_logique + timedelta(days=1)).isoformat()}

gabarit = "SELECT * FROM ventes WHERE date >= '{{ ds }}' AND date < '{{ data_interval_end }}'"
fichier = "s3://lac/raw/ventes/{{ ds_nodash }}.csv"
ctx = contexte(date(2026, 6, 1))
for texte in (gabarit, fichier):
    for cle, valeur in ctx.items():
        texte = texte.replace("{{ " + cle + " }}", valeur)
    print(texte)
```

Grâce aux gabarits, la même tâche traite **la bonne partition** quelle que soit la date de l'exécution, y compris lors d'un backfill. Écrire `date.today()` dans une tâche est au contraire une erreur classique : le backfill d'avril traiterait les données d'aujourd'hui.

## Les reprises avec délai croissant

```python-run
import random

random.seed(3)

def appeler_api():
    if random.random() < 0.6:                       # l'API échoue 6 fois sur 10
        raise ConnectionError("délai dépassé")
    return {"lignes": 1250}

def avec_reprises(fonction, retries=4, delai_initial=30):
    for tentative in range(1, retries + 2):
        try:
            resultat = fonction()
            print(f"tentative {tentative} : succès")
            return resultat
        except ConnectionError as erreur:
            if tentative > retries:
                print(f"tentative {tentative} : échec définitif ({erreur})")
                raise
            attente = delai_initial * 2 ** (tentative - 1)          # 30 s, 60 s, 120 s...
            print(f"tentative {tentative} : échec ({erreur}), nouvelle tentative dans {attente} s")

print(avec_reprises(appeler_api))
```

Dans Airflow : `retries=4, retry_delay=timedelta(seconds=30), retry_exponential_backoff=True`. Le délai croissant laisse au service le temps de se rétablir.

## Les règles de déclenchement

```python-run
etats_amont = {"extraire_api": "success", "extraire_fichier": "failed"}

def decider(regle, etats):
    valeurs = list(etats.values())
    if regle == "all_success":
        return "run" if all(v == "success" for v in valeurs) else "upstream_failed"
    if regle == "all_done":
        return "run"                                              # toutes terminées, peu importe l'état
    if regle == "one_success":
        return "run" if any(v == "success" for v in valeurs) else "upstream_failed"
    if regle == "one_failed":
        return "run" if any(v == "failed" for v in valeurs) else "skipped"

for tache, regle in [("transformer", "all_success"), ("nettoyer_fichiers_temp", "all_done"),
                     ("rapport_partiel", "one_success"), ("alerter_equipe", "one_failed")]:
    print(f"{tache:<24} ({regle:<11}) -> {decider(regle, etats_amont)}")
```

## XCom : passer des métadonnées, pas des données

```python-run
xcom = {}                                                          # la base de métadonnées, simplifiée

def extraire(ds):
    chemin = f"/lac/raw/ventes/{ds}.csv"
    # ... écriture du fichier ...
    xcom[("extraire", ds)] = {"chemin": chemin, "lignes": 10450}    # quelques octets

def transformer(ds):
    info = xcom[("extraire", ds)]
    print(f"transformer lit {info['chemin']} ({info['lignes']} lignes annoncées)")

extraire("2026-06-01")
transformer("2026-06-01")
```

La tâche suivante relit les données dans le stockage (fichier, table) à partir du chemin. Mettre un DataFrame de 10 000 lignes dans un XCom surchargerait la base de métadonnées d'Airflow.
