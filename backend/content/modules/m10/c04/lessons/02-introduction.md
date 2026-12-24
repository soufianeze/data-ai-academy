---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Pourquoi plusieurs agents ?

Un système **multi-agents** répartit une tâche entre plusieurs agents spécialisés, chacun avec ses consignes, ses outils et parfois son modèle. Les bénéfices attendus :

- **Spécialisation** : des consignes courtes et précises par rôle, et seulement les outils utiles à ce rôle.
- **Contrôle** : un agent relecteur ou vérificateur indépendant (le patron évaluateur-optimiseur du chapitre 1).
- **Parallélisme** : des sous-tâches indépendantes traitées en même temps.
- **Séparation des droits** : l'agent qui lit des documents externes n'a pas les outils d'action.

Les coûts : plus d'appels et de jetons (chaque agent relit son contexte), une coordination à concevoir, des erreurs qui se transmettent d'un agent à l'autre, et un système plus difficile à déboguer. La règle reste celle du chapitre 1 : **commencer simple**, et ajouter des agents seulement quand une mesure montre un gain.

## 2. Les organisations courantes

| Organisation | Principe | Quand l'utiliser |
|---|---|---|
| Pipeline (séquentiel) | Chaque agent traite la sortie du précédent | Étapes connues et ordonnées |
| Superviseur (hiérarchique) | Un agent choisit à chaque tour quel spécialiste agit | Tâches variées, routage dynamique |
| Producteur et relecteur | Une boucle de critique et de correction, bornée | Qualité vérifiable par critères |
| Réseau (tous avec tous) | Chaque agent peut parler à chacun | Rarement : la coordination explose |

Avec `n` agents, un réseau échange jusqu'à `n(n − 1)` messages par tour, contre `2(n − 1)` avec un superviseur.

## 3. LangGraph : des graphes d'états

LangGraph modélise une application comme un **graphe** :

- un **état** partagé (un dictionnaire typé), avec des règles de fusion (*reducers*) : remplacer une valeur, ou ajouter à une liste ;
- des **nœuds** : des fonctions qui reçoivent l'état et renvoient les champs à modifier ; un nœud peut appeler un modèle, un outil, ou être du code ordinaire ;
- des **arêtes** fixes et **conditionnelles** (une fonction choisit le nœud suivant selon l'état), qui permettent les **boucles** ;
- des **points de contrôle** (*checkpoints*) qui sauvegardent l'état à chaque pas : on peut **interrompre** avant un nœud sensible, attendre une approbation humaine, puis **reprendre**.

```python
from typing import Annotated, TypedDict
import operator
from langgraph.graph import StateGraph, START, END
from langgraph.checkpoint.memory import MemorySaver


class Etat(TypedDict):
    sujet: str
    sources: list[str]
    note: str
    versions: Annotated[list[int], operator.add]          # reducer : on ajoute à la liste


graphe = StateGraph(Etat)
graphe.add_node("rechercher", rechercher)
graphe.add_node("rediger", rediger)
graphe.add_node("relire", relire)
graphe.add_node("publier", publier)
graphe.add_edge(START, "rechercher")
graphe.add_edge("rechercher", "rediger")
graphe.add_edge("rediger", "relire")
graphe.add_conditional_edges("relire", apres_relecture)   # renvoie "publier", "rediger" ou END
graphe.add_edge("publier", END)
application = graphe.compile(checkpointer=MemorySaver(), interrupt_before=["publier"])
etat = application.invoke({"sujet": "énergie 2026"}, config={"configurable": {"thread_id": "note-42"}})
```

## 4. CrewAI : des équipes de rôles

CrewAI décrit une **équipe** (*crew*) d'agents définis par leur **rôle**, leur **objectif** et leur **histoire** (*backstory*), à qui l'on confie des **tâches** avec un résultat attendu et un **contexte** (les tâches dont elles utilisent le résultat). Le **processus** est séquentiel, ou hiérarchique avec un agent manager qui délègue.

```python
from crewai import Agent, Task, Crew, Process

chercheur = Agent(role="Chercheur", goal="Trouver des sources fiables et chiffrées", backstory="Analyste de veille",
                  tools=[recherche_web], llm="anthropic/claude-sonnet-5-5")
redacteur = Agent(role="Rédacteur", goal="Écrire une note claire de 200 mots", backstory="Journaliste économique",
                  llm="anthropic/claude-sonnet-5-5")
t1 = Task(description="Rassembler les chiffres clés de l'énergie en 2026", expected_output="Liste de faits sourcés", agent=chercheur)
t2 = Task(description="Rédiger la note de veille", expected_output="Note de 200 mots", agent=redacteur, context=[t1])
equipe = Crew(agents=[chercheur, redacteur], tasks=[t1, t2], process=Process.sequential)
resultat = equipe.kickoff()
```

**LangGraph ou CrewAI ?** LangGraph donne un contrôle fin du flux (boucles, conditions, interruptions, reprise) : adapté aux workflows de production. CrewAI permet de décrire rapidement une équipe par ses rôles : adapté aux prototypes et aux tâches de rédaction ou d'analyse. Dans les deux cas, les garde-fous des chapitres précédents s'appliquent à chaque agent.

## À retenir

- Plusieurs agents apportent spécialisation, contrôle, parallélisme et séparation des droits, mais coûtent plus cher et compliquent le débogage.
- Organisations : pipeline, superviseur, producteur-relecteur ; éviter le « tous avec tous ».
- LangGraph : état, nœuds, arêtes conditionnelles, boucles, points de contrôle, interruption et reprise.
- CrewAI : agents par rôle, tâches avec contexte, processus séquentiel ou hiérarchique.
- Mesurer avant d'ajouter un agent.
