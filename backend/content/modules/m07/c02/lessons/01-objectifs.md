---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer ce qu'est un **jeton** (*token*) et pourquoi les modèles de langage ne lisent ni des lettres ni des mots.
2. Comparer les tokenizations par **mots**, par **caractères** et par **sous-mots**, et leurs compromis (taille du vocabulaire, mots inconnus, longueur des séquences).
3. Dérouler l'algorithme **BPE** (*Byte Pair Encoding*) et le découpage **WordPiece** ; connaître SentencePiece et les tokenizations par octets.
4. **Compter** les jetons d'un texte avec un vrai tokenizer, et les **estimer** rapidement.
5. Mesurer l'impact de la tokenization sur la **fenêtre de contexte**, le **coût** et la **latence** d'un LLM, selon la langue et le type de texte.
6. Éviter les pièges classiques : textes tronqués, nombres, espaces, langues sous-représentées, jetons spéciaux.

## Prérequis

Le chapitre 1 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h | Vos notes et un BPE programmé à la main |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un tokenizer BPE complet et des mesures de coût |
| Exercices progressifs | 1 h | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | Le budget de jetons d'un assistant documentaire |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un tokenizer métier entraîné sur un corpus juridique |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : les bibliothèques `tiktoken` et `tokenizers` ne s'exécutent pas dans le navigateur. Les blocs exécutables programment les algorithmes en Python pur ; les blocs à exécuter localement montrent les vrais tokenizers.
