---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Générer des embeddings** de documents et choisir une mesure de similarité (cosinus, produit scalaire, distance euclidienne).
2. Expliquer pourquoi la recherche exacte ne passe pas à l'échelle et comment fonctionnent les index **approximatifs** : IVF, HNSW, quantification.
3. Mesurer le compromis entre **rappel** et **vitesse** d'un index approximatif.
4. **Indexer et interroger ChromaDB** (collections, métadonnées, persistance) et **FAISS** (index plats, IVF, HNSW).
5. **Filtrer avec des métadonnées** : préfiltrage, post-filtrage, et leurs pièges.
6. Choisir une base vectorielle selon le volume, l'hébergement et les besoins de filtrage.

## Prérequis

Les chapitres 1 et 2 de ce module, et les embeddings (module 7, chapitre 3).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et une recherche vectorielle en NumPy |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un index IVF complet et ses mesures |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | Le réglage d'un index approximatif |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Une mini base vectorielle avec filtres et persistance |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : ChromaDB et FAISS ne s'exécutent pas dans le navigateur. Les blocs exécutables implémentent en NumPy les mêmes algorithmes (recherche exacte, IVF, quantification, filtres), et les blocs à exécuter localement montrent le code équivalent avec les deux bibliothèques.
