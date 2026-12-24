---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Décrire l'architecture d'un modèle **GPT** : embeddings de jetons et de positions, pile de blocs Transformer à **attention causale**, tête de langage.
2. Distinguer les familles **encodeur** (BERT), **décodeur** (GPT) et **encodeur-décodeur** (T5) et leurs objectifs de pré-entraînement.
3. Expliquer la **génération autorégressive** jeton par jeton et le rôle du **cache KV**.
4. Régler la **température**, le **top-k** et le **top-p** et prévoir leur effet sur le texte produit.
5. Mesurer un modèle de langage par sa **perplexité**.
6. Estimer le nombre de paramètres et la mémoire d'un modèle à partir de sa configuration.

## Prérequis

Le chapitre 6 du module 6 (introduction aux Transformers) et les chapitres 1 à 3 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et des distributions échantillonnées à la main |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un GPT miniature en NumPy et sa boucle de génération |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 30 | Le réglage de la génération d'un assistant de rédaction |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un modèle d'autocomplétion évalué par perplexité |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : PyTorch et `transformers` ne s'exécutent pas dans le navigateur. Les blocs exécutables construisent un GPT miniature en NumPy et des modèles de langage n-grammes ; les blocs à exécuter localement montrent les bibliothèques réelles.
