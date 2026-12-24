---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Expliquer l'architecture client-serveur de MCP** : l'hôte, ses clients, les serveurs, les transports, le protocole JSON-RPC et le cycle de vie d'une session (initialisation, négociation des capacités).
2. **Distinguer outils, ressources et prompts MCP** : qui les contrôle (le modèle, l'application, l'utilisateur), comment on les liste et on les utilise.
3. **Connecter un client à un serveur MCP existant**, convertir ses outils au format de l'API du modèle et gérer plusieurs serveurs dans un même hôte.
4. Connaître les **risques** propres à MCP (serveurs non fiables, descriptions empoisonnées, définitions modifiées après approbation) et les protections de l'hôte.

## Prérequis

Le chapitre 5 du module 9 (appel d'outils) et les chapitres 1 à 4 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 45 min | Vos notes et un schéma de l'architecture |
| Vidéos explicatives | 15 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 40 min | Un hôte connecté à deux serveurs |
| Exercices progressifs | 1 h | 8 exercices vérifiés automatiquement |
| Quiz de validation | 10 min | Une auto-évaluation corrigée |
| TP pratique | 45 min | Un assistant branché sur trois serveurs |
| Correction détaillée | 15 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un hôte MCP sécurisé et testé |
| Évaluation finale | 15 min | La validation du chapitre |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : dans les blocs exécutables, serveurs et clients échangent de **vrais messages JSON-RPC 2.0** (sérialisés en texte), mais à travers un transport en mémoire plutôt qu'un processus ou une connexion HTTP. Le code avec le SDK Python officiel (`mcp`) est donné dans des blocs non exécutables.
