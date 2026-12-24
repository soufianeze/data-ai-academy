---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi un orchestrateur ?

Un pipeline réel enchaîne des dizaines d'étapes : extraire trois sources, attendre qu'un fichier arrive, transformer, charger, recalculer les agrégats, envoyer un rapport. Les lancer avec une tâche `cron` par script pose vite des problèmes :

- **dépendances** : la transformation démarre alors que l'extraction n'est pas finie ;
- **échecs** : une API indisponible à 2 h du matin fait échouer tout le pipeline, sans reprise ;
- **historique** : impossible de savoir quel jour a échoué et de le relancer seul ;
- **visibilité** : aucun tableau de bord des exécutions, des durées, des erreurs.

Un **orchestrateur** gère tout cela. **Apache Airflow**, créé chez Airbnb en 2014, est le plus répandu ; Dagster et Prefect en sont des alternatives modernes. Tous reposent sur la même idée : décrire le pipeline comme un **graphe de tâches**, en code Python.

## 2. Le DAG

Un **DAG** (*Directed Acyclic Graph*) est un graphe :

- **orienté** : chaque flèche va d'une tâche vers une tâche qui en dépend ;
- **acyclique** : aucun chemin ne revient à son point de départ (sinon, aucune tâche ne pourrait commencer).

```
extraire_ventes ──┐
                  ├──► transformer ──► charger ──► rapport
extraire_stocks ──┘
```

Les deux extractions sont indépendantes : elles peuvent s'exécuter **en parallèle**. Un ordre d'exécution valide s'appelle un **tri topologique** ; la bibliothèque standard de Python sait le calculer.

```python-run
from graphlib import TopologicalSorter

dag = {                                       # tâche : ensemble de ses tâches amont
    "extraire_ventes": set(),
    "extraire_stocks": set(),
    "transformer": {"extraire_ventes", "extraire_stocks"},
    "charger": {"transformer"},
    "rapport": {"charger"},
}
print(list(TopologicalSorter(dag).static_order()))

trieur = TopologicalSorter(dag)
trieur.prepare()
vague = 1
while trieur.is_active():
    pretes = sorted(trieur.get_ready())       # tâches dont toutes les dépendances sont terminées
    print(f"Vague {vague} (en parallèle) : {pretes}")
    trieur.done(*pretes)
    vague += 1
```

## 3. Un DAG Airflow

Voici le même pipeline écrit pour Airflow avec l'API **TaskFlow** (Airflow 2.4 et plus ; dans Airflow 3, les imports se font depuis `airflow.sdk`). Ce fichier se place dans le dossier `dags/` d'une installation Airflow.

```python
from datetime import datetime, timedelta

from airflow.decorators import dag, task          # Airflow 3 : from airflow.sdk import dag, task


@dag(
    schedule="0 2 * * *",                         # tous les jours à 2 h
    start_date=datetime(2026, 6, 1),
    catchup=False,                                # ne pas rattraper les jours passés
    default_args={"retries": 3, "retry_delay": timedelta(minutes=5)},
    tags=["ventes"],
)
def pipeline_ventes():

    @task
    def extraire_ventes(ds=None):                 # ds : la date logique, injectée par Airflow
        return f"/data/raw/ventes_{ds}.csv"

    @task
    def extraire_stocks(ds=None):
        return f"/data/raw/stocks_{ds}.csv"

    @task
    def transformer(chemin_ventes, chemin_stocks):
        ...                                       # lecture, nettoyage, jointure
        return "/data/staging/ventes_enrichies.parquet"

    @task
    def charger(chemin):
        ...                                       # upsert idempotent dans l'entrepôt

    @task
    def rapport():
        ...

    chemin = transformer(extraire_ventes(), extraire_stocks())   # les dépendances découlent des appels
    charger(chemin) >> rapport()                                  # >> ajoute une dépendance explicite


pipeline_ventes()
```

Vocabulaire Airflow :

| Terme | Sens |
|---|---|
| **Opérateur** | un modèle de tâche : `PythonOperator`, `BashOperator`, `SQLExecuteQueryOperator`… |
| **Capteur** (*sensor*) | une tâche qui **attend** une condition : un fichier présent, une partition disponible |
| **XCom** | un petit message passé d'une tâche à l'autre (ici, les chemins renvoyés) |
| **DAG run** | une exécution du DAG pour une date logique donnée |
| **Task instance** | une exécution d'une tâche dans un DAG run, avec son état |

