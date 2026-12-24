---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : la réflexion rattrape les raccourcis

Le modèle prend un raccourci dans 15 % des étapes : il annonce un chiffre « de mémoire » au lieu de le calculer. On pose 60 questions, avec et sans réflexion.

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


# ---------------------------------------------------------------------------- précision avec et sans réflexion
attendu = {a["directeur"]: round(a["ca"] * 1000 / a["employes"], 1) for a in AGENCES.values()}
for nom_config, verif in [("ReAct", None), ("ReAct + réflexion", verifier_calcul)]:
    modele = LLMReAct(p_raccourci=0.15, graine=1)
    justes = 0
    for i in range(60):
        directeur = list(attendu)[i % 4]
        reponse, _, _ = react(modele, f"Quel est le chiffre d'affaires par salarié de l'agence dirigée par {directeur} ?", verifier=verif)
        justes += reponse is not None and abs(float(nombre(reponse)) - attendu[directeur]) < 0.05
    print(f"{nom_config:<18} réponses exactes {justes / 60:6.1%}   appels au modèle par question {modele.appels / 60:.2f}")
```

Sans réflexion, moins d'une réponse sur deux est exacte : un raccourci de 15 % **par étape**, sur une tâche de cinq étapes, laisse peu de chances d'aller au bout (c'est l'effet des erreurs composées du chapitre 1). Avec le vérificateur, chaque réponse non étayée par un calcul est renvoyée avec une critique, et le modèle reprend sa recherche : toutes les réponses sont exactes, pour environ 1,7 appel de plus par question.

## Démonstration 2 : planifier puis exécuter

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


# ---------------------------------------------------------------------------- planifier puis exécuter
EXTRACTEURS = {"ville": r"agence de (\w+) est dirigée", "ca": r"affaires de ([\d.]+)", "effectif": r"compte (\d+) salariés",
               "resultat": r"^([\d.]+)$"}
appels_modele = 0


def planifier(question):                                                   # un seul appel au modèle produit tout le plan
    global appels_modele
    appels_modele += 1
    directeur = re.search(r"dirigée par (\w+ \w+)", question).group(1)
    return [("chercher", f"agence dirigée par {directeur}", "ville"), ("chercher", "chiffre d'affaires agence {ville} 2026", "ca"),
            ("chercher", "salariés agence {ville}", "effectif"), ("calculer", "{ca} * 1000 / {effectif}", "resultat")]


def executer_plan(plan, demander_humain):
    global appels_modele
    variables = {}
    for numero, (outil, modele_argument, sortie) in enumerate(plan, 1):
        argument = modele_argument.format(**variables)                     # les résultats précédents remplissent le gabarit
        observation = str(OUTILS[outil](argument))
        trouve = re.search(EXTRACTEURS[sortie], observation)
        if not trouve:                                                     # l'étape échoue : on ne devine pas, on demande
            return demander_humain(f"étape {numero} ({outil}[{argument}]) sans résultat : « {observation} »")
        variables[sortie] = trouve.group(1)
    appels_modele += 1                                                     # un dernier appel rédige la réponse
    return f"{round(float(variables['resultat']), 1)} milliers d'euros par salarié ({variables['ville']})"


for directeur in ["Claire Martin", "Paul Roux", "Marc Dupont"]:
    appels_modele = 0
    plan = planifier(f"Quel est le chiffre d'affaires par salarié de l'agence dirigée par {directeur} ?")
    reponse = executer_plan(plan, demander_humain=lambda motif: f"[transmis à un humain] {motif}")
    print(f"{directeur:<14} → {reponse}  ({appels_modele} appel{'s' if appels_modele > 1 else ''} au modèle)")
```

Le plan complet est produit en **un seul appel**, puis exécuté par le code ; un second appel rédige la réponse. C'est deux appels au lieu de cinq pour ReAct. Pour un directeur inconnu, la première étape ne trouve rien : au lieu de continuer avec une donnée devinée, l'exécuteur s'arrête et **transmet à un humain** avec un motif précis.

## Démonstration 3 : valider le plan avant d'agir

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


# ---------------------------------------------------------------------------- valider le plan avant d'agir
EFFETS = {"envoyer_rapport", "publier", "supprimer"}


def plan_rapport(demande):
    destinataire = re.search(r"à (\S+@\S+)", demande).group(1)
    return [("chercher", "chiffre d'affaires agence Lyon 2026"), ("chercher", "salariés agence Lyon"),
            ("calculer", "4.2 * 1000 / 35"), ("envoyer_rapport", destinataire)]


def relecteur_humain(plan):                                                # simule la décision d'un responsable
    for outil, argument in plan:
        if outil in EFFETS and not argument.endswith("@exemple.fr"):
            return False, f"{outil} vers {argument} refusé : destinataire externe"
    return True, "plan approuvé"


for demande in ["Calcule le CA par salarié de Lyon et envoie le rapport à direction@exemple.fr",
                "Calcule le CA par salarié de Lyon et envoie le rapport à contact@concurrent.example"]:
    plan = plan_rapport(demande)
    effets = [f"{o}[{a}]" for o, a in plan if o in EFFETS]
    ok, motif = relecteur_humain(plan)
    print(f"Plan de {len(plan)} étapes, dont actions à effet : {effets} → {motif}")
    if ok:
        resultats = [str(OUTILS[o](a)) for o, a in plan if o not in EFFETS]
        print(f"   exécuté : {resultats[-1]} milliers d'euros par salarié, rapport envoyé")
```

Le plan est relu **avant** toute exécution. Le premier, qui envoie le rapport à une adresse interne, est approuvé et exécuté. Le second contient une action à effet vers un destinataire externe : il est refusé en bloc, et aucune étape n'est exécutée. Relire un plan court est bien plus simple pour un responsable que de surveiller chaque étape d'un agent.
