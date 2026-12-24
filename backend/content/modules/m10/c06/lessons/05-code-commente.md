---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un mini-framework `MiniMCP` qui imite `FastMCP` : les décorateurs `tool`, `resource` et `prompt` construisent les déclarations à partir des signatures et des docstrings ; le serveur gère le cycle de vie, valide les arguments avant d'exécuter et distingue erreurs de protocole, erreurs métier et erreurs imprévues. Un client de test en mémoire l'interroge, puis on construit un serveur de notes de frais.

```python-run
import inspect
import json
import posixpath
import re
import typing

VERSION_PROTOCOLE = "2025-06-18"
TYPES_JSON = {str: "string", int: "integer", float: "number", bool: "boolean", list: "array", dict: "object"}


def schema_depuis_signature(f):                                            # 1. le schéma vient de la signature typée
    proprietes, requis = {}, []
    for nom, p in inspect.signature(f).parameters.items():
        annotation = p.annotation
        if typing.get_origin(annotation) is typing.Literal:               # Literal["basse", "haute"] → enum
            regle = {"type": "string", "enum": list(typing.get_args(annotation))}
        elif typing.get_origin(annotation) is list:
            regle = {"type": "array", "items": {"type": TYPES_JSON[typing.get_args(annotation)[0]]}}
        else:
            regle = {"type": TYPES_JSON.get(annotation, "string")}
        if p.default is inspect.Parameter.empty:
            requis.append(nom)
        else:
            regle["default"] = p.default
        proprietes[nom] = regle
    return {"type": "object", "properties": proprietes, "required": requis}


def conforme(valeur, regle):
    t = regle["type"]
    if t == "integer":
        ok = isinstance(valeur, int) and not isinstance(valeur, bool)
    elif t == "number":
        ok = isinstance(valeur, (int, float)) and not isinstance(valeur, bool)
    elif t == "array":
        ok = isinstance(valeur, list) and all(conforme(v, regle["items"]) for v in valeur)
    else:
        ok = isinstance(valeur, {"string": str, "boolean": bool, "object": dict}[t])
    return ok and ("enum" not in regle or valeur in regle["enum"])


class ErreurOutil(Exception):
    """Une erreur métier : renvoyée au modèle comme résultat isError."""


class MiniMCP:                                                             # 2. un mini-framework à la manière de FastMCP
    def __init__(self, nom, version="1.0.0"):
        self.nom, self.version = nom, version
        self.outils, self.ressources, self.modeles, self.prompts = {}, {}, {}, {}
        self.pret, self.journal = False, []

    def tool(self, destructif=False):
        def enregistrer(f):
            description = inspect.getdoc(f) or ""
            definition = {"name": f.__name__, "description": description.split("\n\n")[0], "inputSchema": schema_depuis_signature(f)}
            if destructif:
                definition["annotations"] = {"destructiveHint": True}
            self.outils[f.__name__] = (definition, f)
            return f
        return enregistrer

    def resource(self, uri):
        def enregistrer(f):
            if "{" in uri:
                motif = re.sub(r"\\\{(\w+)\\\}", r"(?P<\1>[^/]+)", re.escape(uri))
                self.modeles[uri] = (re.compile(motif), f)
            else:
                self.ressources[uri] = f
            return f
        return enregistrer

    def prompt(self):
        def enregistrer(f):
            self.prompts[f.__name__] = f
            return f
        return enregistrer

    def _log(self, niveau, message):                                       # sur stdio, les journaux vont sur stderr, jamais stdout
        self.journal.append(f"[{niveau}] {message}")

    def traiter(self, texte):
        try:
            message = json.loads(texte)
        except json.JSONDecodeError:
            return json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "JSON illisible"}})
        if "id" not in message:
            self.pret = self.pret or message.get("method") == "notifications/initialized"
            return None
        try:
            resultat = self._executer(message.get("method"), message.get("params") or {})
            reponse = {"jsonrpc": "2.0", "id": message["id"], "result": resultat}
        except LookupError as e:
            reponse = {"jsonrpc": "2.0", "id": message["id"], "error": {"code": -32602, "message": str(e).strip("'\"")}}
        except NotImplementedError as e:
            reponse = {"jsonrpc": "2.0", "id": message["id"], "error": {"code": -32601, "message": str(e)}}
        except PermissionError as e:
            reponse = {"jsonrpc": "2.0", "id": message["id"], "error": {"code": -32600, "message": str(e)}}
        return json.dumps(reponse, ensure_ascii=False)

    def _executer(self, methode, params):
        if methode == "initialize":
            capacites = {}
            if self.outils:
                capacites["tools"] = {}
            if self.ressources or self.modeles:
                capacites["resources"] = {}
            if self.prompts:
                capacites["prompts"] = {}
            return {"protocolVersion": VERSION_PROTOCOLE, "capabilities": capacites, "serverInfo": {"name": self.nom, "version": self.version}}
        if not self.pret:
            raise PermissionError("session non initialisée")
        if methode == "tools/list":
            return {"tools": [d for d, _ in self.outils.values()]}
        if methode == "tools/call":
            return self._appeler(params.get("name"), params.get("arguments") or {})
        if methode == "resources/list":
            return {"resources": [{"uri": u, "name": u} for u in self.ressources]}
        if methode == "resources/templates/list":
            return {"resourceTemplates": [{"uriTemplate": u, "name": u} for u in self.modeles]}
        if methode == "resources/read":
            return {"contents": [{"uri": params["uri"], "text": self._lire(params["uri"])}]}
        if methode == "prompts/list":
            return {"prompts": [{"name": n, "arguments": [{"name": a, "required": True} for a in inspect.signature(f).parameters]}
                                for n, f in self.prompts.items()]}
        if methode == "prompts/get":
            f = self.prompts[params["name"]]
            return {"messages": [{"role": "user", "content": {"type": "text", "text": f(**params.get("arguments", {}))}}]}
        raise NotImplementedError(f"méthode inconnue : {methode}")

    def _appeler(self, nom, arguments):
        if nom not in self.outils:
            raise LookupError(f"outil inconnu : {nom}")
        definition, f = self.outils[nom]
        schema = definition["inputSchema"]
        manquants = [c for c in schema["required"] if c not in arguments]
        inconnus = [c for c in arguments if c not in schema["properties"]]
        invalides = [c for c, v in arguments.items() if c in schema["properties"] and not conforme(v, schema["properties"][c])]
        if manquants or inconnus or invalides:                             # 3. validation avant exécution
            raise LookupError(f"arguments invalides : manquants {manquants}, inconnus {inconnus}, invalides {invalides}")
        try:
            sortie = f(**arguments)
            texte = sortie if isinstance(sortie, str) else json.dumps(sortie, ensure_ascii=False)
            self._log("info", f"{nom} ok")
            return {"content": [{"type": "text", "text": texte}], "isError": False}
        except ErreurOutil as e:                                           # erreur prévue : message utile pour le modèle
            self._log("avertissement", f"{nom} : {e}")
            return {"content": [{"type": "text", "text": str(e)}], "isError": True}
        except Exception as e:                                             # erreur imprévue : pas de détails internes
            self._log("erreur", f"{nom} : {type(e).__name__} {e}")
            return {"content": [{"type": "text", "text": "erreur interne de l'outil"}], "isError": True}

    def _lire(self, uri):
        if uri in self.ressources:
            return self.ressources[uri]()
        for motif, f in self.modeles.values():
            m = motif.fullmatch(uri)
            if m:
                return f(**m.groupdict())
        raise LookupError(f"ressource introuvable : {uri}")


class ClientTest:                                                          # 4. un client de test en mémoire
    def __init__(self, serveur):
        self.serveur, self.n = serveur, 0

    def requete(self, methode, params=None):
        self.n += 1
        return json.loads(self.serveur.traiter(json.dumps({"jsonrpc": "2.0", "id": self.n, "method": methode, "params": params or {}})))

    def ouvrir(self):
        info = self.requete("initialize", {"protocolVersion": VERSION_PROTOCOLE, "capabilities": {}, "clientInfo": {"name": "test"}})
        self.serveur.traiter(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}))
        return info["result"]

    def appeler(self, outil, **arguments):
        return self.requete("tools/call", {"name": outil, "arguments": arguments})


# ---------------------------------------------------------------------------- 5. un serveur de notes de frais
mcp = MiniMCP("notes-de-frais")
NOTES = {"N1": {"employe": "Ana", "montant": 42.5, "categorie": "repas", "statut": "en attente"},
         "N2": {"employe": "Bilal", "montant": 380.0, "categorie": "transport", "statut": "validée"}}
PLAFONDS = {"repas": 25.0, "transport": 500.0, "hotel": 150.0}


@mcp.tool()
def lister_notes(statut: typing.Literal["en attente", "validée", "refusée"] = "en attente") -> list:
    """Liste les notes de frais ayant un statut donné.

    Détail réservé aux développeurs : ce paragraphe n'est pas envoyé au modèle."""
    return [{"id": k, **v} for k, v in NOTES.items() if v["statut"] == statut]


@mcp.tool()
def creer_note(employe: str, montant: float, categorie: typing.Literal["repas", "transport", "hotel"], justificatifs: list[str]) -> dict:
    """Crée une note de frais et signale un dépassement du plafond de la catégorie."""
    if montant <= 0:
        raise ErreurOutil("le montant doit être positif")
    if not justificatifs:
        raise ErreurOutil("au moins un justificatif est obligatoire")
    numero = f"N{len(NOTES) + 1}"
    NOTES[numero] = {"employe": employe, "montant": montant, "categorie": categorie, "statut": "en attente"}
    return {"id": numero, "depassement": max(0.0, montant - PLAFONDS[categorie])}


@mcp.tool(destructif=True)
def supprimer_note(numero: str) -> dict:
    """Supprime définitivement une note de frais en attente."""
    if NOTES.get(numero, {}).get("statut") != "en attente":
        raise ErreurOutil(f"seules les notes en attente peuvent être supprimées ({numero})")
    del NOTES[numero]
    return {"supprimee": numero}


@mcp.resource("frais://plafonds")
def plafonds() -> str:
    return json.dumps(PLAFONDS, ensure_ascii=False)


@mcp.resource("frais://notes/{numero}")
def note(numero: str) -> str:
    return json.dumps(NOTES[numero], ensure_ascii=False)


@mcp.prompt()
def verifier_note(numero: str) -> str:
    return f"Vérifie la note de frais {numero} : plafond, justificatifs, cohérence de la catégorie."


client = ClientTest(mcp)
info = client.ouvrir()
print("serveur :", info["serverInfo"], "capacités :", sorted(info["capabilities"]))
for d in client.requete("tools/list")["result"]["tools"]:
    print(f"\n{d['name']} — {d['description']}\n  {json.dumps(d['inputSchema'], ensure_ascii=False)}")
    if "annotations" in d:
        print("  annotations :", d["annotations"])

print()
for outil, arguments in [("creer_note", {"employe": "Chloé", "montant": 31.0, "categorie": "repas", "justificatifs": ["ticket.pdf"]}),
                         ("creer_note", {"employe": "Chloé", "montant": 31.0, "categorie": "repas", "justificatifs": []}),
                         ("creer_note", {"employe": "Chloé", "montant": "31", "categorie": "taxi", "justificatifs": ["a"]}),
                         ("supprimer_note", {"numero": "N2"})]:
    r = client.appeler(outil, **arguments)
    print(f"{outil:<15}", r.get("result") or r.get("error"))
print("ressource :", client.requete("resources/read", {"uri": "frais://notes/N3"})["result"]["contents"][0]["text"])
print("journal du serveur :", mcp.journal)
```

