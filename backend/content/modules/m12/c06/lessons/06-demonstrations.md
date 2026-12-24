---
title: Démonstrations pratiques
kind: demo
duration: 15
---

## Démonstration 1 : où placer les plans B ?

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


# ---------------------------------------------------------------------------- la démonstration sous l'angle des pannes
ETAPES = [("ouvrir le site", 0.98, 15, False), ("afficher samedi", 0.97, 30, False), ("poser une question", 0.93, 45, False), ("lancer l'agent", 0.90, 60, False), ("valider un transfert", 0.98, 20, False)]
secourir = lambda noms: [(n, p, s, n in noms) for n, p, s, _ in ETAPES]
for titre, etapes in [("sans secours", ETAPES), ("secours sur l'agent", secourir({"lancer l'agent"})),
                      ("secours sur agent et question", secourir({"lancer l'agent", "poser une question"})), ("secours partout", secourir({e[0] for e in ETAPES}))]:
    reussite, d90, pannes = demonstration(etapes)
    pire = max(pannes, key=pannes.get) if pannes else "aucun"
    print(f"{titre:<30} réussite {reussite:4.0%}, 9 fois sur 10 en moins de {d90} s, point faible : {pire}")
```

- Sans secours, 77 % de réussite. Avec deux secours bien placés, 93 % : inutile de tout doubler pour progresser nettement.
- Le « point faible » change après chaque correction : on recalcule, on ne devine pas.
- Le 100 % final suppose que le plan B fonctionne toujours. Copiez-le sur la machine de présentation, pas dans un espace en ligne.

## Démonstration 2 : une fiche de portfolio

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


# ---------------------------------------------------------------------------- une fiche de portfolio, du vague au vérifiable
def noter(fiche):
    criteres = {"problème chiffré": bool(re.search(r"\d", fiche["probleme"])), "rôle précis": bool(re.search(r"\bj'ai\b", fiche["role"].lower())),
                "résultat comparé": bool(re.search(r"\d.*(contre|au lieu de|à la place)", fiche["resultat"])), "lien ouvrable": fiche.get("lien", "").startswith("https://"),
                "limite assumée": len(fiche.get("limites", "")) > 10, "lecture en 30 secondes": len(" ".join(fiche.values()).split()) <= 110}
    return criteres

VAGUE = {"titre": "Projet IA", "probleme": "Améliorer la gestion des vélos", "role": "Travail en équipe sur l'IA", "resultat": "Très bons résultats", "lien": "sur demande"}
PRECISE = {"titre": "Pédalia : prévoir la demande de vélos et préparer les transferts", "probleme": "1 samedi sur 5, une agence manquait de vélos.",
           "role": "J'ai conçu le pipeline, le modèle et l'API ; données simulées dans le cadre du bootcamp.", "resultat": "Erreur de 2,2 vélos contre 4,6 pour la méthode de référence.",
           "lien": "https://example.org/pedalia", "limites": "Les jours de fête ne sont pas pris en compte."}
for fiche in (VAGUE, PRECISE):
    c = noter(fiche)
    print(f"{fiche['titre'][:40]:<41} {sum(c.values())}/6", "" if all(c.values()) else "manque : " + ", ".join(k for k, v in c.items() if not v))
```

La fiche vague n'est pas fausse : elle est inutilisable. Un recruteur ne sait ni ce que vous avez fait, ni si cela marche. La fiche précise se lit en trente secondes et donne envie d'ouvrir le lien.
