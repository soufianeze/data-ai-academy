---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : du type Python au schéma JSON

```python-run
import inspect
import typing


def creer_reservation(salle: typing.Literal["A", "B", "C"], debut: int, duree: int = 60, participants: list = None):
    """Réserve une salle de réunion."""


TYPES = {str: "string", int: "integer", float: "number", bool: "boolean", list: "array"}
for nom, p in inspect.signature(creer_reservation).parameters.items():
    if typing.get_origin(p.annotation) is typing.Literal:
        regle = {"type": "string", "enum": list(typing.get_args(p.annotation))}
    else:
        regle = {"type": TYPES[p.annotation]}
    requis = p.default is inspect.Parameter.empty
    print(f"{nom:<13} {str(regle):<45} {'requis' if requis else 'facultatif, défaut ' + repr(p.default)}")
```

C'est ce que fait `FastMCP` (avec Pydantic, plus complet) : le schéma est **toujours cohérent** avec le code, puisqu'il en est dérivé. Un `Literal` empêche le modèle d'inventer une salle « D ».

## Exemple 2 : une bonne et une mauvaise déclaration

```python-run
mauvais = {"name": "gestion", "description": "Fonction de gestion. Utilise la table t_resa (v2, voir JIRA-123).",
           "inputSchema": {"type": "object", "properties": {"action": {"type": "string"}, "data": {"type": "string"}}}}
bon = {"name": "creer_reservation", "description": "Réserve une salle de réunion. Renvoie le numéro de réservation ou les créneaux libres si la salle est prise.",
       "inputSchema": {"type": "object", "properties": {"salle": {"type": "string", "enum": ["A", "B", "C"]},
                                                        "debut": {"type": "integer"}, "duree": {"type": "integer"}}, "required": ["salle", "debut"]}}


def audit(d):
    remarques = []
    if "_" not in d["name"]:
        remarques.append("nom sans verbe-objet")
    if len(d["description"]) < 40 or "table" in d["description"] or "JIRA" in d["description"]:
        remarques.append("description peu utile au modèle")
    props = d["inputSchema"]["properties"]
    if any(p.get("type") == "string" and "enum" not in p for p in props.values()) and {"action", "data"} & set(props):
        remarques.append("paramètres fourre-tout")
    if not d["inputSchema"].get("required"):
        remarques.append("aucun paramètre requis déclaré")
    return remarques or ["rien à signaler"]


for d in [mauvais, bon]:
    print(f"{d['name']:<18} {audit(d)}")
```

Le modèle ne connaît ni votre base ni vos tickets internes : la description doit dire **quand** utiliser l'outil et **ce qu'il renvoie**.

## Exemple 3 : une erreur actionnable

```python-run
def reserver(salle, debut, occupees={("A", 10), ("A", 11)}):
    if (salle, debut) in occupees:
        libres = [h for h in range(9, 18) if (salle, h) not in occupees][:3]
        return {"isError": True, "text": f"La salle {salle} est prise à {debut} h. Créneaux libres : {libres}."}
    return {"isError": False, "text": f"Salle {salle} réservée à {debut} h."}


for essai in [("A", 10), ("A", 9)]:
    print(reserver(*essai))
```

Un message comme « erreur 409 » ne permet pas au modèle de rebondir ; « prise à 10 h, créneaux libres : 9, 12, 13 » lui permet de proposer une solution à l'utilisateur, souvent sans nouvel appel inutile.
