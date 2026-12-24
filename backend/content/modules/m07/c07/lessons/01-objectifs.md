---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Décider** entre prompting, RAG et fine-tuning selon le besoin, les données et le budget.
2. **Préparer un jeu de données** d'ajustement : format conversationnel (JSONL), nettoyage, dédoublonnage, longueur, séparation entraînement / validation / test.
3. Expliquer le **fine-tuning complet** et ses risques (coût, oubli catastrophique, surapprentissage).
4. Expliquer et programmer **LoRA** : des matrices de rang faible ajoutées aux poids gelés, et compter les paramètres entraînés.
5. Connaître **QLoRA**, les adaptateurs et leur fusion, et les outils (`peft`, `trl`, API de fine-tuning des fournisseurs).
6. **Évaluer** un modèle ajusté face au modèle de base, et estimer les coûts.

## Prérequis

Les chapitres 4 à 6 de ce module et la descente de gradient (module 6).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 30 | Vos notes et une grille de décision |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un LoRA programmé en NumPy |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 30 | La préparation d'un jeu de données d'ajustement |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Adapter un modèle à un nouveau domaine avec LoRA |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : l'ajustement d'un vrai LLM demande un GPU et les bibliothèques `transformers`, `peft` et `trl`, indisponibles dans le navigateur. Les blocs exécutables programment LoRA en NumPy sur un modèle réduit : le mécanisme est exactement le même. Les blocs à exécuter localement montrent les vraies bibliothèques.
