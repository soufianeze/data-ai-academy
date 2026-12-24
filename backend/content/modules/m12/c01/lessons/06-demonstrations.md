---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : corriger une architecture avant de coder

On décrit une première version de l'architecture sous forme de données, on la fait contrôler, puis on la corrige.

```python-run
# Les outils de cadrage du projet fil rouge : périmètre, architecture et planning, vérifiables par du code.
import random
from itertools import combinations


def score(idee):
    """Valeur attendue par heure de travail, pondérée par la confiance que l'on a dans l'estimation."""
    return round(idee["valeur"] * idee["confiance"] / idee["heures"], 2)


def verifier_architecture(composants, flux, exigences):
    """composants : {nom: {couche, public, donnees_perso}} ; flux : [(source, cible)] ; exigences : {besoin: [composants]}."""
    problemes = []
    for a, b in flux:
        for x in (a, b):
            if x not in composants:
                problemes.append(f"flux vers un composant inconnu : {x}")
    connus = [(a, b) for a, b in flux if a in composants and b in composants]
    for a, b in connus:                                                    # le public ne touche jamais une donnée personnelle directement
        if composants[a].get("public") and composants[b].get("donnees_perso"):
            problemes.append(f"{a} (public) accède directement à {b} (données personnelles)")
    relies = {x for f in connus for x in f}
    problemes += [f"{c} n'est relié à rien" for c in composants if c not in relies]
    for besoin, attendus in exigences.items():
        manquants = [c for c in attendus if c not in composants]
        if manquants:
            problemes.append(f"besoin « {besoin} » non couvert : {', '.join(manquants)}")
    return problemes


def planifier(taches):
    """taches : {nom: (heures, [dépendances])}. Dates au plus tôt, marge de chaque tâche et chemin critique."""
    fin, ordre = {}, []
    while len(ordre) < len(taches):
        pretes = [t for t in taches if t not in fin and all(d in fin for d in taches[t][1])]
        if not pretes:
            raise ValueError("dépendances circulaires ou inconnues : " + ", ".join(sorted(set(taches) - set(fin))))
        for t in pretes:
            fin[t] = max([fin[d] for d in taches[t][1]], default=0) + taches[t][0]
            ordre.append(t)
    duree, au_plus_tard = max(fin.values()), {}
    for t in reversed(ordre):
        suivantes = [au_plus_tard[s] - taches[s][0] for s in taches if t in taches[s][1]]
        au_plus_tard[t] = min(suivantes, default=duree)
    marges = {t: au_plus_tard[t] - fin[t] for t in ordre}
    return {"duree": duree, "fin": fin, "marges": marges, "critique": [t for t in ordre if marges[t] == 0]}


# ---------------------------------------------------------------------------- l'architecture, première version puis corrigée
V1 = {"interface": {"couche": "présentation", "public": True}, "api": {"couche": "service"}, "modele": {"couche": "IA"},
      "base_clients": {"couche": "données", "donnees_perso": True}, "index_documents": {"couche": "IA"}, "agent": {"couche": "IA"}}
FLUX_V1 = [("interface", "api"), ("interface", "base_clients"), ("api", "modele"), ("agent", "serveur_mcp"), ("api", "agent")]
BESOINS = {"prévoir la demande": ["pipeline", "modele"], "répondre aux agences": ["index_documents", "assistant"], "proposer des transferts": ["agent", "serveur_mcp"]}
print("version 1 :")
for p in verifier_architecture(V1, FLUX_V1, BESOINS):
    print("  -", p)

V2 = {**V1, "pipeline": {"couche": "données"}, "assistant": {"couche": "IA"}, "serveur_mcp": {"couche": "service"}}
FLUX_V2 = [("interface", "api"), ("pipeline", "base_clients"), ("pipeline", "modele"), ("api", "modele"), ("api", "assistant"),
           ("assistant", "index_documents"), ("api", "agent"), ("agent", "serveur_mcp"), ("serveur_mcp", "modele")]
print("version 2 :", verifier_architecture(V2, FLUX_V2, BESOINS) or "aucun problème")
```

La faute la plus grave est l'accès direct de l'interface aux données clients : elle se corrige en une minute sur un schéma, en une journée dans du code. Les besoins « non couverts » révèlent des briques auxquelles personne n'avait pensé.

