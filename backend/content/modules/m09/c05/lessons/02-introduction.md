---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Le principe

Un LLM ne peut ni lire votre base de données ni poser un congé. Avec l'**appel d'outils** (*tool calling*, ou *function calling*), on lui décrit des fonctions disponibles ; quand il en a besoin, il répond par une **demande d'appel** (le nom de l'outil et ses arguments en JSON). Votre code exécute la fonction, renvoie le résultat, et le modèle continue.

```text
 utilisateur ─► « Combien me reste-t-il de congés ? »
 modèle      ─► tool_use : solde_conges({"employe": "E042"})          ← le modèle décide
 application ─► exécute solde_conges("E042") → {"solde": 12.5}        ← votre code agit
 application ─► tool_result : {"solde": 12.5}
 modèle      ─► « Il vous reste 12,5 jours de congés. »
```

Le modèle **n'exécute rien** : il propose. C'est votre code qui décide d'exécuter, et donc qui porte la responsabilité de la sécurité.

## 2. Déclarer des outils

```python
OUTILS = [
    {
        "name": "solde_conges",
        "description": "Renvoie le solde de congés payés d'un employé, en jours. "
                       "À utiliser quand l'utilisateur demande combien de jours il lui reste.",
        "input_schema": {
            "type": "object",
            "properties": {"employe": {"type": "string", "description": "Identifiant de l'employé, par exemple E042"}},
            "required": ["employe"],
        },
    },
    {
        "name": "poser_conges",
        "description": "Crée une demande de congés. Action avec effet : nécessite la confirmation de l'utilisateur.",
        "input_schema": {
            "type": "object",
            "properties": {"employe": {"type": "string"}, "debut": {"type": "string", "format": "date"},
                           "fin": {"type": "string", "format": "date"}},
            "required": ["employe", "debut", "fin"],
        },
    },
]
```

La **description** est un prompt : elle dit au modèle *quand* utiliser l'outil. Des noms clairs, des descriptions précises, des schémas stricts (énumérations, formats) réduisent les mauvais appels. Avec Pydantic, `model_json_schema()` produit l'`input_schema`.

Le paramètre `tool_choice` oriente le modèle : `auto` (il décide), `any` (il doit appeler un outil), `{"type": "tool", "name": ...}` (cet outil précis, chapitre 4), `none` (aucun outil).

## 3. La boucle

```python
import anthropic

client = anthropic.Anthropic()
messages = [{"role": "user", "content": question}]
for tour in range(6):                                                  # toujours un nombre maximal de tours
    reponse = client.messages.create(model="claude-sonnet-5-5", max_tokens=800, tools=OUTILS, messages=messages)
    messages.append({"role": "assistant", "content": reponse.content})
    if reponse.stop_reason != "tool_use":
        break                                                          # réponse finale
    resultats = []
    for bloc in reponse.content:
        if bloc.type == "tool_use":                                    # il peut y en avoir plusieurs : appels parallèles
            try:
                sortie = executer(bloc.name, bloc.input, utilisateur)  # validation, droits, exécution
                resultats.append({"type": "tool_result", "tool_use_id": bloc.id, "content": json.dumps(sortie)})
            except ErreurOutil as e:
                resultats.append({"type": "tool_result", "tool_use_id": bloc.id, "content": str(e), "is_error": True})
    messages.append({"role": "user", "content": resultats})            # les résultats reviennent au modèle
```

Points clés :

- Chaque résultat porte l'identifiant (`tool_use_id`) de l'appel auquel il répond.
- Le modèle peut demander **plusieurs appels** dans une même réponse ; on les exécute (éventuellement en parallèle) et on renvoie tous les résultats ensemble.
- Une erreur se renvoie **au modèle** (`is_error`) avec un message utile : il peut corriger ses arguments ou expliquer le problème à l'utilisateur.
- Un **nombre maximal de tours** empêche une boucle infinie et borne le coût.

## 4. Sécuriser les actions

Un modèle peut se tromper, être manipulé par un texte qu'il lit (injection de prompt), ou répondre à un utilisateur qui n'a pas les droits. Les protections sont dans **votre code**, jamais dans le prompt seul.

| Risque | Protection |
|---|---|
| Arguments invalides ou absurdes | Validation stricte du schéma et des règles métier avant exécution |
| Action hors des droits de l'utilisateur | Les droits sont ceux de **l'utilisateur authentifié**, vérifiés par l'outil ; l'identité ne vient jamais des arguments du modèle |
| Action irréversible ou coûteuse | **Confirmation humaine** : l'outil prépare l'action, l'utilisateur confirme explicitement |
| Injection dans un document ou un résultat d'outil | Les résultats sont des **données** ; les actions sensibles exigent une confirmation que le texte injecté ne peut pas donner |
| Boucles, abus | Nombre maximal de tours et d'appels, quotas, délais d'expiration |
| Traçabilité | **Journal d'audit** : qui, quel outil, quels arguments, quel résultat, quelle confirmation |
| Exposition excessive | **Moindre privilège** : peu d'outils, précis, plutôt en lecture ; jamais d'outil « exécuter du SQL » ou « lancer une commande » ouvert |

## À retenir

- Le modèle propose un appel ; votre code valide, autorise, exécute et renvoie le résultat.
- Les descriptions et les schémas des outils sont des prompts : précis et stricts.
- Boucle : appels, résultats liés par identifiant, erreurs renvoyées au modèle, nombre de tours borné.
- La sécurité est dans le code : droits de l'utilisateur, validation, confirmation humaine des actions, audit, moindre privilège.
