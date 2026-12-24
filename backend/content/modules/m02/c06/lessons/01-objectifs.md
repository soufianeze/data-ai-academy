---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer le rôle d'un **entrepôt de données** et son architecture (sources, zone de préparation, entrepôt, magasins de données).
2. Distinguer les types de **tables de faits** (transaction, instantané périodique, cumulatif) et les types de **mesures** (additives, semi-additives, non additives).
3. Gérer les **dimensions à évolution lente** (SCD de type 1 et 2) et interroger un historique « à date ».
4. Charger une table de faits avec la recherche des **clés de substitution** et la gestion des **membres inconnus**.
5. Améliorer la performance avec les **index**, le **partitionnement** et les **tables d'agrégats**, et lire un plan d'exécution.
6. Comparer les entrepôts cloud modernes (stockage en colonnes, séparation stockage / calcul).

## Prérequis

Les chapitres 1 à 5 de ce module, en particulier la modélisation en étoile (chapitre 4).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 30 | Vos notes et les exemples exécutés |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 50 min | Des requêtes et chargements modifiés |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 2 h | L'historisation des clients d'une banque |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | L'entrepôt d'une chaîne de pharmacies |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> [!NOTE]
> Les exemples utilisent SQLite pour fonctionner dans votre navigateur. Les concepts (faits, dimensions, SCD, agrégats) sont les mêmes dans BigQuery, Snowflake, Redshift ou PostgreSQL ; seules la syntaxe du partitionnement et les options de stockage changent.
