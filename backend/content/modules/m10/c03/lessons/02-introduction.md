---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Faire raisonner un modèle

Un modèle répond mieux à une question complexe quand il **décompose** son raisonnement : identifier ce qu'il faut savoir, l'obtenir, puis conclure. Les modèles récents disposent d'un mode de **réflexion étendue** (*extended thinking*) qui produit ce raisonnement avant la réponse ; pour un agent, ce raisonnement doit en plus s'**ancrer** dans des observations obtenues avec des outils.

## 2. Le patron ReAct

ReAct (*Reason + Act*) alterne trois éléments jusqu'à la réponse :

```
Pensée : je dois trouver l'agence dirigée par Sarah Benali.
Action : chercher[agence dirigée par Sarah Benali]
Observation : L'agence de Lille est dirigée par Sarah Benali.
Pensée : il me faut le chiffre d'affaires de Lille.
...
Réponse finale : 120 milliers d'euros par salarié.
```

- La **pensée** explique le choix de l'action : elle rend la trace lisible et aide le modèle à rester sur l'objectif.
- L'**action** est un appel d'outil ; l'**observation** est produite par le code, jamais par le modèle.
- Avec une API qui gère l'appel d'outils (module 9), on n'analyse plus de texte : la pensée est un bloc de texte et l'action un bloc `tool_use`. Le format texte reste utile pour comprendre le patron, pour les modèles sans appel d'outils et pour les traces.

Le code qui lit les sorties doit être **robuste** : format invalide, outil inconnu, argument mal formé deviennent des observations d'erreur, que le modèle corrige à l'étape suivante.

## 3. Planifier

| Approche | Principe | Avantages | Limites |
|---|---|---|---|
| ReAct | Une décision à chaque étape | S'adapte à chaque observation | Un appel au modèle par étape ; peut se disperser |
| Planifier puis exécuter | Le modèle écrit tout le plan, le code l'exécute | Peu d'appels, plan relisible et validable | Rigide si une étape surprend |
| Plan avec replanification | Exécuter, et replanifier quand une étape échoue | Compromis | Plus complexe |

Un plan est une liste d'étapes, avec leurs **dépendances** : l'étape 2 utilise le résultat de l'étape 1. Les étapes indépendantes peuvent s'exécuter en parallèle (chapitre 1). Quand une étape échoue, l'agent ne doit pas **deviner** : il replanifie, ou il demande à un humain.

## 4. La réflexion

La **réflexion** (*self-critique*) ajoute un contrôle avant de livrer la réponse : un vérificateur (un autre appel au modèle, ou mieux, du code) relit la réponse et la trace et, en cas de problème, renvoie une critique au modèle, qui recommence. Les vérifications les plus efficaces sont **objectives** : le nombre annoncé provient-il d'un calcul observé ? La source citée a-t-elle été lue ? Le format est-il respecté ? Les tests passent-ils ?

## 5. Encadrer la boucle

- **Limites** : nombre d'étapes, nombre de critiques, budget de jetons et de temps.
- **Outils sûrs** : une calculatrice qui analyse l'expression (`ast`) au lieu d'un `eval` qui exécuterait n'importe quel code.
- **Validation humaine** : relire le **plan** avant exécution quand il contient des actions à effet, confirmer chaque action sensible, et transmettre à un humain quand l'agent est bloqué.
- **Traces** complètes : pensées, actions, observations, critiques.

```python
import anthropic

client = anthropic.Anthropic()
reponse = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=4000,
    thinking={"type": "enabled", "budget_tokens": 2000},      # raisonnement interne avant la réponse
    tools=OUTILS, messages=messages)
```

## À retenir

- ReAct alterne pensée, action et observation ; les observations viennent du code.
- Planifier puis exécuter économise des appels et permet de valider le plan ; on replanifie ou on demande de l'aide quand une étape échoue.
- La réflexion vérifie la réponse avant de la livrer, de préférence par des contrôles objectifs.
- Limites, outils sûrs, validation humaine et traces encadrent la boucle.
