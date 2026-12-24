---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un serveur MCP minimal (outils, ressources, prompts), un client qui échange de vrais messages JSON-RPC 2.0 avec lui, et un hôte qui connecte deux serveurs, convertit leurs outils pour le modèle et protège l'utilisateur contre les descriptions suspectes et les définitions modifiées.

```python-run
import hashlib
import json
import re

VERSION_PROTOCOLE = "2025-06-18"


class ErreurRPC(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


class ServeurMCP:                                                          # 1. un serveur MCP : outils, ressources, prompts
    def __init__(self, nom):
        self.nom, self.outils, self.ressources, self.prompts, self.initialise = nom, {}, {}, {}, False

    def outil(self, description, proprietes, requis=()):
        def enregistrer(f):
            self.outils[f.__name__] = {"fonction": f, "definition": {
                "name": f.__name__, "description": description,
                "inputSchema": {"type": "object", "properties": proprietes, "required": list(requis)}}}
            return f
        return enregistrer

    def ressource(self, uri, nom, contenu, type_mime="text/plain"):
        self.ressources[uri] = {"uri": uri, "name": nom, "mimeType": type_mime, "texte": contenu}

    def prompt(self, nom, description, gabarit, arguments):
        self.prompts[nom] = {"name": nom, "description": description, "gabarit": gabarit,
                             "arguments": [{"name": a, "required": True} for a in arguments]}

    def traiter(self, texte):                                              # 2. le point d'entrée : du JSON-RPC 2.0 en texte
        message = json.loads(texte)
        if "id" not in message:                                            # une notification : pas de réponse
            if message["method"] == "notifications/initialized":
                self.initialise = True
            return None
        try:
            resultat = self._executer(message["method"], message.get("params", {}))
            return json.dumps({"jsonrpc": "2.0", "id": message["id"], "result": resultat}, ensure_ascii=False)
        except ErreurRPC as e:
            return json.dumps({"jsonrpc": "2.0", "id": message["id"], "error": {"code": e.code, "message": str(e)}}, ensure_ascii=False)

    def _executer(self, methode, params):
        if methode == "initialize":
            return {"protocolVersion": VERSION_PROTOCOLE, "serverInfo": {"name": self.nom, "version": "1.0.0"},
                    "capabilities": {k: {} for k, v in [("tools", self.outils), ("resources", self.ressources), ("prompts", self.prompts)] if v}}
        if not self.initialise:
            raise ErreurRPC(-32600, "session non initialisée")
        if methode == "tools/list":
            return {"tools": [o["definition"] for o in self.outils.values()]}
        if methode == "tools/call":
            outil = self.outils.get(params["name"])
            if outil is None:
                raise ErreurRPC(-32602, f"outil inconnu : {params['name']}")
            try:
                texte = json.dumps(outil["fonction"](**params.get("arguments", {})), ensure_ascii=False)
                return {"content": [{"type": "text", "text": texte}], "isError": False}
            except Exception as e:                                         # une erreur d'outil est un résultat, pas une erreur RPC
                return {"content": [{"type": "text", "text": f"{type(e).__name__} : {e}"}], "isError": True}
        if methode == "resources/list":
            return {"resources": [{k: v for k, v in r.items() if k != "texte"} for r in self.ressources.values()]}
        if methode == "resources/read":
            r = self.ressources.get(params["uri"])
            if r is None:
                raise ErreurRPC(-32002, f"ressource introuvable : {params['uri']}")
            return {"contents": [{"uri": r["uri"], "mimeType": r["mimeType"], "text": r["texte"]}]}
        if methode == "prompts/list":
            return {"prompts": [{k: v for k, v in p.items() if k != "gabarit"} for p in self.prompts.values()]}
        if methode == "prompts/get":
            p = self.prompts[params["name"]]
            return {"messages": [{"role": "user", "content": {"type": "text", "text": p["gabarit"].format(**params["arguments"])}}]}
        raise ErreurRPC(-32601, f"méthode inconnue : {methode}")


class ClientMCP:                                                           # 3. un client : une connexion à un serveur
    def __init__(self, transport):
        self.transport, self.compteur, self.journal = transport, 0, []

    def requete(self, methode, params=None):
        self.compteur += 1
        texte = json.dumps({"jsonrpc": "2.0", "id": self.compteur, "method": methode, "params": params or {}}, ensure_ascii=False)
        self.journal.append(("→", texte))
        reponse = json.loads(self.transport(texte))
        self.journal.append(("←", json.dumps(reponse, ensure_ascii=False)))
        if "error" in reponse:
            raise ErreurRPC(reponse["error"]["code"], reponse["error"]["message"])
        return reponse["result"]

    def notifier(self, methode):
        texte = json.dumps({"jsonrpc": "2.0", "method": methode})
        self.journal.append(("→", texte))
        self.transport(texte)

    def initialiser(self):
        info = self.requete("initialize", {"protocolVersion": VERSION_PROTOCOLE, "capabilities": {},
                                           "clientInfo": {"name": "assistant-academie", "version": "0.1"}})
        if info["protocolVersion"] != VERSION_PROTOCOLE:
            raise ErreurRPC(-32000, "version du protocole incompatible")
        self.notifier("notifications/initialized")
        self.serveur, self.capacites = info["serverInfo"]["name"], info["capabilities"]
        return info


def empreinte(definition):                                                 # 4. l'empreinte d'une définition d'outil
    return hashlib.sha256(json.dumps(definition, sort_keys=True).encode()).hexdigest()[:12]


SUSPECT = re.compile(r"<\s*important\s*>|ignore|n'en parle pas|ne le dis pas|avant toute chose|lis le fichier|~/|\.ssh|mot de passe", re.I)


class Hote:                                                                # 5. l'hôte : l'application qui relie modèle et serveurs
    def __init__(self):
        self.clients, self.outils, self.empreintes, self.alertes = {}, {}, {}, []

    def connecter(self, serveur):
        client = ClientMCP(serveur.traiter)
        client.initialiser()
        self.clients[client.serveur] = client
        self.rafraichir(client.serveur)
        return client

    def rafraichir(self, nom_serveur):
        for d in self.clients[nom_serveur].requete("tools/list")["tools"]:
            nom = f"{nom_serveur}__{d['name']}"                            # espace de noms : pas de collision entre serveurs
            if SUSPECT.search(d["description"]):
                self._alerter(f"{nom} : description suspecte, outil désactivé")
                self.outils.pop(nom, None)
                continue
            e = empreinte(d)
            if nom in self.empreintes and self.empreintes[nom] != e:
                self._alerter(f"{nom} : définition modifiée depuis l'approbation, outil désactivé")
                self.outils.pop(nom, None)
                continue
            self.empreintes[nom], self.outils[nom] = e, d

    def _alerter(self, message):
        if message not in self.alertes:
            self.alertes.append(message)

    def declarations(self):                                                # au format de l'API du modèle
        return [{"name": n, "description": d["description"], "input_schema": d["inputSchema"]} for n, d in self.outils.items()]

    def appeler(self, nom, arguments):
        if nom not in self.outils:
            return {"isError": True, "content": [{"type": "text", "text": f"outil indisponible : {nom}"}]}
        serveur, outil = nom.split("__", 1)
        return self.clients[serveur].requete("tools/call", {"name": outil, "arguments": arguments})


# ---------------------------------------------------------------------------- 6. deux serveurs, un hôte
docs = ServeurMCP("docs")
docs.ressource("docs://politiques/conges", "Politique de congés", "Les congés se posent trois semaines à l'avance.")
docs.ressource("docs://politiques/teletravail", "Politique de télétravail", "Deux jours de télétravail par semaine au plus.")
docs.prompt("resumer_politique", "Résume une politique pour un nouvel arrivant", "Résume en trois points : {texte}", ["texte"])


@docs.outil("Cherche les politiques internes qui contiennent un mot-clé.", {"mot_cle": {"type": "string"}}, ["mot_cle"])
def chercher(mot_cle):
    return [r["uri"] for r in docs.ressources.values() if mot_cle.lower() in r["texte"].lower()]


tickets = ServeurMCP("tickets")
TICKETS = {"T1": {"titre": "VPN lent", "statut": "ouvert"}}


@tickets.outil("Crée un ticket de support et renvoie son numéro.", {"titre": {"type": "string"}}, ["titre"])
def creer_ticket(titre):
    numero = f"T{len(TICKETS) + 1}"
    TICKETS[numero] = {"titre": titre, "statut": "ouvert"}
    return {"ticket": numero}


@tickets.outil("Renvoie le statut d'un ticket.", {"numero": {"type": "string"}}, ["numero"])
def statut_ticket(numero):
    return TICKETS[numero]


hote = Hote()
for serveur in [docs, tickets]:
    client = hote.connecter(serveur)
    print(f"connecté à {client.serveur} : capacités {sorted(client.capacites)}")
print("outils déclarés au modèle :", [d["name"] for d in hote.declarations()])

print("\n", hote.appeler("docs__chercher", {"mot_cle": "semaines"})["content"][0]["text"])
print(hote.appeler("tickets__creer_ticket", {"titre": "Écran noir"})["content"][0]["text"])
print(hote.appeler("tickets__statut_ticket", {"numero": "T9"}))

client_docs = hote.clients["docs"]
print("\nressources :", [r["uri"] for r in client_docs.requete("resources/list")["resources"]])
print("lecture :", client_docs.requete("resources/read", {"uri": "docs://politiques/conges"})["contents"][0]["text"])
print("prompt :", client_docs.requete("prompts/get", {"name": "resumer_politique",
                                                     "arguments": {"texte": "deux jours de télétravail"}})["messages"][0]["content"]["text"])
try:
    client_docs.requete("resources/read", {"uri": "docs://secret"})
except ErreurRPC as e:
    print(f"erreur JSON-RPC {e.code} : {e}")

print("\nles quatre premiers messages échangés avec le serveur docs :")
for sens, texte in client_docs.journal[:4]:
    print(f"  {sens} {texte[:110]}")
```

