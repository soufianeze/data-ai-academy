---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Définir ce qu'est un agent IA** : un modèle qui choisit lui-même, en boucle, les actions à effectuer avec des outils pour atteindre un objectif, en observant le résultat de chaque action.
2. **Décrire les patrons d'architecture courants** : enchaînement de prompts, routage, parallélisation, orchestrateur et exécutants, évaluateur et optimiseur, agent autonome.
3. **Identifier les risques propres aux agents** : boucles, coûts qui explosent, actions irréversibles, erreurs qui se propagent, injections, et choisir les garde-fous correspondants.
4. Choisir entre un **workflow** (dont le code fixe les étapes) et un **agent** (dont le modèle décide les étapes).

## Prérequis

Le module 9, en particulier le chapitre 5 sur l'appel d'outils.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 45 min | Vos notes et une grille de choix |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 40 min | Un agent de support client complet |
| Exercices progressifs | 1 h | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 45 min | Un workflow et un agent comparés |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Le dossier d'architecture d'un agent |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : dans les blocs exécutables, le « cerveau » de l'agent est un **LLM simulé** : un planificateur à règles auquel on peut injecter un taux d'erreurs de raisonnement. On peut ainsi mesurer, sur des centaines de demandes et de façon reproductible, l'effet de chaque garde-fou. Le code avec un vrai modèle est donné dans des blocs non exécutables.
