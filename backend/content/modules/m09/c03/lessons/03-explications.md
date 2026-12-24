---
title: Explications et exemples concrets
kind: explications
duration: 25
---

## Exemple 1 : un registre de prompts versionnés

```python-run
import hashlib
import string

PROMPTS = {
    ("classer_ticket", 1): {"systeme": "Classe ce ticket.", "utilisateur": "{ticket}", "max_tokens": 50},
    ("classer_ticket", 2): {"systeme": "Classe ce ticket parmi : materiel, logiciel, acces, reseau. Réponds uniquement par l'étiquette.",
                            "utilisateur": "Ticket : {ticket}", "max_tokens": 10},
}


def empreinte(prompt):
    contenu = "\n".join(f"{k}={prompt[k]}" for k in sorted(prompt))
    return hashlib.sha256(contenu.encode()).hexdigest()[:12]


def rendre(identifiant, version=None, **variables):
    version = version or max(v for (i, v) in PROMPTS if i == identifiant)        # la dernière version par défaut
    prompt = PROMPTS[(identifiant, version)]
    attendues = {n for _, n, _, _ in string.Formatter().parse(prompt["utilisateur"]) if n}
    if attendues - set(variables):
        raise ValueError(f"variables manquantes : {sorted(attendues - set(variables))}")
    return {"version": version, "empreinte": empreinte(prompt), "systeme": prompt["systeme"],
            "utilisateur": prompt["utilisateur"].format(**variables), "max_tokens": prompt["max_tokens"]}


print(rendre("classer_ticket", ticket="L'écran reste noir"))
print(rendre("classer_ticket", version=1, ticket="L'écran reste noir")["empreinte"])
try:
    rendre("classer_ticket", texte="oubli du nom de variable")
except ValueError as e:
    print("Erreur :", e)
```

Le rendu vérifie les variables **avant** l'appel au modèle : une faute de nom donne une erreur claire en test, pas une requête absurde en production. L'empreinte change dès qu'un caractère du prompt ou de ses paramètres change : un test peut exiger qu'une empreinte modifiée s'accompagne d'une nouvelle version.

## Exemple 2 : le prompt change le comportement

Le modèle simulé de ce chapitre lit les étiquettes, les exemples et les consignes de format de son prompt, comme le ferait (bien mieux) un vrai modèle.

```python-run
import re


def modele_simule(systeme, utilisateur):
    etiquettes = re.search(r"(?:parmi|possibles) ?: ([\w, ]+)", systeme)
    etiquettes = [e.strip() for e in etiquettes.group(1).split(",")] if etiquettes else ["inconnu"]
    exemples = re.findall(r"« (.+?) » → (\w+)", systeme)
    racines = lambda t: {m[:5] for m in re.findall(r"\w{4,}", t.lower())}
    mots = racines(utilisateur)
    scores = {e: len(mots & racines(e)) + sum(len(mots & racines(x)) for x, et in exemples if et == e) for e in etiquettes}
    choix = max(etiquettes, key=lambda e: scores[e])
    if "uniquement par l'étiquette" in systeme:
        return choix
    return f"Il me semble qu'il s'agit d'un problème de type {choix}, mais je peux me tromper."


tickets = ["Mon écran reste noir au démarrage", "Impossible de me connecter au VPN depuis chez moi", "Mot de passe expiré"]
systemes = {
    "v1": "Classe ce ticket.",
    "v2": "Classe ce ticket parmi : materiel, logiciel, acces, reseau. Réponds uniquement par l'étiquette.",
    "v3": "Classe ce ticket parmi : materiel, logiciel, acces, reseau. Réponds uniquement par l'étiquette.\n"
          "Exemples :\n- « écran noir » → materiel\n- « connexion VPN impossible » → reseau\n- « mot de passe oublié » → acces",
}
for version, systeme in systemes.items():
    print(version, [modele_simule(systeme, f"Ticket : {t}") for t in tickets])
```

Sans liste d'étiquettes, la sortie est inutilisable ; sans consigne de format, elle est bavarde et difficile à analyser ; sans exemples, le modèle se rabat sur la première étiquette quand rien dans le ticket ne correspond à un nom d'étiquette. Chaque version corrige un défaut : c'est le cycle normal de mise au point d'un prompt, mesuré à chaque étape sur un jeu d'évaluation.

## Exemple 3 : le format Server-Sent Events

```python-run
import json


def en_sse(morceaux):
    for morceau in morceaux:
        yield f"data: {json.dumps({'texte': morceau}, ensure_ascii=False)}\n\n"
    yield "data: [FIN]\n\n"


def lire_sse(flux):
    texte = ""
    for evenement in "".join(flux).split("\n\n"):
        if not evenement.startswith("data: "):
            continue
        donnees = evenement[len("data: "):]
        if donnees == "[FIN]":
            break
        texte += json.loads(donnees)["texte"]
    return texte


flux = list(en_sse(["Le télétravail ", "est possible ", "deux jours ", "par semaine."]))
print(repr(flux[0]))
print(lire_sse(flux))
```

Chaque événement est une ligne `data:` suivie d'une ligne vide. Encoder chaque morceau en JSON évite qu'un retour à la ligne dans le texte ne casse le découpage. Un événement de fin explicite permet au client de distinguer une réponse terminée d'une connexion coupée.
