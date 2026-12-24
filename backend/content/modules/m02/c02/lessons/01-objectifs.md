---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Expliquer pourquoi les données sont réparties dans **plusieurs tables** reliées par des clés.
2. Combiner des tables avec `INNER JOIN`, `LEFT JOIN`, `RIGHT JOIN` et `FULL OUTER JOIN`, et choisir la bonne jointure selon la question.
3. Enchaîner plusieurs jointures pour parcourir un schéma (clients, commandes, lignes, produits).
4. Repérer et éviter les deux pièges des jointures : la **duplication** de lignes et la **perte** de lignes.
5. Écrire des **sous-requêtes** dans `WHERE`, `FROM` et `SELECT`, avec `IN`, `EXISTS` et `NOT EXISTS`.
6. Écrire des **sous-requêtes corrélées** et savoir quand une CTE ou une jointure est préférable.
7. Contrôler l'**intégrité référentielle** d'une base (enregistrements orphelins, éléments jamais utilisés).

## Prérequis

Le chapitre 1 de ce module (SELECT, GROUP BY, HAVING, CASE, CTE).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 30 | Vos notes et les requêtes exécutées |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 50 min | Des requêtes modifiées dans l'éditeur |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 2 h | L'analyse d'une base de location de voitures |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | L'audit d'une base de bibliothèque |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> [!TIP]
> Avant d'écrire une jointure, posez-vous toujours deux questions : « quelle est la **granularité** du résultat attendu (une ligne par quoi ?) » et « que doit-il se passer pour les lignes **sans correspondance** ? ». Les réponses dictent la requête.
