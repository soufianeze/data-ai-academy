---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Suivre des expériences avec MLflow** : enregistrer paramètres, métriques (avec leur historique), étiquettes et artefacts pour chaque entraînement, puis comparer et filtrer les runs.
2. **Enregistrer et versionner des modèles** dans le registre de modèles, avec leur signature et leur lignage (commit, empreinte des données).
3. **Promouvoir un modèle vers la production** avec des alias (`champion`, `challenger`), une règle de promotion explicite et un retour arrière immédiat.

## Prérequis

Les modules 5 et 6 (scikit-learn, évaluation des modèles), le chapitre 2 de ce module (Docker) pour le serveur de suivi.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 45 min | Vos notes et un schéma du cycle de vie d'un modèle |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 40 min | Un MLflow miniature, un registre avec promotion et un audit de reproductibilité |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 1 h | Une campagne d'expériences suivie de bout en bout |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 4 h en autonomie | Une politique de promotion de modèles testée |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : le paquet `mlflow` ne fonctionne pas dans le navigateur. Les blocs exécutables utilisent un MLflow miniature écrit pour le cours, qui reprend les noms et la logique de l'API (`start_run`, `log_param`, `log_metric`, `search_runs`, `register_model`, alias, adresses `models:/…`) avec un stockage en mémoire. Les modèles sont de vrais modèles scikit-learn. Le vrai code MLflow figure dans des blocs non exécutables.
