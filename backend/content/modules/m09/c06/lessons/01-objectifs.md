---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. Classer les **erreurs** d'une application IA : réseau, délais, quotas, surcharge du fournisseur, erreurs de format, erreurs de contenu.
2. **Mettre en place reprises et délais d'expiration** : reprises avec attente exponentielle et aléa, respect de `Retry-After`, échéance globale, disjoncteur, solution de repli.
3. **Se protéger des injections de prompt** directes et indirectes, et protéger les données (masquage des données personnelles, secrets, journaux).
4. **Superviser une application IA en production** : journaux structurés, métriques, traces, objectifs de service (SLO) et alertes, suivi de la qualité.

## Prérequis

Les chapitres 1 à 5 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h | Vos notes et une politique de reprise |
| Vidéos explicatives | 20 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 50 min | Un client résilient et instrumenté |
| Exercices progressifs | 1 h | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 1 h | Le choix d'une stratégie de résilience |
| Correction détaillée | 20 min | La comparaison avec vos solutions |
| Projet pratique | 4 h en autonomie | Le rapport de supervision d'un assistant |
| Évaluation finale | 15 min | La validation du module |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : le fournisseur de LLM et l'horloge sont **simulés** dans les blocs exécutables : on peut ainsi provoquer des pannes, des quotas dépassés et des latences extrêmes de façon reproductible, et mesurer l'effet de chaque protection sans attendre de vraies secondes.
