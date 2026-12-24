---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Connecter un agent à SQL Server en lecture seule via MCP** : un compte dédié aux droits minimaux, un serveur MCP qui expose le schéma et l'exécution de requêtes, un agent qui traduit les questions en SQL.
2. **Contrôler les requêtes générées** : une seule instruction `SELECT`, des tables et colonnes autorisées, une limite de lignes, un délai d'expiration, et une seconde barrière dans la base elle-même.
3. **Intégrer des outils externes** (taux de change, API métier) à côté de la base, et produire des réponses honnêtes : requête citée, résultat vide ou tronqué signalé.
4. **Évaluer un agent SQL** : exactitude par comparaison des résultats avec des requêtes de référence, batterie d'attaques, coût en appels.

## Prérequis

Le module 2 (SQL), le chapitre 5 du module 9 (appel d'outils) et les chapitres 5 et 6 de ce module (MCP).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 50 min | Vos notes et une checklist de sécurité |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un agent SQL protégé par deux barrières |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | Un agent de reporting avec un outil externe |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 5 h en autonomie | Un agent SQL audité et évalué |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : SQL Server ne peut pas tourner dans le navigateur. Les blocs exécutables utilisent **SQLite** (module `sqlite3`) pour jouer son rôle : les principes (compte en lecture seule, contrôle des requêtes, limite de lignes, délai d'expiration) sont les mêmes, seule la syntaxe change par endroits (`LIMIT` au lieu de `TOP`). Le code pour SQL Server (`pyodbc`, rôles, vues) figure dans des blocs non exécutables. Le modèle de langage est simulé.
