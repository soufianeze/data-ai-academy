---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer le principe du **boosting** : des modèles faibles ajoutés **séquentiellement**, chacun corrigeant les erreurs des précédents.
2. Comprendre le **gradient boosting** : chaque arbre est ajusté sur les **résidus** (le gradient négatif de la perte).
3. Régler les hyperparamètres essentiels : **taux d'apprentissage**, nombre d'arbres, profondeur, sous-échantillonnage, régularisation.
4. Utiliser l'**arrêt anticipé** (*early stopping*) sur un jeu de validation.
5. Entraîner des modèles avec **scikit-learn** (`HistGradientBoosting`) et **XGBoost** (`XGBClassifier`, `XGBRegressor`).
6. Comparer **boosting** et **bagging** : biais, variance, sensibilité aux réglages.

## Prérequis

Les chapitres 1 à 3 de ce module.

> [!NOTE]
> XGBoost n'est pas disponible dans l'environnement Python de votre navigateur. Les blocs exécutables utilisent les modèles de gradient boosting de scikit-learn, qui reposent sur le même principe. Les exemples XGBoost sont à exécuter dans un notebook Jupyter après `pip install xgboost`.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et un boosting codé à la main |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 40 min | Un modèle avec arrêt anticipé |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 2 h | La détection de fraude à la carte bancaire |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | La prévision de la demande de vélos en libre-service |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.
