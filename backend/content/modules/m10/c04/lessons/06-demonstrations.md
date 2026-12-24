---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : agent unique, équipe, équipe avec relecteur

On produit la même note de veille de trois façons, avec un rédacteur qui oublie deux faits dans sa première version.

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


# ---------------------------------------------------------------------------- agent unique ou équipe ?
def couverture(note):
    return sum(p in note for p in POINTS_CLES) / len(POINTS_CLES)


resultats = {}
seul = LLMRole("redacteur", oublis=2)                                     # un agent unique : il cherche puis rédige, sans relecture
outil_recherche = LLMRole("chercheur")
note = seul("agent : rédige la note de veille", " ".join(outil_recherche("tout", "")))
resultats["agent unique"] = (couverture(note), seul.appels + outil_recherche.appels, seul.jetons + outil_recherche.jetons)

c, r = LLMRole("chercheur"), LLMRole("redacteur", oublis=2)               # une équipe séquentielle sans relecture
t1 = Tache("trouve tout sur l'énergie", Agent("chercheur", "sources fiables", c))
t2 = Tache("rédige la note de veille", Agent("redacteur", "note claire", r), contexte=[t1])
note = Equipe([t1.agent, t2.agent], [t1, t2]).lancer()
resultats["équipe séquentielle"] = (couverture(note), c.appels + r.appels, c.jetons + r.jetons)

c, r, v = LLMRole("chercheur"), LLMRole("redacteur", oublis=2), LLMRole("relecteur")
etat = {"sources": c("chercheur : trouve tout", "")}
for version in range(1, 4):                                               # équipe avec boucle de relecture
    corrections = f" Corrections : {etat['manquants']}" if etat.get("manquants") else ""
    etat["note"] = r("redacteur : rédige", " ".join(etat["sources"]) + corrections)
    avis = v("relecteur : vérifie", "NOTE:" + etat["note"])
    etat["manquants"] = avis["manquants"]
    if avis["valide"]:
        break
resultats["équipe + relecteur"] = (couverture(etat["note"]), c.appels + r.appels + v.appels, c.jetons + r.jetons + v.jetons)

for nom, (couv, appels, nb_jetons) in resultats.items():
    print(f"{nom:<22} points clés couverts {couv:5.0%}   appels au modèle {appels}   jetons lus {nb_jetons:>4}")

print("\nMessages de coordination par tour, selon l'organisation :")
for n in [2, 4, 8]:
    print(f"  {n} agents : tous avec tous {n * (n - 1):>3}   avec un superviseur {2 * (n - 1):>3}")
```

L'**équipe séquentielle** (chercheur puis rédacteur) ne fait pas mieux que l'**agent unique** : découper la tâche entre deux agents ne corrige pas l'oubli du rédacteur, et coûte un peu plus de jetons. Ce qui fait passer la couverture de 50 % à 100 %, c'est la **relecture** avec un critère objectif, au prix de 2,5 fois plus d'appels et de 3 fois plus de jetons. Un agent unique avec une étape de vérification obtiendrait le même résultat : le gain vient du **contrôle**, pas du nombre d'agents.

Le second tableau montre pourquoi on évite les organisations où chacun parle à chacun : avec huit agents, un superviseur réduit les messages de coordination de 56 à 14 par tour.

## Démonstration 2 : un superviseur qui se trompe de route

Un superviseur répartit un dossier entre trois spécialistes (juridique, finance, rédaction). Le premier routeur regarde ce qui est déjà fait ; le second, « distrait », l'oublie.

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


# ---------------------------------------------------------------------------- un superviseur qui se trompe de route
def construire(routeur):
    g = Graphe()
    for nom in ["juridique", "finance", "redaction"]:
        g.noeud(nom, lambda etat, nom=nom: {"contributions": [nom]})
    g.noeud("superviseur", lambda etat: {})
    g.arete(DEBUT, "superviseur")
    g.arete_conditionnelle("superviseur", routeur)
    for nom in ["juridique", "finance", "redaction"]:
        g.arete(nom, "superviseur")
    return g


def routeur_correct(etat):
    faits = etat.get("contributions", [])
    for etape in ["juridique", "finance", "redaction"]:
        if etape not in faits:
            return etape
    return FIN


def routeur_distrait(etat):                                               # il oublie de regarder ce qui est déjà fait
    return "finance" if len(etat.get("contributions", [])) % 2 == 0 else "juridique"


for nom, routeur in [("routeur correct", routeur_correct), ("routeur distrait", routeur_distrait)]:
    etat, historique, statut = construire(routeur).executer({}, max_pas=12)
    agents = [h for h in historique if h != "superviseur"]
    print(f"{nom:<17} {statut:<30} agents appelés : {agents}")
```

Avec le routeur correct, chaque spécialiste intervient une fois et le graphe se termine. Le routeur distrait fait alterner finance et juridique sans jamais appeler la rédaction : sans la **limite de pas** du moteur, le système tournerait indéfiniment en consommant des appels. En production, on ajoute une alerte sur les parcours anormalement longs et l'on trace chaque décision de routage pour comprendre ce type d'erreur.
