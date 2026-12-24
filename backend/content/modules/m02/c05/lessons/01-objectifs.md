---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Décrire les trois étapes d'un pipeline de données : **extraire**, **transformer**, **charger**.
2. Distinguer les architectures **ETL** et **ELT**, et choisir l'une ou l'autre selon le contexte.
3. Extraire des données de sources variées : fichiers CSV, réponses JSON d'API, bases de données.
4. Écrire des transformations sous forme de **fonctions pures**, testables et réutilisables.
5. Charger des données de façon **idempotente** : relancer le pipeline ne crée ni doublon ni incohérence (*upsert*).
6. Mettre en place un **chargement incrémental** avec un filigrane (*watermark*).
7. Intégrer des **contrôles de qualité** et une **journalisation** qui rendent le pipeline fiable et observable.

## Prérequis

Le module 1 (pandas, nettoyage) et les chapitres 1 à 4 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 40 | Vos notes et les exemples exécutés |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 1 h | Des pipelines modifiés dans l'éditeur |
| Exercices progressifs | 1 h 45 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 2 h 30 | Le pipeline quotidien d'un site e-commerce |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 4 h en autonomie | Un pipeline ELT de données météo et énergie |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> [!NOTE]
> Les exemples simulent les sources (fichiers et API) avec des chaînes de caractères, pour fonctionner sans connexion réseau dans votre navigateur. Le code est identique avec de vrais fichiers (`pd.read_csv("ventes.csv")`) ou de vraies API (`requests.get(url).json()`).
