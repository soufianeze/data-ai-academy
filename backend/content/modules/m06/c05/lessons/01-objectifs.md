---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer ce qu'est une **donnée séquentielle** (texte, série temporelle, signal) et pourquoi l'ordre compte.
2. Décrire un **réseau récurrent** (RNN) : état caché, partage des poids dans le temps, déroulement.
3. Expliquer la **rétropropagation dans le temps** et le problème des gradients qui s'évanouissent ou explosent sur les longues séquences.
4. Comprendre les **portes** d'un **LSTM** et d'un **GRU** et ce qu'elles résolvent.
5. Préparer des séquences : **fenêtres glissantes**, remplissage, embeddings de mots ; choisir une configuration (un-vers-un, plusieurs-vers-un, séquence-vers-séquence).
6. Entraîner un LSTM en **PyTorch** et en **Keras** pour une prévision de série temporelle et une classification de texte.

## Prérequis

Les chapitres 1 à 4 de ce module, et le chapitre sur les séries temporelles du module 4.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et un RNN programmé en NumPy |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un LSTM de prévision et l'expérience de la mémoire |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 30 | La prévision de la production d'un parc solaire |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | La détection d'anomalies sur des capteurs de moteurs |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note** : les RNN et LSTM ont été largement remplacés par les Transformers en traitement du langage (chapitre suivant). Ils restent très utilisés pour les séries temporelles, les signaux et les systèmes embarqués, et leurs idées (état, portes, mémoire) sont indispensables pour comprendre la suite.
