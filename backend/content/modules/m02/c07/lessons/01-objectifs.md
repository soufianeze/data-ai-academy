---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer pourquoi un pipeline de données a besoin d'un **orchestrateur**, et ce qu'apporte Apache Airflow.
2. Décrire un pipeline sous forme de **DAG** (graphe orienté acyclique) : tâches, dépendances, ordre d'exécution.
3. Écrire un DAG Airflow avec l'API TaskFlow (`@dag`, `@task`) et des opérateurs.
4. Comprendre la **planification** : expressions cron, date logique, intervalle de données, rattrapage (*catchup*) et *backfill*.
5. Rendre un pipeline robuste : **reprises** (*retries*), règles de déclenchement, tâches **idempotentes**, alertes.
6. Superviser les exécutions : états des tâches, journaux, durées, relance d'une tâche en échec.

## Prérequis

Les chapitres 1 à 6 de ce module, en particulier ETL et ELT (chapitre 5) : un DAG orchestre précisément ces étapes.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 30 | Vos notes et les simulations exécutées |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 50 min | Un mini-orchestrateur modifié |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 2 h | L'orchestration du pipeline d'une coopérative |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un mini-orchestrateur et le DAG Airflow correspondant |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> [!NOTE]
> Airflow est un serveur : il ne s'exécute pas dans votre navigateur. Les DAG Airflow du chapitre sont donc présentés comme du code à lire et à installer chez vous, tandis que les blocs exécutables **simulent** en Python pur les mécanismes d'un orchestrateur (ordre des tâches, reprises, dates logiques). Comprendre ces mécanismes est le meilleur moyen de bien utiliser Airflow, Dagster ou Prefect.
