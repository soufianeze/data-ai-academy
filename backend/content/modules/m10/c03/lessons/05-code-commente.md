---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un agent ReAct complet : une base documentaire sur des agences, un outil de recherche, une calculatrice sûre, l'analyse du format ReAct, un modèle simulé qui raisonne étape par étape, la boucle ReAct avec réflexion facultative, et un vérificateur qui contrôle que le nombre annoncé provient bien d'un calcul observé.

```python-run
import ast
import operator
import re
import numpy as np

AGENCES = {"Lyon": {"directeur": "Claire Martin", "ca": 4.2, "employes": 35}, "Nantes": {"directeur": "Hugo Petit", "ca": 2.7, "employes": 18},
           "Lille": {"directeur": "Sarah Benali", "ca": 3.6, "employes": 30}, "Bordeaux": {"directeur": "Paul Roux", "ca": 1.9, "employes": 12}}
DOCUMENTS = [f"L'agence de {v} est dirigée par {a['directeur']}." for v, a in AGENCES.items()] + \
            [f"En 2026, l'agence de {v} a réalisé un chiffre d'affaires de {a['ca']} millions d'euros." for v, a in AGENCES.items()] + \
            [f"L'agence de {v} compte {a['employes']} salariés." for v, a in AGENCES.items()]


def chercher(requete):                                                     # 1. un outil de recherche (par mots communs)
    mots = {m for m in re.findall(r"\w{4,}", requete.lower())}
    scores = [(len(mots & set(re.findall(r"\w{4,}", d.lower()))), d) for d in DOCUMENTS]
    meilleur = max(scores)
    return meilleur[1] if meilleur[0] >= 3 else "Aucun document pertinent."


OPERATIONS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv, ast.USub: operator.neg}


def calculer(expression):                                                  # 2. une calculatrice sûre : pas d'eval
    def evaluer(noeud):
        if isinstance(noeud, ast.Constant) and isinstance(noeud.value, (int, float)):
            return noeud.value
        if isinstance(noeud, ast.BinOp) and type(noeud.op) in OPERATIONS:
            return OPERATIONS[type(noeud.op)](evaluer(noeud.left), evaluer(noeud.right))
        if isinstance(noeud, ast.UnaryOp) and type(noeud.op) in OPERATIONS:
            return OPERATIONS[type(noeud.op)](evaluer(noeud.operand))
        raise ValueError("expression non autorisée")
    return round(evaluer(ast.parse(expression, mode="eval").body), 4)


OUTILS = {"chercher": chercher, "calculer": calculer}


def analyser(texte):                                                       # 3. lire une étape au format ReAct
    final = re.search(r"Réponse finale\s*:\s*(.+)", texte)
    if final:
        return {"final": final.group(1).strip()}
    action = re.search(r"Pensée\s*:\s*(.+?)\s*Action\s*:\s*(\w+)\[(.*)\]", texte, re.S)
    if not action:
        return {"erreur": "format invalide : attendu « Pensée : … Action : outil[argument] » ou « Réponse finale : … »"}
    return {"pensee": action.group(1).strip(), "outil": action.group(2), "argument": action.group(3)}


def nombre(texte):
    m = re.search(r"(\d+(?:[.,]\d+)?)", texte)
    return m.group(1).replace(",", ".") if m else None


class LLMReAct:                                                            # 4. un modèle simulé qui raisonne au format ReAct
    def __init__(self, p_raccourci=0.0, graine=0):
        self.p_raccourci, self.rng, self.appels = p_raccourci, np.random.default_rng(graine), 0

    def __call__(self, question, transcription):
        self.appels += 1
        obs = re.findall(r"Observation : (.+)", transcription)
        critique = "Critique :" in transcription
        directeur = re.search(r"dirigée par (\w+ \w+)", question)
        ville = re.search(r"agence de (\w+)", " ".join(obs) + " " + question)
        if not critique and self.rng.random() < self.p_raccourci:           # un raccourci : répondre « de mémoire »
            return f"Réponse finale : {round(float(self.rng.uniform(50, 250)), 1)} milliers d'euros par salarié."
        if directeur and not ville:
            if obs:
                return "Réponse finale : je ne trouve aucune agence dirigée par cette personne."
            return f"Pensée : je dois trouver l'agence dirigée par {directeur.group(1)}. Action : chercher[agence dirigée par {directeur.group(1)}]"
        v = ville.group(1)
        ca = next((nombre(o.split("affaires de")[1]) for o in obs if "affaires de" in o), None)
        effectif = next((nombre(o) for o in obs if "salariés" in o), None)
        if ca is None:
            return f"Pensée : il me faut le chiffre d'affaires de {v}. Action : chercher[chiffre d'affaires agence {v} 2026]"
        if effectif is None:
            return f"Pensée : il me faut l'effectif de {v}. Action : chercher[salariés agence {v}]"
        calcul = next((o for o in obs if re.fullmatch(r"[\d.]+", o.strip())), None)
        if calcul is None:
            return f"Pensée : je calcule le chiffre d'affaires par salarié en milliers d'euros. Action : calculer[{ca} * 1000 / {effectif}]"
        return f"Réponse finale : {round(float(calcul), 1)} milliers d'euros par salarié ({v})."


def react(modele, question, max_etapes=8, verifier=None):                  # 5. la boucle ReAct, avec réflexion facultative
    transcription, critiques = "", 0
    for etape in range(1, max_etapes + 1):
        sortie = modele(question, transcription)
        lu = analyser(sortie)
        if "final" in lu:
            probleme = verifier(lu["final"], transcription) if verifier else None
            if probleme and critiques < 2:
                critiques += 1
                transcription += f"{sortie}\nCritique : {probleme}\n"
                continue
            return lu["final"], etape, transcription + sortie
        if "erreur" in lu:
            observation = lu["erreur"]
        elif lu["outil"] not in OUTILS:
            observation = f"outil inconnu : {lu['outil']}"
        else:
            try:
                observation = str(OUTILS[lu["outil"]](lu["argument"]))
            except (ValueError, SyntaxError) as e:
                observation = f"erreur : {e}"
        transcription += f"{sortie}\nObservation : {observation}\n"
    return None, max_etapes, transcription


def verifier_calcul(reponse, transcription):                               # 6. la réflexion : un nombre doit venir d'un calcul observé
    valeur = nombre(reponse)
    calculs = re.findall(r"Observation : ([\d.]+)\n", transcription)
    if valeur is None or not any(abs(float(c) - float(valeur)) < 0.06 for c in calculs):
        return "le nombre annoncé ne provient d'aucun calcul observé ; recherche les données et calcule."
    return None


# ---------------------------------------------------------------------------- 7. une question à plusieurs étapes
question = "Quel est le chiffre d'affaires par salarié de l'agence dirigée par Sarah Benali ?"
reponse, etapes, transcription = react(LLMReAct(), question)
print(transcription)
print(f"\n→ {reponse} ({etapes} étapes)")
print(f"\nCalculatrice : {calculer('4.2 * 1000 / 35')} ; tentative dangereuse : ", end="")
try:
    calculer("__import__('os').system('rm -rf /')")
except ValueError as e:
    print(e)
```

**Ce qu'il faut remarquer**

- La question demande trois informations qu'aucun document ne réunit : l'agence (à partir du directeur), puis son chiffre d'affaires et son effectif, et enfin un calcul. Le modèle les obtient **une par une**, chaque pensée annonçant l'action suivante.
- Les **observations** sont écrites par le code de la boucle, à partir du résultat réel de l'outil : le modèle ne peut pas les inventer.
- La recherche exige au moins trois mots en commun ; sinon elle répond « Aucun document pertinent » plutôt que de renvoyer un document sans rapport.
- La **calculatrice** analyse l'arbre syntaxique : la tentative d'exécuter une commande système est refusée sans être exécutée.
- La boucle transforme toute anomalie (format invalide, outil inconnu, expression refusée) en observation, et s'arrête au bout de `max_etapes`.
- Le **vérificateur** (`verifier_calcul`) est un contrôle objectif écrit en code : une réponse chiffrée doit correspondre à un résultat de la calculatrice présent dans la trace. Il est utilisé dans les démonstrations.
