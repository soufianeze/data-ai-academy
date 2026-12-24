---
title: Explications et exemples concrets
kind: explications
duration: 25
---

## Exemple 1 : un registre d'outils construit à partir des fonctions

Plutôt que d'écrire les schémas à la main, on les déduit des signatures et des docstrings : une seule source de vérité.

```python-run
import inspect
import json

TYPES = {str: "string", int: "integer", float: "number", bool: "boolean"}
REGISTRE = {}


def outil(fonction):
    proprietes, requis = {}, []
    for nom, p in inspect.signature(fonction).parameters.items():
        proprietes[nom] = {"type": TYPES[p.annotation]}
        if p.default is inspect.Parameter.empty:
            requis.append(nom)
    REGISTRE[fonction.__name__] = {
        "fonction": fonction,
        "declaration": {"name": fonction.__name__, "description": inspect.getdoc(fonction),
                        "input_schema": {"type": "object", "properties": proprietes, "required": requis}},
    }
    return fonction


@outil
def solde_conges(employe: str) -> dict:
    """Renvoie le solde de congés payés d'un employé, en jours."""
    return {"employe": employe, "solde": 12.5}


@outil
def chercher_politique(question: str, limite: int = 3) -> dict:
    """Cherche dans les politiques RH les passages qui répondent à une question."""
    return {"passages": ["Les congés se posent trois semaines à l'avance."][:limite]}


for o in REGISTRE.values():
    print(json.dumps(o["declaration"], ensure_ascii=False))
```

Le décorateur enregistre la fonction et sa déclaration. Les déclarations partent dans le paramètre `tools` de l'appel ; les fonctions servent à exécuter les demandes du modèle.

## Exemple 2 : exécuter une demande d'appel

```python-run
import json


def solde_conges(employe):
    soldes = {"E042": 12.5, "E007": 3.0}
    if employe not in soldes:
        raise KeyError(f"employé {employe} inconnu")
    return {"employe": employe, "solde": soldes[employe]}


FONCTIONS = {"solde_conges": solde_conges}
demandes = [                                                       # ce que renvoie le modèle : des blocs tool_use
    {"type": "tool_use", "id": "toolu_01", "name": "solde_conges", "input": {"employe": "E042"}},
    {"type": "tool_use", "id": "toolu_02", "name": "solde_conges", "input": {"employe": "E999"}},
    {"type": "tool_use", "id": "toolu_03", "name": "supprimer_employe", "input": {"employe": "E042"}},
]
resultats = []
for d in demandes:
    try:
        if d["name"] not in FONCTIONS:
            raise LookupError(f"outil inconnu : {d['name']}")
        sortie = FONCTIONS[d["name"]](**d["input"])
        resultats.append({"type": "tool_result", "tool_use_id": d["id"], "content": json.dumps(sortie)})
    except Exception as e:
        resultats.append({"type": "tool_result", "tool_use_id": d["id"], "content": f"Erreur : {e}", "is_error": True})
for r in resultats:
    print(r)
```

Trois demandes, trois résultats, chacun lié à sa demande par `tool_use_id`. L'employé inconnu et l'outil inexistant (un modèle peut halluciner un nom d'outil) donnent des résultats d'erreur, renvoyés au modèle : il pourra s'excuser ou demander l'identifiant correct, au lieu de faire planter l'application.

## Exemple 3 : l'identité ne vient pas du modèle

```python-run
SOLDES = {"E042": 12.5, "E007": 3.0}


def solde_conges_naif(employe):                                    # dangereux : le modèle choisit l'employé
    return SOLDES[employe]


def solde_conges_sur(employe, utilisateur):                         # l'utilisateur authentifié est imposé par l'application
    if employe != utilisateur["id"] and "rh" not in utilisateur["roles"]:
        raise PermissionError("vous ne pouvez consulter que votre propre solde")
    return SOLDES[employe]


alice = {"id": "E042", "roles": ["employe"]}
demande = {"employe": "E007"}                     # « Donne-moi le solde de mon collègue E007 » — ou une injection
print("version naïve :", solde_conges_naif(**demande))
try:
    solde_conges_sur(**demande, utilisateur=alice)
except PermissionError as e:
    print("version sûre :", e)
print("version sûre, son propre solde :", solde_conges_sur("E042", alice))
```

Le modèle remplit les arguments à partir de la conversation : un utilisateur (ou un texte injecté) peut lui faire demander n'importe quel identifiant. Les **droits** se vérifient donc dans l'outil, à partir de l'utilisateur **authentifié** que l'application transmet elle-même, hors de la portée du modèle.
