---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Construire un jeu d'évaluation** : questions représentatives, réponses de référence, passages attendus, cas hors périmètre et cas difficiles.
2. Mesurer la **recherche** (rappel@k, MRR) et la **génération** séparément.
3. Mesurer la **pertinence** et l'**exactitude** des réponses (correspondance avec la référence, F1 sur les mots).
4. Mesurer la **fidélité** : chaque affirmation de la réponse est-elle appuyée par les passages fournis ?
5. Utiliser un **LLM comme juge**, et vérifier son accord avec des annotations humaines (kappa de Cohen).
6. **Diagnostiquer** les erreurs : recherche ou génération, et suivre les mesures d'une version à l'autre.

## Prérequis

Les chapitres 2 à 5 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et un premier jeu d'évaluation |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un évaluateur complet de RAG |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | La validation d'un juge automatique |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Le rapport d'évaluation de deux versions d'un assistant |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : les réponses évaluées dans les blocs exécutables sont des réponses enregistrées d'assistants (fictives) ; les mesures (F1, fidélité, accord) sont calculées en Python. Les blocs à exécuter localement montrent un juge LLM réel et la bibliothèque RAGAS.
