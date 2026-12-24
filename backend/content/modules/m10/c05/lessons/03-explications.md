---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : les trois sortes de messages JSON-RPC

```python-run
import json

requete = {"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "chercher", "arguments": {"mot_cle": "congés"}}}
reponse = {"jsonrpc": "2.0", "id": 7, "result": {"content": [{"type": "text", "text": "[\"docs://politiques/conges\"]"}], "isError": False}}
erreur = {"jsonrpc": "2.0", "id": 8, "error": {"code": -32601, "message": "méthode inconnue : tools/delete"}}
notification = {"jsonrpc": "2.0", "method": "notifications/tools/list_changed"}

for nom, message in [("requête", requete), ("réponse", reponse), ("erreur", erreur), ("notification", notification)]:
    sorte = "réponse" if "result" in message else "erreur" if "error" in message else "requête" if "id" in message else "notification"
    print(f"{nom:<12} reconnue comme {sorte:<12} {len(json.dumps(message))} caractères")
```

Une **requête** a un `id` et une méthode ; la **réponse** reprend le même `id`, avec `result` ou `error` (codes standard : `-32601` méthode inconnue, `-32602` paramètres invalides…). Une **notification** n'a pas d'`id` : personne n'y répond. L'`id` permet d'avoir plusieurs requêtes en cours sur la même connexion.

## Exemple 2 : convertir un outil MCP pour l'API du modèle

```python-run
outils_mcp = [
    {"name": "chercher", "description": "Cherche les politiques internes.", "inputSchema": {"type": "object", "properties": {"mot_cle": {"type": "string"}}, "required": ["mot_cle"]}},
    {"name": "creer_ticket", "description": "Crée un ticket.", "inputSchema": {"type": "object", "properties": {"titre": {"type": "string"}}, "required": ["titre"]}},
]


def convertir(serveur, outils):
    return [{"name": f"{serveur}__{o['name']}", "description": o["description"], "input_schema": o["inputSchema"]} for o in outils]


for declaration in convertir("docs", outils_mcp[:1]) + convertir("tickets", outils_mcp[1:]):
    print(declaration["name"], "→", list(declaration["input_schema"]["properties"]))
```

La conversion est presque une copie : `inputSchema` devient `input_schema`. Le **préfixe** du serveur évite les collisions et permet à l'hôte de savoir à quel client transmettre l'appel quand le modèle demande `tickets__creer_ticket`.

## Exemple 3 : des ressources identifiées par des URI

```python-run
import re

ressources = {"docs://politiques/conges": "Trois semaines à l'avance.", "docs://politiques/teletravail": "Deux jours par semaine.",
              "docs://faq/vpn": "Redémarrez le client VPN."}
gabarit = "docs://politiques/{sujet}"                                   # un modèle d'URI (resource template)
motif = re.compile("^" + re.escape(gabarit).replace(r"\{sujet\}", r"(?P<sujet>[\w-]+)") + "$")

for uri in ressources:
    m = motif.match(uri)
    print(f"{uri:<32} {'sujet = ' + m.group('sujet') if m else 'hors du gabarit'}")
```

Une ressource est identifiée par une **URI** (`file://`, `docs://`, `postgres://`…). Un serveur peut publier des **modèles d'URI** pour des familles de ressources. C'est l'application, et non le modèle, qui décide quelles ressources joindre au contexte : par exemple celles que l'utilisateur a sélectionnées.
