---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un mini-validateur qui reproduit l'essentiel de Pydantic pour les sorties de LLM, et la boucle de réparation qui l'utilise : extraction du JSON, validation du schéma (types, énumérations, bornes, longueurs, listes, objets imbriqués, champs optionnels), règles métier, schéma JSON pour le prompt, puis renvoi des erreurs au modèle jusqu'à obtenir une sortie valide ou atteindre le nombre maximal d'essais.

```python-run
import json
import types
from dataclasses import MISSING, dataclass, field, fields, is_dataclass
from typing import Literal, Union, get_args, get_origin


def extraire_json(texte):                                                   # 1. syntaxe : retrouver l'objet JSON
    debut, fin = texte.find("{"), texte.rfind("}")
    if debut == -1 or fin < debut:
        return None, [("", "aucun objet JSON dans la réponse")]
    try:
        return json.loads(texte[debut:fin + 1]), []
    except json.JSONDecodeError as e:
        return None, [("", f"JSON invalide : {e.msg}")]


def _valeur(type_, v, loc, meta, erreurs):                                  # 2. schéma : une valeur selon son type
    origine, args = get_origin(type_), get_args(type_)
    if origine in (Union, types.UnionType):                                 # X | None
        if v is None and type(None) in args:
            return None
        type_ = next(a for a in args if a is not type(None))
        origine, args = get_origin(type_), get_args(type_)
    if origine is Literal:
        if v not in args:
            erreurs.append((loc, f"valeur {v!r} hors de {list(args)}"))
        return v
    if origine is list:
        if not isinstance(v, list):
            erreurs.append((loc, "liste attendue"))
            return v
        return [_valeur(args[0], x, f"{loc}.{i}", {}, erreurs) for i, x in enumerate(v)]
    if is_dataclass(type_):
        objet, sous = valider(type_, v, loc + ".")
        erreurs += sous
        return objet
    if type_ is int and isinstance(v, str) and v.strip().lstrip("-").isdigit():
        v = int(v)                                                          # coercition prudente : "3" → 3
    if type_ is float and isinstance(v, int) and not isinstance(v, bool):
        v = float(v)
    if not isinstance(v, type_) or (isinstance(v, bool) and type_ is not bool):
        erreurs.append((loc, f"{type_.__name__} attendu, reçu {type(v).__name__}"))
        return v
    if "ge" in meta and v < meta["ge"] or "le" in meta and v > meta["le"]:
        erreurs.append((loc, f"valeur entre {meta.get('ge')} et {meta.get('le')} attendue"))
    if "max_length" in meta and len(v) > meta["max_length"]:
        erreurs.append((loc, f"au plus {meta['max_length']} caractères"))
    if "min_length" in meta and len(v) < meta["min_length"]:
        erreurs.append((loc, f"au moins {meta['min_length']} caractères"))
    return v


def valider(classe, donnees, prefixe=""):                                   # 3. un objet complet
    if not isinstance(donnees, dict):
        return None, [(prefixe.rstrip("."), "objet attendu")]
    erreurs, valeurs = [], {}
    for f in fields(classe):
        loc = prefixe + f.name
        if f.name not in donnees:
            if f.default is MISSING and f.default_factory is MISSING:
                erreurs.append((loc, "champ obligatoire"))
            continue
        valeurs[f.name] = _valeur(f.type, donnees[f.name], loc, dict(f.metadata), erreurs)
    erreurs += [(prefixe + k, "champ inconnu") for k in donnees if k not in {f.name for f in fields(classe)}]
    if erreurs:
        return None, erreurs
    objet = classe(**valeurs)
    regles = objet.regles() if hasattr(objet, "regles") else []             # 4. règles métier
    return (None, [(prefixe + l, m) for l, m in regles]) if regles else (objet, [])


def schema_json(classe):
    def de_type(t):
        o, a = get_origin(t), get_args(t)
        if o in (Union, types.UnionType):
            return {"anyOf": [de_type(x) for x in a]}
        if o is Literal:
            return {"enum": list(a)}
        if o is list:
            return {"type": "array", "items": de_type(a[0])}
        if is_dataclass(t):
            return schema_json(t)
        return {"type": {str: "string", int: "integer", float: "number", bool: "boolean", type(None): "null"}[t]}
    props = {f.name: {**de_type(f.type), **{ {"ge": "minimum", "le": "maximum", "max_length": "maxLength",
             "min_length": "minLength"}[k]: v for k, v in f.metadata.items()}} for f in fields(classe)}
    requis = [f.name for f in fields(classe) if f.default is MISSING and f.default_factory is MISSING]
    return {"type": "object", "properties": props, "required": requis, "additionalProperties": False}


def obtenir_structure(llm, consigne, classe, essais_max=3):                 # 5. la boucle de réparation
    messages = [consigne + "\nRéponds uniquement avec un objet JSON conforme à ce schéma : "
                + json.dumps(schema_json(classe), ensure_ascii=False)]
    historique = []
    for essai in range(1, essais_max + 1):
        texte = llm(messages)
        donnees, erreurs = extraire_json(texte)
        if donnees is not None:
            objet, erreurs = valider(classe, donnees)
            if objet is not None:
                return objet, {"statut": "valide", "essais": essai, "erreurs": historique}
        historique.append(erreurs)
        messages += [texte, "Ta réponse contient des erreurs :\n" + "\n".join(f"- {l or 'réponse'} : {m}" for l, m in erreurs)
                     + "\nRenvoie l'objet JSON corrigé, sans autre texte."]
    return None, {"statut": "a_verifier", "essais": essais_max, "erreurs": historique}   # repli explicite


# ---------------------------------------------------------------------------- 6. un schéma et un modèle simulé
@dataclass
class Entite:
    type: Literal["logiciel", "materiel", "personne", "lieu"]
    valeur: str = field(metadata={"min_length": 1, "max_length": 80})


@dataclass
class AnalyseTicket:
    categorie: Literal["materiel", "logiciel", "acces", "reseau", "autre"]
    urgence: int = field(metadata={"ge": 1, "le": 4})
    resume: str = field(metadata={"max_length": 120})
    entites: list[Entite] = field(default_factory=list)
    client_vip: bool | None = None

    def regles(self):
        if self.categorie == "autre" and self.urgence == 1:
            return [("urgence", "un ticket « autre » ne peut pas être bloquant")]
        return []


REPONSES = [                                                                # ce que « répond » le modèle, essai après essai
    'Voici mon analyse : {"categorie": "accès", "urgence": "2", "resume": "Compte verrouillé après trois essais",'
    ' "entites": [{"type": "application", "valeur": "VPN"}]}',
    '{"categorie": "acces", "urgence": "2", "resume": "Compte verrouillé après trois essais",'
    ' "entites": [{"type": "logiciel", "valeur": "VPN"}]}',
]


def llm_simule(messages):
    return REPONSES[min(len(messages) // 2, len(REPONSES) - 1)]


print(json.dumps(schema_json(AnalyseTicket), ensure_ascii=False)[:220], "…")
objet, rapport = obtenir_structure(llm_simule, "Analyse ce ticket : mon compte VPN est verrouillé.", AnalyseTicket)
print("\nRésultat :", objet)
print("Rapport :", rapport)

print("\nValidations directes :")
for donnees in [{"categorie": "autre", "urgence": 1, "resume": "Question sur la cantine"},
                {"categorie": "reseau", "urgence": 7, "resume": "x" * 130, "client_vip": "oui"},
                {"categorie": "materiel", "urgence": 3, "resume": "Écran", "entites": [{"type": "materiel"}], "priorite": 1}]:
    print(" ", valider(AnalyseTicket, donnees)[1])
```

**Ce qu'il faut remarquer**

- Le validateur **collecte toutes les erreurs** avec leur emplacement (`entites.0.type`) au lieu de s'arrêter à la première : le modèle peut tout corriger en un seul essai.
- La **coercition** est volontairement limitée : `"2"` devient `2`, mais `"accès"` n'est pas transformé en `"acces"`. Deviner une valeur d'énumération reviendrait à inventer une donnée ; on demande plutôt au modèle de corriger.
- Les **règles métier** (`regles`) ne s'appliquent qu'une fois le schéma respecté : on ne vérifie pas la cohérence de champs mal typés.
- La boucle de réparation renvoie au modèle **sa propre réponse et la liste des erreurs** : ici, le premier essai contenait deux erreurs (catégorie accentuée, type d'entité inventé), corrigées au deuxième essai.
- Après le dernier essai, le statut `a_verifier` est un **repli explicite** : l'appelant décide (file de vérification humaine, message d'erreur), aucune valeur n'est inventée.
- Avec Pydantic, `valider` correspond à `model_validate`, `schema_json` à `model_json_schema`, et `regles` à un `model_validator`.
