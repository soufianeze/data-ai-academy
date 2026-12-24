---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Naviguer sur le **Hub** Hugging Face : modèles, jeux de données, Spaces, fiches de modèle (*model cards*) et licences.
2. Utiliser les **pipelines** pour les tâches courantes : classification, extraction d'entités, questions-réponses, résumé, traduction, génération, classification *zero-shot*.
3. Charger un modèle et son **tokenizer** avec les classes `Auto*` et comprendre les trois étapes d'un pipeline : prétraitement, modèle, post-traitement.
4. Maîtriser le **padding**, le **masque d'attention**, la **troncature** et le découpage des textes longs.
5. **Choisir un modèle** adapté : tâche, langue, taille, licence, performances, coût d'inférence.
6. Connaître les bonnes pratiques de sécurité : format `safetensors`, `trust_remote_code`, versions figées.

## Prérequis

Les chapitres 1 à 4 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et des lots de jetons préparés à la main |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un pipeline miniature construit comme ceux de Hugging Face |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 30 | Le choix argumenté d'un modèle sur le Hub |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un pipeline de classification de documents longs |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : la bibliothèque `transformers` et le téléchargement de modèles ne fonctionnent pas dans le navigateur. Les blocs exécutables reproduisent en Python pur et avec scikit-learn les mécanismes des pipelines ; les blocs à exécuter localement utilisent les vraies bibliothèques.
