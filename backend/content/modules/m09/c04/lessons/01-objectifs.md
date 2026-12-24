---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer pourquoi une application a besoin de **sorties structurées** plutôt que de texte libre.
2. **Définir un schéma de sortie avec Pydantic** : types, contraintes, énumérations, champs optionnels, modèles imbriqués, schéma JSON.
3. **Obtenir une sortie structurée** d'un LLM : schéma dans le prompt, appel d'outil forcé, modes de génération contrainte.
4. **Valider** la sortie : erreurs de format, de type, de contrainte, et règles métier.
5. **Gérer les réponses invalides** : boucle de réparation avec retour des erreurs, nombre d'essais borné, repli explicite.

## Prérequis

Les chapitres 2 et 3 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 50 min | Vos notes et un premier schéma |
| Vidéos explicatives | 20 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 40 min | Un mini-validateur et une boucle de réparation |
| Exercices progressifs | 50 min | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 50 min | L'extraction structurée de factures |
| Correction détaillée | 20 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | L'analyse structurée de tickets |
| Évaluation finale | 15 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : Pydantic ne fait pas partie des bibliothèques disponibles dans le navigateur. Les blocs exécutables reconstruisent un petit validateur à partir des `dataclass` et un modèle simulé qui commet des erreurs de format ; le code Pydantic et les appels au vrai fournisseur sont donnés dans les blocs non exécutables.