## Lecture guidée

1. **`schema_depuis_signature`** lit les annotations de type : `Literal` devient une énumération, `list[str]` un tableau typé, une valeur par défaut rend le paramètre facultatif.
2. **La description** est le premier paragraphe de la docstring : la suite (« détail réservé aux développeurs ») n'est pas envoyée au modèle.
3. **La validation** a lieu avant l'exécution : un montant en texte et une catégorie « taxi » sont rejetés par une erreur `-32602`, sans que la fonction métier soit appelée.
4. **Trois sortes d'erreurs** : `ErreurOutil` (règle métier) produit un message actionnable ; une exception imprévue produit « erreur interne de l'outil » et son détail va dans le journal ; un problème de protocole produit une erreur JSON-RPC.
5. **Le journal** reste côté serveur. Avec le transport stdio, il serait écrit sur stderr : stdout ne transporte que le protocole.
6. **L'annotation** `destructiveHint` de `supprimer_note` permet à l'hôte de demander une confirmation.

Le même test de protocole avec le SDK officiel, sans lancer de processus :

```python
import pytest
from mcp.shared.memory import create_connected_server_and_client_session
from serveur_frais import mcp


@pytest.mark.anyio
async def test_creer_note_refuse_sans_justificatif():
    async with create_connected_server_and_client_session(mcp._mcp_server) as client:
        resultat = await client.call_tool("creer_note", {"employe": "Chloé", "montant": 31.0, "categorie": "repas", "justificatifs": []})
        assert resultat.isError
        assert "justificatif" in resultat.content[0].text
```
