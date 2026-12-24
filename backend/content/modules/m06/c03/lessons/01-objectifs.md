---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Manipuler des **tenseurs** : forme, type, opérations, diffusion, passage CPU/GPU.
2. Comprendre la **différentiation automatique** (`autograd` en PyTorch, `GradientTape` en TensorFlow).
3. Écrire une **boucle d'entraînement PyTorch** complète : `Dataset`, `DataLoader`, `nn.Module`, perte, optimiseur, modes `train()` et `eval()`.
4. Construire et entraîner un modèle avec **Keras** : `Sequential`, `compile`, `fit`, rappels (*callbacks*).
5. **Suivre** un entraînement (courbes, TensorBoard) et **sauvegarder** puis recharger un modèle.
6. Choisir entre les deux frameworks et organiser un projet de deep learning reproductible.

## Prérequis

Les chapitres 1 et 2 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et une différentiation automatique miniature |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Les boucles d'entraînement PyTorch et Keras |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 2 h | La classification de demandes clients en PyTorch et Keras |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un pipeline d'entraînement reproductible avec suivi et sauvegarde |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : PyTorch et TensorFlow ne s'exécutent pas dans le navigateur. Les blocs exécutables de ce chapitre reproduisent leurs mécanismes en NumPy (tenseurs, différentiation automatique, `DataLoader`, boucle d'entraînement) ; le code PyTorch et Keras est donné dans des blocs à exécuter dans votre environnement local (`pip install torch tensorflow`, ou Google Colab).
