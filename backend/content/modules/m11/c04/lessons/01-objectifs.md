---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Écrire un workflow GitHub Actions** : déclencheurs (`push`, `pull_request`, étiquettes, filtres de chemins), jobs, dépendances (`needs`), matrices, conditions, cache.
2. **Automatiser tests et contrôles de qualité** : linter, formatage, tests sur plusieurs versions de Python, seuil de couverture, protection de la branche principale.
3. **Automatiser la construction et la publication d'images** Docker, avec une stratégie d'étiquettes claire et des secrets bien gérés.

## Prérequis

Les chapitres 1 (Git et GitHub) et 2 (Docker) de ce module, et des tests pytest (module 1).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 45 min | Vos notes et un schéma de votre pipeline |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 40 min | Un moteur de workflows simulé, des barrières de qualité et une publication d'images |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 1 h | Le pipeline complet d'une API de prédiction |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 4 h en autonomie | Un auditeur de workflows GitHub Actions |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : GitHub Actions s'exécute sur les serveurs de GitHub. Les blocs exécutables simulent le moteur de workflows (déclencheurs, ordre des jobs, matrices, conditions, cache, masquage des secrets) avec des commandes simulées. Les durées sont des ordres de grandeur. Les vrais fichiers de workflow YAML figurent dans des blocs non exécutables.
