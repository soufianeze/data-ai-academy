---
title: Code source commenté ligne par ligne
kind: code
duration: 20
---

Un cadrage se vérifie comme du code. Ces trois fonctions donnent un score aux idées, contrôlent une architecture et calculent un planning. On les applique au périmètre de Pédalia.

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


# ---------------------------------------------------------------------------- Pédalia : choisir le périmètre d'une semaine
IDEES = [                                                                  # valeur de 1 à 10, confiance de 0 à 1, effort en heures
    {"nom": "prévision des locations à J+1", "valeur": 9, "confiance": 0.8, "heures": 8},
    {"nom": "assistant sur les procédures", "valeur": 7, "confiance": 0.8, "heures": 7},
    {"nom": "agent de transfert de vélos", "valeur": 8, "confiance": 0.6, "heures": 8},
    {"nom": "tableau de bord des agences", "valeur": 6, "confiance": 0.9, "heures": 5},
    {"nom": "application mobile client", "valeur": 8, "confiance": 0.3, "heures": 30},
    {"nom": "tarification dynamique", "valeur": 7, "confiance": 0.3, "heures": 12},
]
SOCLE, CAPACITE = 9, 40                                                    # données, API et déploiement : 9 h incompressibles ; une semaine de 40 h
reste = CAPACITE - SOCLE
print(f"socle technique : {SOCLE} h, il reste {reste} h")
for idee in sorted(IDEES, key=score, reverse=True):
    retenue = idee["heures"] <= reste
    reste -= idee["heures"] if retenue else 0
    print(f"  {score(idee):>5}  {idee['nom']:<32} {idee['heures']:>3} h  {'retenue' if retenue else 'plus tard'}")
print(f"marge pour les imprévus : {reste} h")
```

## Lecture guidée

1. **`score`** divise la valeur attendue par l'effort. La **confiance** pénalise les idées séduisantes mais incertaines : l'application mobile vaut 8 sur 10, mais personne ne sait la faire en trente heures.
2. **Le socle** (données, API, déploiement) est retiré d'avance : aucune fonctionnalité n'existe sans lui, il ne se met pas en concurrence avec elles.
3. **`verifier_architecture`** applique trois règles simples : pas de composant fantôme, pas d'accès direct du public aux données personnelles, chaque besoin couvert par des composants.
4. **`planifier`** calcule la fin au plus tôt de chaque tâche en avançant, puis sa marge en reculant depuis la fin. Une marge nulle signifie « sur le chemin critique ».
5. **Le résultat** : quatre fonctionnalités retenues, deux reportées, trois heures de marge. La décision est discutable, mais elle est **explicite** : changez une note, et voyez ce qui bouge.
