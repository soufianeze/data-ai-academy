---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : récupérer le JSON d'une réponse bavarde

```python-run
import json

CLOTURE = "`" * 3                                                   # trois accents graves
reponses = [
    '{"categorie": "acces", "urgence": 2}',
    f'Voici l\'analyse demandée :\n{CLOTURE}json\n{{"categorie": "reseau", "urgence": 1}}\n{CLOTURE}\nN\'hésitez pas si besoin.',
    "La catégorie est accès et l'urgence est 2.",
    '{"categorie": "materiel", "urgence": 3,}',
]


def extraire(texte):
    debut, fin = texte.find("{"), texte.rfind("}")
    if debut == -1 or fin < debut:
        return None, "aucun objet JSON"
    try:
        return json.loads(texte[debut:fin + 1]), None
    except json.JSONDecodeError as e:
        return None, f"JSON invalide : {e.msg}"


for r in reponses:
    print(extraire(r))
```

Le texte autour du JSON se retire facilement ; une réponse en prose ou un JSON mal formé (la virgule finale) doit être signalé, pas deviné. Le préremplissage par `{` et l'appel d'outil forcé évitent la plupart de ces cas.

## Exemple 2 : un schéma JSON à partir d'une description

```python-run
import json
from dataclasses import MISSING, dataclass, field, fields
from typing import Literal, get_args, get_origin


@dataclass
class AnalyseTicket:
    categorie: Literal["materiel", "logiciel", "acces", "reseau", "autre"]
    urgence: int
    resume: str
    entites: list[str] = field(default_factory=list)


def schema_json(classe):
    types = {str: "string", int: "integer", float: "number", bool: "boolean"}
    proprietes, obligatoires = {}, []
    for f in fields(classe):
        if get_origin(f.type) is Literal:
            proprietes[f.name] = {"enum": list(get_args(f.type))}
        elif get_origin(f.type) is list:
            proprietes[f.name] = {"type": "array", "items": {"type": types[get_args(f.type)[0]]}}
        else:
            proprietes[f.name] = {"type": types[f.type]}
        if f.default is MISSING and f.default_factory is MISSING:          # ni valeur ni fabrique par défaut
            obligatoires.append(f.name)
    return {"type": "object", "properties": proprietes, "required": obligatoires}


print(json.dumps(schema_json(AnalyseTicket), ensure_ascii=False, indent=1))
```

Le schéma JSON est la langue commune entre votre code et le modèle : on le place dans le prompt, ou dans l'`input_schema` d'un outil. Avec Pydantic, `model_json_schema()` le produit directement, contraintes comprises (`minimum`, `maxLength`, descriptions).

## Exemple 3 : des erreurs localisées

```python-run
sortie = {"categorie": "imprimante", "urgence": "haute", "entites": ["Excel", 42]}
CATEGORIES = {"materiel", "logiciel", "acces", "reseau", "autre"}
erreurs = []
if sortie.get("categorie") not in CATEGORIES:
    erreurs.append(("categorie", f"valeur {sortie.get('categorie')!r} hors de {sorted(CATEGORIES)}"))
if not isinstance(sortie.get("urgence"), int):
    erreurs.append(("urgence", "entier de 1 à 4 attendu"))
if "resume" not in sortie:
    erreurs.append(("resume", "champ obligatoire"))
for i, e in enumerate(sortie.get("entites", [])):
    if not isinstance(e, str):
        erreurs.append((f"entites.{i}", "texte attendu"))
for lieu, message in erreurs:
    print(f"- {lieu} : {message}")
```

Ces messages sont écrits pour être **renvoyés au modèle** : « categorie : valeur 'imprimante' hors de [...] » lui indique précisément quoi corriger. C'est le principe de la boucle de réparation du code commenté.