Les XCom sont stockés dans la base de métadonnées d'Airflow : on y passe des **chemins** ou des identifiants, jamais des DataFrames volumineux.

## 4. Planification : date logique et intervalle de données

C'est la notion la plus déroutante d'Airflow. Un DAG quotidien qui traite les ventes du **1er juin** ne peut s'exécuter qu'**après** la fin du 1er juin. Airflow associe donc à chaque exécution :

- un **intervalle de données** (*data interval*) : du 1er juin 00:00 au 2 juin 00:00 ;
- une **date logique** (*logical date*, anciennement *execution_date*) : le début de l'intervalle, le 1er juin ; c'est elle que donne la variable `{{ ds }}` ;
- un déclenchement réel **à la fin** de l'intervalle, le 2 juin.

```python-run
from datetime import datetime, timedelta

start_date = datetime(2026, 6, 1)
maintenant = datetime(2026, 6, 4, 9, 30)
intervalle = timedelta(days=1)

debut = start_date
while debut + intervalle <= maintenant:          # un intervalle n'est exécuté qu'une fois terminé
    fin = debut + intervalle
    print(f"date logique (ds) = {debut:%Y-%m-%d} | données du {debut:%d/%m %H:%M} au {fin:%d/%m %H:%M} | lancé le {fin:%d/%m}")
    debut = fin
```

Les planifications s'écrivent en **cron** (`minute heure jour_du_mois mois jour_de_semaine`) ou avec des raccourcis :

| Expression | Signification |
|---|---|
| `@daily` ou `0 0 * * *` | chaque jour à minuit |
| `0 2 * * *` | chaque jour à 2 h |
| `0 6 * * 1` | chaque lundi à 6 h |
| `*/15 * * * *` | toutes les 15 minutes |
| `0 3 1 * *` | le 1er de chaque mois à 3 h |

Si `catchup=True` et que la `start_date` est dans le passé, Airflow crée une exécution pour **chaque intervalle manqué**. Le **backfill** consiste à relancer volontairement le DAG sur une période passée, par exemple après correction d'un bug.

## 5. Robustesse

- **Reprises** : `retries=3, retry_delay=timedelta(minutes=5)` relance une tâche échouée ; utile contre les pannes passagères (réseau, API saturée).
- **Règles de déclenchement** (*trigger rules*) : par défaut `all_success`, une tâche ne démarre que si toutes ses tâches amont ont réussi ; sinon elle passe à l'état `upstream_failed`. `all_done` permet par exemple une tâche de nettoyage qui s'exécute quoi qu'il arrive.
- **Idempotence** : une tâche relancée pour la même date logique doit produire le même résultat (chapitre 5). C'est indispensable puisque reprises et backfills relancent des tâches.
- **Atomicité** : une tâche fait **une** chose et l'écrit en entier ou pas du tout.
- **Alertes** : `on_failure_callback`, e-mails ou messages lorsqu'une tâche échoue définitivement.

## 6. L'architecture d'Airflow

| Composant | Rôle |
|---|---|
| **Scheduler** | lit les DAG, crée les exécutions selon la planification, envoie les tâches prêtes à l'exécuteur |
| **Executor / workers** | exécutent les tâches (en local, sur Celery, sur Kubernetes) |
| **Base de métadonnées** | états des DAG runs et des tâches, XCom, connexions (PostgreSQL en production) |
| **Interface web** | graphe des DAG, historique, journaux, relance des tâches |

Le code d'un fichier DAG est relu régulièrement par le scheduler : il ne doit faire **aucun traitement lourd** au niveau du module (pas de requête ni de lecture de fichier en dehors des tâches).

## À retenir

- Un orchestrateur gère dépendances, planification, reprises et supervision.
- Un DAG est un graphe orienté acyclique de tâches ; son ordre d'exécution est un tri topologique.
- La date logique `ds` est le **début** de l'intervalle de données ; l'exécution a lieu à sa fin.
- Reprises, règles de déclenchement et tâches idempotentes rendent le pipeline robuste.
- Les XCom transportent de petites valeurs, pas des jeux de données.
