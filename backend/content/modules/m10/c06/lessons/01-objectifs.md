---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Développer un serveur MCP** en Python : outils, ressources (fixes et modèles d'URI) et prompts, avec le SDK officiel (`FastMCP`).
2. **Déclarer correctement ses capacités** : noms et descriptions utiles au modèle, schémas générés à partir des signatures typées, annotations (`destructiveHint`…), erreurs métier lisibles.
3. **Tester un serveur** : tests unitaires des fonctions, tests de protocole avec un client en mémoire, suite de conformité, inspection avec l'outil MCP Inspector.
4. **Sécuriser un serveur** : validation des entrées, confinement des chemins, moindre privilège (lecture seule, jetons limités), limitation du débit, journaux sans fuite d'informations, authentification des serveurs distants.

## Prérequis

Le chapitre 5 de ce module (architecture MCP) et le chapitre 5 du module 9 (appel d'outils).

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 50 min | Vos notes et une checklist de serveur |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un serveur de notes de frais testé |
| Exercices progressifs | 1 h 30 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 1 h | Un serveur de bibliothèque |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 4 h en autonomie | Un serveur de documents sécurisé, avec sa suite de tests |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : les blocs exécutables utilisent `MiniMCP`, un mini-framework écrit dans ce chapitre qui imite l'interface de `FastMCP` (décorateurs, schémas tirés des signatures) et échange de vrais messages JSON-RPC à travers un transport en mémoire. Le code avec le SDK officiel figure dans des blocs non exécutables.
