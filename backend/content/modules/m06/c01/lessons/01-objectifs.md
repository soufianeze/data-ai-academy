---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer le passage du **neurone biologique** au **neurone artificiel** : entrées, poids, biais, somme pondérée, activation.
2. Dérouler l'algorithme d'apprentissage du **perceptron** et connaître sa limite (le problème du « ou exclusif »).
3. Choisir une **fonction d'activation** (sigmoïde, tangente hyperbolique, ReLU, softmax) selon la couche et la tâche.
4. Décrire un **perceptron multicouche** (MLP) : couches, neurones, nombre de paramètres.
5. Calculer une **propagation avant** à la main et en NumPy, sous forme matricielle, pour un lot d'exemples.
6. Entraîner un premier réseau avec `MLPClassifier` de scikit-learn et lire ses courbes d'apprentissage.

## Prérequis

L'algèbre linéaire (module 3, chapitre 6) et la régression logistique (module 5, chapitre 2).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et un perceptron codé à la main |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Une propagation avant matricielle |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 30 | La reconnaissance de chiffres manuscrits |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un réseau pour prévoir la qualité d'une production industrielle |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : PyTorch et TensorFlow ne fonctionnent pas dans le navigateur. Dans ce module, les blocs exécutables utilisent NumPy et scikit-learn, ce qui permet de voir chaque calcul. Le code équivalent en PyTorch ou Keras est donné à part, à exécuter dans votre environnement local.
