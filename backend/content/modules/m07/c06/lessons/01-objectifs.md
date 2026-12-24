---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Appeler une **API de LLM** : messages et rôles, paramètres (`max_tokens`, température, séquences d'arrêt), lecture de la réponse et de l'usage en jetons.
2. Gérer la **clé d'API** de façon sécurisée et traiter les **erreurs** (limites de débit, pannes, délais) avec des **réessais** à attente exponentielle.
3. Appliquer les techniques de **prompt engineering** : consignes claires, rôle, contexte délimité, exemples (*few-shot*), format de sortie imposé, raisonnement pas à pas, découpage en étapes.
4. Valider et **analyser** les sorties d'un modèle (JSON, étiquettes attendues) et prévoir un repli.
5. **Évaluer** et itérer sur des prompts avec un jeu de test, des métriques et un suivi des versions.
6. Maîtriser **coût** et **latence**, et connaître le risque d'**injection de prompt**.

## Prérequis

Les chapitres 2 (tokenization) et 4 (génération) de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 30 | Vos notes et des prompts construits par programme |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un client d'API robuste, testé sans réseau |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 30 | L'évaluation de trois versions d'un prompt de classification |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un client de LLM fiable : réessais, cache, budget |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : les appels réseau vers une API ne sont pas possibles depuis le navigateur, et une clé d'API ne doit jamais y figurer. Les blocs exécutables utilisent un **modèle simulé** qui imite les réponses et les erreurs d'une API ; les blocs à exécuter localement montrent les vrais SDK. Cette séparation est aussi une bonne pratique : votre code doit pouvoir être testé sans appel payant.
