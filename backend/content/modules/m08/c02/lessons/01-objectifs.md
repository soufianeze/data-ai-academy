---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Décrire les **deux phases** d'un système RAG : l'indexation (charger, découper, vectoriser, indexer) et l'interrogation (rechercher, construire le prompt, générer, citer).
2. Construire un **prompt augmenté** : consignes, passages numérotés, obligation de citer, droit de répondre « je ne sais pas ».
3. Comparer **RAG et fine-tuning** et savoir quand les combiner.
4. Connaître les **variantes** : réécriture de la requête, requêtes multiples, HyDE, documents parents, RAG agentique, graphes de connaissances.
5. Identifier les **modes de défaillance** d'un RAG et l'étape responsable de chacun.
6. **Dimensionner** une architecture RAG : volume, stockage, coût et latence par requête.

## Prérequis

Le chapitre 1 de ce module et le module 7 (embeddings, API de LLM).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 30 | Vos notes et un premier prompt augmenté |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un RAG complet en Python |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | Le dimensionnement d'une architecture RAG |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un assistant RAG sur un règlement, évalué |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : dans les blocs exécutables, la recherche utilise TF-IDF (scikit-learn) à la place d'un modèle d'embeddings, et la génération est **extractive** (la phrase la plus pertinente des passages, citée) à la place d'un LLM. L'architecture est identique : seules ces deux briques changent en production, comme le montrent les blocs à exécuter localement.
