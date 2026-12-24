---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Déployer une API FastAPI conteneurisée** sur une plateforme de conteneurs gérée : image immuable, sondes de santé, révisions, répartition du trafic, déploiement progressif et retour arrière.
2. **Gérer les secrets et la configuration** selon les principes des applications « douze facteurs » : configuration par l'environnement, validation au démarrage, secrets dans un coffre, rotation sans redéploiement du code.
3. **Comprendre la mise à l'échelle** : horizontale ou verticale, réglages d'une mise à l'échelle automatique (minimum, maximum, cible), démarrages à froid, compromis entre coût et qualité de service.

## Prérequis

L'API FastAPI du module 9, les chapitres 2 (Docker) et 4 (CI/CD) de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 55 min | Vos notes et une carte des services cloud |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Une plateforme simulée, un comparatif de mises à l'échelle et un déploiement canari |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | Le dimensionnement d'une API de prédiction |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 4 h en autonomie | Un orchestrateur de déploiement avec garde-fous |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : aucun compte cloud n'est nécessaire. Les blocs exécutables simulent une plateforme de conteneurs (révisions, sondes, trafic, coffre de secrets, mise à l'échelle) ; les coûts utilisent un prix fictif de 0,06 € par instance et par heure, pour comparer des réglages, pas pour budgéter. Le vrai code FastAPI et les commandes des fournisseurs figurent dans des blocs non exécutables.
