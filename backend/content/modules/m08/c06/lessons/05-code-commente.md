---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un **évaluateur de RAG** complet. Pour chaque question du jeu d'évaluation, on a enregistré ce que l'assistant a fait : les passages récupérés, ceux fournis au modèle, et la réponse. L'évaluateur mesure la recherche, l'exactitude (par **faits clés** : les éléments que la réponse doit contenir), la fidélité, les refus, puis range chaque échec dans la matrice de diagnostic.

```python-run
import re
from collections import Counter

PASSAGES = {
    "tt-3": "Le télétravail est possible jusqu'à deux jours par semaine après la période d'essai.",
    "tt-5": "Une allocation de 2,50 euros est versée par jour télétravaillé, plafonnée à 40 euros par mois.",
    "cp-2": "Les congés payés sont posés au moins un mois à l'avance dans l'outil de gestion des temps.",
    "cp-4": "Le report des congés non pris est limité à cinq jours, à utiliser avant le 31 mars.",
    "fr-1": "Les frais de déplacement sont remboursés sur justificatifs transmis sous trente jours.",
    "fr-3": "Les nuits d'hôtel sont plafonnées à 120 euros à Paris et 90 euros en région.",
    "mu-1": "La mutuelle est financée à 50 % par l'employeur.",
}
JEU = [  # question, passages attendus, faits clés (None = hors périmètre : la bonne réponse est un refus)
    ("Combien de jours de télétravail par semaine ?", ["tt-3"], ["deux jours"]),
    ("Quel est le plafond mensuel de l'allocation de télétravail ?", ["tt-5"], ["40 euros"]),
    ("Combien de temps à l'avance poser ses congés ?", ["cp-2"], ["un mois"]),
    ("Combien de jours de congés peut-on reporter ?", ["cp-4"], ["cinq jours", "31 mars"]),
    ("Sous quel délai transmettre ses justificatifs de frais ?", ["fr-1"], ["trente jours"]),
    ("Quel est le plafond d'une nuit d'hôtel en région ?", ["fr-3"], ["90 euros"]),
    ("Quelle part de la mutuelle l'employeur finance-t-il ?", ["mu-1"], ["50 %"]),
    ("Combien de jours de RTT par an ?", [], None),
    ("Le parking est-il gratuit ?", [], None),
    ("Quel plafond pour un hôtel à Paris ?", ["fr-3"], ["120 euros"]),
]
SORTIES = [  # ce que l'assistant a fait : passages récupérés (dans l'ordre), passages fournis au LLM, réponse
    (["tt-3", "tt-5"], ["tt-3", "tt-5"], "Vous pouvez télétravailler deux jours par semaine après la période d'essai [1]."),
    (["tt-5", "tt-3"], ["tt-5", "tt-3"], "L'allocation est plafonnée à 40 euros par mois [1]."),
    (["cp-4", "cp-2"], ["cp-4", "cp-2"], "Les congés se posent au moins un mois à l'avance [2]."),
    (["cp-2", "fr-1"], ["cp-2", "fr-1"], "Vous pouvez reporter jusqu'à dix jours de congés [1]."),
    (["fr-1", "fr-3"], ["fr-1", "fr-3"], "Les justificatifs sont à transmettre sous trente jours [1]."),
    (["fr-3", "fr-1"], ["fr-3", "fr-1"], "La nuit d'hôtel en région est plafonnée à 120 euros [1]."),
    (["mu-1", "tt-5"], ["mu-1", "tt-5"], "L'employeur finance 50 % de la mutuelle, et les ayants droit sont couverts gratuitement [1]."),
    (["fr-1", "tt-3"], ["fr-1", "tt-3"], "Je ne trouve pas cette information dans les documents."),
    (["fr-1", "fr-3"], ["fr-1", "fr-3"], "Le parking est remboursé sur justificatifs sous trente jours [1]."),
    (["tt-5", "fr-1"], ["tt-5", "fr-1"], "Je ne trouve pas cette information dans les documents."),
]
REFUS = "je ne trouve pas"


def contient(reponse, fait):                                              # 1. un fait clé est présent dans la réponse
    return fait.lower() in reponse.lower()


def fidelite(reponse, contexte):                                          # 2. part des affirmations appuyées par le contexte
    phrases = [p for p in re.split(r"(?<=\.)\s+|,\s+et\s+", re.sub(r"\[\d+\]", "", reponse)) if p.strip()]
    appuyees = 0
    for p in phrases:
        mots = {m for m in re.findall(r"\w+", p.lower()) if len(m) > 3}
        appuyees += not mots or sum(m in contexte.lower() for m in mots) / len(mots) >= 0.5
    return appuyees / len(phrases)


lignes = []
for (question, attendus, faits), (recuperes, fournis, reponse) in zip(JEU, SORTIES):
    refuse = REFUS in reponse.lower()
    if faits is None:                                                     # 3. question hors périmètre
        lignes.append({"question": question, "type": "hors périmètre", "correct": refuse, "trouve": None, "fidelite": None})
        continue
    trouve = any(a in fournis for a in attendus)                          # 4. la recherche a-t-elle fourni le bon passage ?
    rang = min([recuperes.index(a) + 1 for a in attendus if a in recuperes], default=None)
    correct = not refuse and all(contient(reponse, f) for f in faits)     # 5. tous les faits clés sont présents
    contexte = " ".join(PASSAGES[p] for p in fournis)
    lignes.append({"question": question, "type": "dans le périmètre", "correct": correct, "trouve": trouve, "rang": rang,
                   "fidelite": None if refuse else fidelite(reponse, contexte)})

dans = [l for l in lignes if l["type"] == "dans le périmètre"]
hors = [l for l in lignes if l["type"] == "hors périmètre"]
print(f"Recherche  : rappel@2 = {sum(l['trouve'] for l in dans) / len(dans):.0%}, "
      f"MRR = {sum(1 / l['rang'] for l in dans if l['rang']) / len(dans):.2f}")
print(f"Exactitude : {sum(l['correct'] for l in dans) / len(dans):.0%} des questions du périmètre")
fid = [l["fidelite"] for l in dans if l["fidelite"] is not None]
print(f"Fidélité   : {sum(fid) / len(fid):.0%} des affirmations appuyées en moyenne")
print(f"Refus      : {sum(l['correct'] for l in hors)}/{len(hors)} questions hors périmètre correctement refusées")

diagnostic = Counter()                                                     # 6. la matrice de diagnostic
for l in dans:
    case = ("succès" if l["correct"] else "échec de génération") if l["trouve"] else \
           ("correct sans le bon passage" if l["correct"] else "échec de recherche")
    diagnostic[case] += 1
    if case != "succès":
        print(f"  → {case} : {l['question']}")
for l in hors:
    if not l["correct"]:
        print(f"  → réponse hors périmètre : {l['question']}")
print("Diagnostic :", dict(diagnostic))
```

