---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer pourquoi un réseau dense est inadapté aux images et ce qu'apportent les **convolutions** : connexions locales, partage des poids, invariance par translation.
2. Calculer une **convolution** à la main : noyau, pas (*stride*), remplissage (*padding*), taille de sortie, nombre de paramètres.
3. Expliquer le **pooling** et la construction hiérarchique des caractéristiques (bords, motifs, objets).
4. Situer les **architectures classiques** : LeNet, AlexNet, VGG, ResNet (connexions résiduelles), MobileNet.
5. Entraîner un CNN de classification d'images en **PyTorch** et en **Keras**, avec **augmentation de données**.
6. Utiliser un **modèle pré-entraîné** par apprentissage par transfert : extraction de caractéristiques puis ajustement fin.

## Prérequis

Les chapitres 1 à 3 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et des convolutions calculées en NumPy |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un CNN complet et un transfert d'apprentissage |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 30 | La détection de défauts sur des pièces usinées |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Le tri automatique de déchets par transfert d'apprentissage |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : les convolutions sont programmées en NumPy dans les blocs exécutables, pour voir chaque calcul. L'entraînement de vrais CNN se fait en PyTorch ou Keras, de préférence sur GPU (Google Colab en propose gratuitement).
