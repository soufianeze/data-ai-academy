---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer pourquoi un tableau NumPy (`ndarray`) est beaucoup plus rapide qu'une liste Python pour le calcul.
2. Créer des tableaux (`array`, `arange`, `linspace`, `zeros`, `ones`, `random`) et lire leurs attributs `shape`, `ndim`, `dtype`.
3. Indexer et découper des tableaux à une et deux dimensions, y compris avec des **masques booléens** et des listes d'indices.
4. Remplacer des boucles par des **opérations vectorisées** et des fonctions universelles (`np.sqrt`, `np.exp`, `np.where`…).
5. Comprendre et utiliser le **broadcasting** pour combiner des tableaux de formes différentes.
6. Calculer des statistiques par ligne ou par colonne avec le paramètre `axis`.
7. Restructurer des tableaux (`reshape`, `concatenate`, `stack`, transposition) et faire un premier calcul matriciel.

## Prérequis

Les chapitres 1 à 3. Quelques souvenirs de calcul (moyenne, pourcentage) suffisent ; l'algèbre linéaire sera approfondie au module 3.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 30 | Vos notes et les exemples exécutés |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 1 h | Des démonstrations modifiées dans l'éditeur |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 2 h | L'analyse vectorisée de relevés de température |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un simulateur de portefeuille d'investissement |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> [!TIP]
> Avec NumPy, la question à se poser devant chaque boucle `for` est : « puis-je appliquer cette opération au tableau entier d'un coup ? » La réponse est presque toujours oui.
