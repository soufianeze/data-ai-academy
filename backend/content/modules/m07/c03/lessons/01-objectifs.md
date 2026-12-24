---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer ce qu'est un **embedding** : un vecteur dense qui place les mots (ou les textes) de sens proche à des positions proches.
2. Énoncer l'**hypothèse distributionnelle** et la relier aux méthodes de co-occurrence et à **Word2Vec**.
3. Dérouler l'entraînement **skip-gram avec échantillonnage négatif** et l'avoir programmé une fois.
4. Mesurer une **similarité cosinus**, chercher les plus proches voisins, résoudre des **analogies**.
5. Construire des **embeddings de phrases** (moyenne de mots, modèles de type Sentence-BERT) et les utiliser pour la recherche sémantique et la classification.
6. Connaître les **limites** : un vecteur par mot quel que soit le contexte, biais appris, dépendance au corpus.

## Prérequis

Les chapitres 1 et 2 de ce module, et les bases de l'algèbre linéaire (produit scalaire, norme).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et des similarités calculées à la main |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un Word2Vec programmé en NumPy |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 30 | Les embeddings d'un catalogue de produits |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un moteur de recherche sémantique pour une FAQ |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : `gensim` et `sentence-transformers` ne s'exécutent pas dans le navigateur. Les blocs exécutables programment Word2Vec en NumPy ; les blocs à exécuter localement montrent les bibliothèques réelles.