## Démonstration 2 : un planning honnête

On calcule le chemin critique, puis on fait varier chaque estimation au hasard, entre 20 % de moins et le double, deux mille fois.

```python-run
# Les outils de cadrage du projet fil rouge : périmètre, architecture et planning, vérifiables par du code.
import random
from itertools import combinations


def score(idee):
    """Valeur attendue par heure de travail, pondérée par la confiance que l'on a dans l'estimation."""
    return round(idee["valeur"] * idee["confiance"] / idee["heures"], 2)


def verifier_architecture(composants, flux, exigences):
    """composants : {nom: {couche, public, donnees_perso}} ; flux : [(source, cible)] ; exigences : {besoin: [composants]}."""
    problemes = []
    for a, b in flux:
        for x in (a, b):
            if x not in composants:
                problemes.append(f"flux vers un composant inconnu : {x}")
    connus = [(a, b) for a, b in flux if a in composants and b in composants]
    for a, b in connus:                                                    # le public ne touche jamais une donnée personnelle directement
        if composants[a].get("public") and composants[b].get("donnees_perso"):
            problemes.append(f"{a} (public) accède directement à {b} (données personnelles)")
    relies = {x for f in connus for x in f}
    problemes += [f"{c} n'est relié à rien" for c in composants if c not in relies]
    for besoin, attendus in exigences.items():
        manquants = [c for c in attendus if c not in composants]
        if manquants:
            problemes.append(f"besoin « {besoin} » non couvert : {', '.join(manquants)}")
    return problemes


def planifier(taches):
    """taches : {nom: (heures, [dépendances])}. Dates au plus tôt, marge de chaque tâche et chemin critique."""
    fin, ordre = {}, []
    while len(ordre) < len(taches):
        pretes = [t for t in taches if t not in fin and all(d in fin for d in taches[t][1])]
        if not pretes:
            raise ValueError("dépendances circulaires ou inconnues : " + ", ".join(sorted(set(taches) - set(fin))))
        for t in pretes:
            fin[t] = max([fin[d] for d in taches[t][1]], default=0) + taches[t][0]
            ordre.append(t)
    duree, au_plus_tard = max(fin.values()), {}
    for t in reversed(ordre):
        suivantes = [au_plus_tard[s] - taches[s][0] for s in taches if t in taches[s][1]]
        au_plus_tard[t] = min(suivantes, default=duree)
    marges = {t: au_plus_tard[t] - fin[t] for t in ordre}
    return {"duree": duree, "fin": fin, "marges": marges, "critique": [t for t in ordre if marges[t] == 0]}


# ---------------------------------------------------------------------------- le planning et ses risques
TACHES = {"cadrage": (4, []), "pipeline": (7, ["cadrage"]), "modele": (6, ["pipeline"]), "assistant": (6, ["cadrage"]),
          "agent": (6, ["modele"]), "api": (4, ["modele", "assistant"]), "interface": (5, ["api"]), "deploiement": (3, ["api"]),
          "soutenance": (4, ["interface", "deploiement", "agent"])}
plan = planifier(TACHES)
print("durée au plus tôt :", plan["duree"], "h ; chemin critique :", " → ".join(plan["critique"]))
print("marges :", {t: m for t, m in plan["marges"].items() if m})

random.seed(12)                                                            # les estimations sont optimistes : on les fait varier
def tirage():
    return planifier({t: (h * random.triangular(0.8, 2.0, 1.1), d) for t, (h, d) in TACHES.items()})["duree"]

durees = sorted(tirage() for _ in range(2000))
print(f"en variant les estimations : médiane {durees[1000]:.0f} h, neuf fois sur dix moins de {durees[1800]:.0f} h")
print(f"chances de tenir en 40 h : {sum(d <= 40 for d in durees) / 2000:.0%}")
```

- Le planning « au plus tôt » annonce 30 heures. En tenant compte des imprévus habituels, la médiane monte à 39 heures, et l'on n'a que 63 % de chances de tenir en 40.
- L'assistant a sept heures de marge : il peut attendre un jour. Le pipeline n'en a aucune : on commence par lui.
- Ce calcul suppose que les tâches parallèles avancent vraiment en même temps. **Seul**, vous additionnez toutes les heures : la contrainte devient le total, pas le chemin critique.