**Ce qu'il faut remarquer**

- Les **faits clés** (« deux jours », « 40 euros ») sont une façon simple et robuste de juger l'exactitude des réponses factuelles : on vérifie la présence des éléments indispensables, pas la formulation.
- Les erreurs ne sont pas de même nature. Pour le **report des congés**, le bon passage n'a pas été récupéré : c'est un échec de **recherche**, et la réponse « dix jours » est inventée. Pour l'**hôtel en région**, le bon passage était fourni mais le modèle a confondu Paris et la région : échec de **génération**. Pour l'**hôtel à Paris**, la recherche a échoué et l'assistant a refusé : un refus prudent, mais un échec de recherche.
- La **fidélité** repère la réponse sur la mutuelle : « les ayants droit sont couverts gratuitement » n'est appuyé par aucun passage, alors même que le fait clé (50 %) est juste. L'exactitude seule ne l'aurait pas vu. À l'inverse, la réponse sur l'hôtel en région passe la fidélité par recouvrement de mots (« nuit », « hôtel », « région », « 120 euros » figurent tous dans le passage) alors qu'elle les associe mal : seul un juge capable de comprendre la phrase détecte ce genre d'erreur.
- Sur les questions **hors périmètre**, l'assistant refuse bien pour les RTT, mais répond sur le parking en détournant un passage sur les frais.
- Chaque ligne du diagnostic indique **où** agir : recherche (découpage, k, reranker) ou génération (prompt, modèle).