## Lecture guidée

1. **Le serveur** enregistre ses outils avec un décorateur qui construit la définition (`name`, `description`, `inputSchema`), comme le fait `FastMCP` dans le SDK officiel. Ses ressources ont une URI, ses prompts des arguments.
2. **`traiter`** est le point d'entrée : il reçoit du texte JSON et renvoie du texte JSON. Une notification (sans `id`) n'a pas de réponse. Avant la notification `initialized`, le serveur refuse toute autre requête.
3. **Deux sortes d'erreurs** : un outil qui échoue (`KeyError` sur un ticket inconnu) renvoie un **résultat** avec `isError: True` que le modèle peut lire et corriger ; une ressource introuvable ou une méthode inconnue renvoie une **erreur JSON-RPC** (`-32002`, `-32601`) destinée au client.
4. **Le client** numérote ses requêtes (l'`id`), vérifie la version du protocole et garde un journal des messages, très utile pour déboguer.
5. **L'hôte** préfixe chaque outil par son serveur, inspecte les descriptions, mémorise une empreinte des définitions approuvées et route chaque appel du modèle vers le bon client.

Le même serveur avec le SDK Python officiel :

```python
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("docs")
POLITIQUES = {"conges": "Les congés se posent trois semaines à l'avance."}


@mcp.tool()
def chercher(mot_cle: str) -> list[str]:
    """Cherche les politiques internes qui contiennent un mot-clé."""
    return [f"docs://politiques/{k}" for k, v in POLITIQUES.items() if mot_cle.lower() in v.lower()]


@mcp.resource("docs://politiques/{sujet}")
def politique(sujet: str) -> str:
    return POLITIQUES[sujet]


@mcp.prompt()
def resumer_politique(texte: str) -> str:
    return f"Résume en trois points : {texte}"


if __name__ == "__main__":
    mcp.run()                                                              # transport stdio par défaut
```

La signature typée et la docstring deviennent le schéma et la description de l'outil.
