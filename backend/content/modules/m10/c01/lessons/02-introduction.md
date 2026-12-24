---
title: Introduction théorique
kind: theorie
duration: 30
---

## 1. Qu'est-ce qu'un agent ?

Un **agent IA** est un système dans lequel un modèle de langage **dirige lui-même** sa progression vers un objectif : à chaque étape, il observe la situation, décide de la prochaine action (appeler un outil, poser une question, répondre), puis observe le résultat de cette action, et recommence jusqu'à atteindre l'objectif ou une limite.

```
            ┌──────────────────────────────────────────────┐
            ▼                                              │
  objectif → perception → raisonnement (LLM) → action (outil) → observation
                                   │
                                   └─→ réponse finale (fin de la boucle)
```

Ses composants :

| Composant | Rôle | Chapitre |
|---|---|---|
| Modèle | Raisonner, choisir les actions | Module 8 |
| Outils | Agir sur le monde : lire, calculer, écrire | Module 9, chapitre 5 ; chapitre 2 |
| Mémoire | Se souvenir dans la tâche et d'une tâche à l'autre | Chapitre 2 |
| Planification | Décomposer, réviser le plan | Chapitre 3 |
| Garde-fous | Limiter, valider, demander confirmation | Tous |

## 2. Workflow ou agent ?

- Un **workflow** enchaîne des appels au modèle selon un chemin **fixé par le code** : prévisible, testable, peu coûteux.
- Un **agent** laisse le **modèle** décider du chemin : flexible face à des situations imprévues, mais moins prévisible, plus coûteux et plus difficile à tester.

La règle pratique : commencer par la solution la plus simple (un seul appel bien conçu, avec de bons exemples et une recherche documentaire), passer à un workflow quand la tâche se décompose en étapes connues, et ne passer à un agent que lorsque **les étapes ne peuvent pas être connues à l'avance** et que la valeur justifie le coût et le risque.

## 3. Les patrons d'architecture

| Patron | Principe | Exemple |
|---|---|---|
| Enchaînement de prompts | Chaque appel traite la sortie du précédent, avec des contrôles entre les étapes | Plan puis rédaction puis relecture |
| Routage | Un classifieur oriente vers le traitement spécialisé | Question de facturation → prompt et outils de facturation |
| Parallélisation | Sous-tâches indépendantes en parallèle, ou plusieurs votes | Analyser dix documents, puis agréger |
| Orchestrateur et exécutants | Un modèle découpe dynamiquement la tâche et délègue | Modifier plusieurs fichiers d'un projet |
| Évaluateur et optimiseur | Un modèle produit, un autre critique, jusqu'à satisfaction | Traduction exigeante |
| Agent autonome | Boucle libre d'actions et d'observations | Résoudre un ticket de support |

Les cinq premiers sont des **workflows** ; seul le dernier laisse le modèle maître du chemin. Les systèmes réels combinent souvent les deux : un routeur qui envoie les cas simples vers des workflows et les cas ouverts vers un agent.

## 4. Les risques propres aux agents

1. **Boucles et coûts** : chaque étape renvoie tout l'historique au modèle ; une tâche de vingt étapes peut coûter cent fois un simple appel.
2. **Erreurs composées** : avec 95 % de réussite par étape, une tâche de dix étapes ne réussit que 60 % du temps (0,95¹⁰).
3. **Actions irréversibles** : rembourser, supprimer, envoyer.
4. **Injections** : un document ou un résultat d'outil peut détourner l'agent (module 9, chapitre 6).
5. **Outils inventés ou mal utilisés** : arguments faux, outil inexistant.
6. **Dérive d'objectif** : l'agent poursuit une sous-tâche qui ne sert plus l'objectif.

Les **garde-fous** correspondants : nombre maximal d'étapes et budget, outils limités et précis, validation des arguments, contrôles métier dans le code (plafonds, cohérence), confirmation humaine des actions sensibles, escalade vers un humain, traces complètes, évaluation sur un jeu de scénarios.

```python
import anthropic

client = anthropic.Anthropic()
messages = [{"role": "user", "content": tache}]
for etape in range(MAX_ETAPES):                                     # la boucle d'agent avec un vrai modèle
    reponse = client.messages.create(model="claude-sonnet-5-5", max_tokens=1000, system=CONSIGNES,
                                     tools=OUTILS, messages=messages)
    messages.append({"role": "assistant", "content": reponse.content})
    if reponse.stop_reason != "tool_use":
        break                                                       # réponse finale
    resultats = [executer_avec_garde_fous(bloc) for bloc in reponse.content if bloc.type == "tool_use"]
    messages.append({"role": "user", "content": resultats})
```

## À retenir

- Un agent est un modèle qui choisit lui-même ses actions en boucle, en observant leurs résultats.
- Préférer la solution la plus simple : un appel, puis un workflow, puis un agent seulement si nécessaire.
- Six patrons : enchaînement, routage, parallélisation, orchestrateur-exécutants, évaluateur-optimiseur, agent autonome.
- Les risques — boucles, coûts, erreurs composées, actions irréversibles, injections — se traitent par des garde-fous dans le code.
