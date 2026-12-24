---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer les forces et faiblesses de la recherche **par mots-clés** (BM25) et de la recherche **sémantique** (embeddings).
2. Implémenter **BM25** et comprendre ses paramètres $k_1$ et $b$.
3. Mettre en place une **recherche hybride** : fusion par rangs (RRF) ou combinaison pondérée de scores normalisés.
4. Améliorer la précision avec un **reranker** (cross-encoder) appliqué aux meilleurs candidats.
5. **Régler le nombre de documents** récupérés à chaque étape : candidats pour le reranker, passages fournis au LLM.
6. Mesurer les gains avec rappel@k, MRR et nDCG.

## Prérequis

Les chapitres 2 à 4 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et un BM25 en Python |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un pipeline hybride avec reranking |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | Le réglage d'une recherche hybride |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un moteur de recherche de FAQ en trois étages |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : dans les blocs exécutables, la recherche « sémantique » s'appuie sur un petit dictionnaire de synonymes et une analyse sémantique latente (LSA, scikit-learn), et le reranker sur une fonction de pertinence qui compare finement question et passage. Les blocs à exécuter localement montrent les vrais modèles (sentence-transformers, cross-encoders).
