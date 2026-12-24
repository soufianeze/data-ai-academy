---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un relecteur de diapositives, un minuteur et un simulateur de démonstration. On compare un support avant et après relecture, puis on vérifie un plan de dix minutes.

```python-run
# Outils de préparation d'une soutenance : minutage, démonstration, relecture.
import random
import re


def minuter(plan, total):
    """plan : liste de (partie, minutes visées, texte). Compare le temps de parole au temps prévu."""
    lignes, mots_par_minute = [], 130                                      # un débit calme ; mesurez le vôtre
    for partie, minutes, texte in plan:
        parle = len(re.findall(r"\w+", texte)) / mots_par_minute
        lignes.append({"partie": partie, "prevu": minutes, "parle": round(parle, 1), "ecart": round(parle - minutes, 1)})
    return lignes, round(total - sum(m for _, m, _ in plan), 1)


FLOUS = ["un peu", "en gros", "normalement", "plus ou moins", "super", "énormément", "révolutionnaire", "etc"]


def relire(diapositives):
    """Une diapositive : {titre, points, notes}. Renvoie les remarques par numéro."""
    remarques = {}
    for i, d in enumerate(diapositives, 1):
        r, texte = [], " ".join([d["titre"], *d["points"]])
        if len(d["points"]) > 4:
            r.append(f"{len(d['points'])} points : gardez-en 4 au plus")
        r += [f"point trop long ({len(p.split())} mots)" for p in d["points"] if len(p.split()) > 14]
        if len(d["titre"].split()) < 4:
            r.append("le titre nomme un sujet, il ne dit pas de message")
        r += [f"formule floue : « {f} »" for f in FLOUS if re.search(rf"\b{f}\b", texte.lower())]
        r += [f"pourcentage sans référence : {p}" for p in re.findall(r"\d+(?:,\d+)? %", texte) if not re.search(r"contre|sur \d|au lieu de|de \d+(?:,\d+)? % à|à la place", texte)]
        if r:
            remarques[i] = r
    return remarques


def demonstration(etapes, repetitions=5000, graine=1):
    """Chaque étape : (nom, probabilité de réussite, secondes, a_un_secours). Simule la démonstration."""
    r, reussies, durees, pannes = random.Random(graine), 0, [], {}
    for _ in range(repetitions):
        duree, ok = 0, True
        for nom, p, s, secours in etapes:
            duree += s
            if r.random() > p:
                if not secours:
                    ok, pannes[nom] = False, pannes.get(nom, 0) + 1
                    break
                duree += 20                                                # le temps de passer au plan B
        reussies += ok
        durees.append(duree)
    return reussies / repetitions, sorted(durees)[int(0.9 * repetitions)], pannes


# ---------------------------------------------------------------------------- un support avant et après relecture
AVANT = [
    {"titre": "Résultats", "points": ["Le modèle a une précision de 78 % et il est vraiment super performant sur toutes les agences du réseau sans exception"]},
    {"titre": "Architecture", "points": ["FastAPI", "PostgreSQL", "Docker", "MCP", "RAG", "Streamlit", "GitHub Actions"]},
]
APRES = [
    {"titre": "L'erreur de prévision est divisée par deux", "points": ["2,2 vélos d'erreur contre 4,6 en recopiant la semaine passée", "Plus fragile le week-end à la Plage"]},
    {"titre": "L'agent propose, une personne décide", "points": ["Des outils aux quantités plafonnées", "Les droits de l'utilisateur, jamais davantage", "Chaque action est tracée"]},
]
for nom, support in (("avant", AVANT), ("après", APRES)):
    print(nom, ":")
    for i, remarques in relire(support).items():
        for r in remarques:
            print(f"  diapositive {i} : {r}")
    if not relire(support):
        print("  aucune remarque")

# ---------------------------------------------------------------------------- le minutage
PLAN = [("problème", 1.5, "mot " * 190), ("démonstration", 4, "mot " * 420), ("architecture", 2, "mot " * 420), ("résultats", 1.5, "mot " * 180)]
lignes, reserve = minuter(PLAN, 10)
print("\nréserve :", reserve, "minute")
for l in lignes:
    print(f"  {l['partie']:<14} prévu {l['prevu']} min, parlé {l['parle']} min", "← à raccourcir" if l["ecart"] > 0.5 else "")
```

## Lecture guidée

1. **`relire`** applique des règles simples : quatre points au plus, des points courts, un titre d'au moins quatre mots, pas de formule floue, un pourcentage toujours comparé.
2. **La diapositive « Résultats »** cumule quatre remarques. Sa version corrigée contient moins de mots et davantage d'information.
3. **`minuter`** convertit un texte en minutes, à 130 mots par minute. L'architecture dure 3 minutes au lieu de 2 : c'est presque toujours elle qui déborde.
4. **La réserve d'une minute** est voulue. Une présentation qui finit en avance laisse une bonne impression ; coupée en plein milieu, elle perd sa conclusion.
5. **`demonstration`** répète la démonstration 5 000 fois. Vous l'utiliserez dans la section suivante et dans le TP.
