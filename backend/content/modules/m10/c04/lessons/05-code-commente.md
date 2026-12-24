---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un mini-moteur de graphe d'états (à la manière de LangGraph), des modèles simulés qui jouent chacun un rôle, une mini-équipe (à la manière de CrewAI), puis une note de veille produite par un graphe : recherche, rédaction, relecture avec boucle de correction bornée, interruption avant publication et reprise après approbation humaine.

```python-run
import re

DEBUT, FIN = "__debut__", "__fin__"


class Graphe:                                                              # 1. un graphe d'états, à la manière de LangGraph
    def __init__(self):
        self.noeuds, self.aretes, self.conditions = {}, {}, {}

    def noeud(self, nom, fonction):
        self.noeuds[nom] = fonction

    def arete(self, depart, arrivee):
        self.aretes[depart] = arrivee

    def arete_conditionnelle(self, depart, routeur):
        self.conditions[depart] = routeur

    def executer(self, etat, max_pas=20, interrompre_avant=(), depuis=None):
        etat, courant, historique = dict(etat), depuis or self.aretes[DEBUT], []
        for pas in range(max_pas):
            if courant == FIN:
                return etat, historique, "terminé"
            if courant in interrompre_avant and not etat.get("approuve"):
                return etat, historique, f"en attente d'approbation avant {courant}"            # point de reprise
            mise_a_jour = self.noeuds[courant](etat)                      # un nœud renvoie les champs qu'il modifie
            for cle, valeur in mise_a_jour.items():
                etat[cle] = etat.get(cle, []) + valeur if isinstance(valeur, list) else valeur
            historique.append(courant)
            courant = self.conditions[courant](etat) if courant in self.conditions else self.aretes[courant]
        return etat, historique, "nombre maximal de pas atteint"


SOURCES = {"prix": "Le prix moyen de l'électricité pour les entreprises a baissé de 12 % en 2026.",
           "eolien": "La production éolienne en mer a progressé de 30 % en 2026.",
           "stockage": "Les capacités de stockage par batteries ont doublé en deux ans.",
           "emploi": "Le secteur emploie 140 000 personnes, en hausse de 6 %."}
POINTS_CLES = {"12 %", "30 %", "doublé", "140 000"}


class LLMRole:                                                             # 2. un modèle simulé qui joue un rôle
    def __init__(self, role, oublis=0):
        self.role, self.oublis, self.appels, self.jetons = role, oublis, 0, 0

    def __call__(self, consigne, contexte):
        self.appels += 1
        self.jetons += (len(consigne) + len(contexte)) // 4
        if self.role == "chercheur":
            return [SOURCES[s] for s in SOURCES if s in consigne or "tout" in consigne]
        if self.role == "redacteur":
            faits = re.findall(r"[^.]+\.", contexte)
            gardes = faits[self.oublis:] if "Corrections" not in contexte else faits
            return "Note de veille. " + " ".join(f.strip() for f in gardes)
        if self.role == "relecteur":
            manquants = [p for p in POINTS_CLES if p not in contexte.split("NOTE:")[-1]]
            return {"valide": not manquants, "manquants": sorted(manquants)}
        raise ValueError(self.role)


class Agent:                                                               # 3. une équipe, à la manière de CrewAI
    def __init__(self, role, objectif, llm):
        self.role, self.objectif, self.llm = role, objectif, llm


class Tache:
    def __init__(self, description, agent, contexte=()):
        self.description, self.agent, self.contexte, self.resultat = description, agent, list(contexte), None


class Equipe:
    def __init__(self, agents, taches):
        self.agents, self.taches, self.journal = agents, taches, []

    def lancer(self):
        for tache in self.taches:                                         # processus séquentiel
            entree = " ".join(str(t.resultat) for t in tache.contexte)    # le résultat des tâches précédentes
            tache.resultat = tache.agent.llm(f"{tache.agent.role} : {tache.description}", entree)
            self.journal.append((tache.agent.role, tache.description[:40]))
        return self.taches[-1].resultat


# ---------------------------------------------------------------------------- 4. une note de veille : graphe avec boucle de relecture
chercheur, redacteur, relecteur = LLMRole("chercheur"), LLMRole("redacteur", oublis=2), LLMRole("relecteur")


def rechercher(etat):
    return {"sources": chercheur("chercheur : trouve tout sur " + etat["sujet"], "")}


def rediger(etat):
    corrections = f" Corrections : {etat['manquants']}" if etat.get("manquants") else ""
    return {"note": redacteur("redacteur : rédige la note", " ".join(etat["sources"]) + corrections),
            "versions": [len(etat.get("versions", [])) + 1]}


def relire(etat):
    avis = relecteur("relecteur : vérifie les points clés", "NOTE:" + etat["note"])
    return {"valide": avis["valide"], "manquants": avis["manquants"], "relectures": [avis["manquants"]]}


def apres_relecture(etat):
    if etat["valide"]:
        return "publier"
    return "rediger" if len(etat["versions"]) < 3 else FIN               # au plus trois versions


graphe = Graphe()
graphe.noeud("rechercher", rechercher)
graphe.noeud("rediger", rediger)
graphe.noeud("relire", relire)
graphe.noeud("publier", lambda etat: {"publie": True})
graphe.arete(DEBUT, "rechercher")
graphe.arete("rechercher", "rediger")
graphe.arete("rediger", "relire")
graphe.arete_conditionnelle("relire", apres_relecture)
graphe.arete("publier", FIN)

etat, historique, statut = graphe.executer({"sujet": "énergie 2026"}, interrompre_avant=("publier",))
print(f"Parcours : {' → '.join(historique)}  | statut : {statut}")
print(f"Relectures : {etat['relectures']} → {len(etat['versions'])} versions, valide : {etat['valide']}")
etat["approuve"] = True                                                    # un humain approuve, on reprend
etat, suite, statut = graphe.executer(etat, depuis="publier")
print(f"Reprise après approbation : {' → '.join(suite)} | statut : {statut} | publié : {etat['publie']}")
print(f"\n{etat['note']}")
```

**Ce qu'il faut remarquer**

- Le moteur de graphe est court : il exécute le nœud courant, **fusionne** sa mise à jour dans l'état (les listes s'ajoutent, les autres valeurs se remplacent), puis suit l'arête fixe ou demande à la **fonction de routage** le nœud suivant.
- La boucle `rediger → relire → rediger` est une **arête conditionnelle** : la fonction `apres_relecture` publie si la note est valide, renvoie au rédacteur sinon, et abandonne après trois versions. Une boucle d'agents est toujours **bornée**.
- Le rédacteur simulé oublie deux faits dans sa première version ; le relecteur, qui vérifie les **points clés** de façon objective, les signale, et la deuxième version est complète.
- `interrompre_avant=("publier",)` arrête l'exécution **avant** l'action à effet. L'état est conservé : après l'approbation humaine, on **reprend** au nœud `publier` sans refaire la recherche ni la rédaction. LangGraph fait de même avec ses points de contrôle (`interrupt_before`, `thread_id`).
- Le moteur garde aussi une limite de pas (`max_pas`) : même un routage erroné ne peut pas boucler indéfiniment.
- La classe `Equipe` (processus séquentiel) passe à chaque tâche le résultat des tâches de son **contexte** : c'est le modèle de CrewAI. Elle est utilisée dans les démonstrations.
