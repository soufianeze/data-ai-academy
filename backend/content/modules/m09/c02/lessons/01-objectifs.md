---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Concevoir une API REST cohérente** : ressources, verbes HTTP, codes de statut, idempotence, pagination, versionnement, format des erreurs.
2. **Développer une API avec FastAPI et Pydantic** : routes, paramètres de chemin et de requête, corps validés, modèles de réponse.
3. Utiliser les **dépendances** de FastAPI pour l'authentification, la connexion à la base et les quotas.
4. Exploiter la **documentation OpenAPI** générée automatiquement.
5. **Tester une API automatiquement** avec `TestClient` et pytest.
6. Comprendre ce que fait un framework web en reconstruisant ses mécanismes essentiels.

## Prérequis

Python (fonctions, décorateurs, classes, annotations de type) et le chapitre 1 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 30 | Vos notes et la conception d'une API |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 1 h 15 | Un mini-framework web |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | Une API de tickets et ses tests |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 5 h en autonomie | Une API de gestion de documents |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : un serveur web ne peut pas tourner dans le navigateur. Les blocs exécutables reconstruisent les mécanismes de FastAPI (routage, validation, dépendances, client de test) en Python pur ; le vrai code FastAPI, à lancer en local avec `uvicorn`, est donné dans les blocs non exécutables.
