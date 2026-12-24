---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Expliquer images, conteneurs et couches** : ce que contient une image, comment le cache de construction fonctionne, ce qui distingue un conteneur d'une machine virtuelle.
2. **Écrire un Dockerfile optimisé** pour une application Python de données : image de base adaptée, ordre des instructions favorable au cache, `.dockerignore`, construction multi-étapes, utilisateur non root, forme JSON de `CMD`.
3. **Orchestrer plusieurs services avec docker compose** : API, base de données, cache, tâches de fond ; dépendances et contrôles de santé.
4. **Gérer volumes, réseaux et variables d'environnement** sans jamais mettre de secret dans une image.

## Prérequis

Le chapitre 1 de ce module (Git) et un premier contact avec FastAPI (module 9). Pour les commandes réelles, installez Docker Desktop (ou Docker Engine sous Linux).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 50 min | Vos notes et un aide-mémoire des commandes |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un constructeur d'images simulé, un linter et un compose simulé |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 1 h | Le Dockerfile d'une API de prédiction, optimisé et mesuré |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 4 h en autonomie | Un validateur de fichiers docker compose |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : Docker ne s'exécute pas dans le navigateur. Les blocs exécutables simulent la construction d'images (couches, cache, tailles approximatives) et le démarrage de services compose. Les tailles et durées viennent d'un modèle simplifié : elles donnent des ordres de grandeur, pas des mesures. Les vrais Dockerfile et fichiers compose figurent dans des blocs non exécutables.
