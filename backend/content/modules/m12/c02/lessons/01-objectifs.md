---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Construire le pipeline de données du projet** : lire des exports imparfaits, les charger de façon idempotente et conserver une trace de chaque ligne.
2. **Modéliser les données pour l'analyse et l'IA** : un schéma en étoile pour analyser, une table d'entraînement sans fuite du futur pour prévoir.
3. **Contrôler la qualité des données** : des contrôles automatiques qui bloquent la publication d'une journée douteuse.

## Prérequis

Le chapitre 1 de ce module, SQL (module 2), et le data engineering (modules 3 et 4).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 50 min | Le schéma de votre entrepôt |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un pipeline, un test de relance et cinq contrôles de qualité |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 1 h | La table d'entraînement de Pédalia |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 4 h en autonomie | Un pipeline incrémental avec quarantaine |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : les exports de caisse et la météo de Pédalia sont simulés, avec des défauts volontaires. L'entrepôt est une base SQLite en mémoire : le SQL présenté fonctionne, à de petites différences près, sur PostgreSQL ou SQL Server.
