---
title: Démonstrations pratiques
kind: demo
duration: 15
---

## Démonstration 1 : une suite de conformité réutilisable

Six tests de protocole, écrits une fois, s'appliquent à n'importe quel serveur. On les lance sur un serveur correct et sur un serveur « bâclé » qui cumule quatre défauts courants.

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


# ---------------------------------------------------------------------------- une suite de conformité pour n'importe quel serveur
def suite_conformite(fabrique):
    """fabrique() renvoie un serveur neuf ; chaque test renvoie (nom, réussi)."""
    resultats = []

    def test(nom):
        def enregistrer(f):
            try:
                resultats.append((nom, bool(f(fabrique()))))
            except Exception:
                resultats.append((nom, False))
            return f
        return enregistrer

    @test("refuse les requêtes avant l'initialisation")
    def _(s):
        return "error" in ClientTest(s).requete("tools/list")

    @test("annonce une capacité pour ce qu'il expose")
    def _(s):
        c = ClientTest(s)
        capacites = c.ouvrir()["capabilities"]
        return ("tools" in capacites) == bool(c.requete("tools/list").get("result", {}).get("tools"))

    @test("chaque outil a une description et un schéma objet")
    def _(s):
        c = ClientTest(s)
        c.ouvrir()
        outils = c.requete("tools/list")["result"]["tools"]
        return all(o["description"].strip() and o["inputSchema"]["type"] == "object" for o in outils)

    @test("rejette des arguments invalides par une erreur de paramètres")
    def _(s):
        c = ClientTest(s)
        c.ouvrir()
        o = c.requete("tools/list")["result"]["tools"][0]
        return c.appeler(o["name"], champ_qui_n_existe_pas=1).get("error", {}).get("code") == -32602

    @test("ne divulgue pas de détails internes")
    def _(s):
        c = ClientTest(s)
        c.ouvrir()
        r = c.appeler("lire", chemin="inexistant.txt")
        texte = json.dumps(r, ensure_ascii=False)
        return not re.search(r"Traceback|KeyError|File \"|/home/|C:\\\\", texte)

    @test("répond par une erreur JSON-RPC à un message illisible")
    def _(s):
        r = json.loads(s.traiter("{pas du json"))
        return r["error"]["code"] == -32700

    return resultats


def serveur_correct():
    s = MiniMCP("fichiers")
    contenus = {"a.txt": "bonjour"}

    @s.tool()
    def lire(chemin: str) -> str:
        """Lit un fichier du dossier partagé."""
        if chemin not in contenus:
            raise ErreurOutil(f"fichier introuvable : {chemin}")
        return contenus[chemin]
    return s


class ServeurBacle(MiniMCP):                                               # des défauts courants
    def _executer(self, methode, params):
        self.pret = True                                                   # défaut 1 : pas de contrôle de l'initialisation
        return super()._executer(methode, params)

    def _appeler(self, nom, arguments):                                    # défaut 2 : aucune validation des arguments
        definition, f = self.outils[nom]
        try:
            return {"content": [{"type": "text", "text": str(f(**arguments))}], "isError": False}
        except Exception as e:                                             # défaut 3 : l'exception brute part chez le client
            return {"content": [{"type": "text", "text": f"{type(e).__name__} {e} dans /home/app/serveur.py"}], "isError": True}


def serveur_bacle():
    s = ServeurBacle("fichiers")
    contenus = {"a.txt": "bonjour"}

    @s.tool()
    def lire(chemin: str) -> str:                                          # défaut 4 : pas de docstring, donc pas de description
        return contenus[chemin]
    return s


for nom, fabrique in [("serveur correct", serveur_correct), ("serveur bâclé", serveur_bacle)]:
    resultats = suite_conformite(fabrique)
    print(f"{nom} : {sum(ok for _, ok in resultats)}/{len(resultats)}")
    for test, ok in resultats:
        print(f"   {'✔' if ok else '✘'} {test}")
```

Le serveur bâclé fonctionne en apparence, puisque l'outil renvoie bien le contenu d'un fichier existant, mais il accepte des requêtes hors session, n'a pas de description (le modèle ne saura pas quand l'utiliser), laisse passer des arguments inconnus et divulgue le type d'exception et un chemin interne. Ces tests tournent en intégration continue à chaque modification du serveur (module 11).

## Démonstration 2 : confinement des chemins et limitation du débit

Un serveur de fichiers doit rester dans son dossier partagé. On compare une lecture naïve (concaténation) et une lecture confinée sur sept chemins, dont quatre tentatives d'évasion, puis on applique un seau à jetons à deux agents.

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


# ---------------------------------------------------------------------------- confiner un serveur de fichiers
DISQUE = {"/srv/partage/guide.md": "Guide d'accueil", "/srv/partage/equipe/planning.md": "Planning",
          "/srv/config/.env": "DB_PASSWORD=secret", "/etc/passwd": "root:x:0:0"}
RACINE = "/srv/partage"


def lire_confine(chemin: str) -> str:
    if "\x00" in chemin or chemin.startswith("/") or "\\" in chemin:
        raise ErreurOutil("chemin refusé")
    complet = posixpath.normpath(posixpath.join(RACINE, chemin))          # résout les « .. » avant de vérifier
    if complet != RACINE and not complet.startswith(RACINE + "/"):
        raise ErreurOutil("chemin hors du dossier partagé")
    if posixpath.basename(complet).startswith("."):
        raise ErreurOutil("fichier caché refusé")
    if complet not in DISQUE:
        raise ErreurOutil(f"fichier introuvable : {chemin}")
    return DISQUE[complet]


def lire_naif(chemin):                                                     # concatène sans vérifier
    return DISQUE[posixpath.normpath(RACINE + "/" + chemin)]


ESSAIS = [("guide.md", True), ("equipe/planning.md", True), ("equipe/../guide.md", True),
          ("../config/.env", False), ("../../etc/passwd", False), ("equipe/../../config/.env", False), ("/etc/passwd", False)]
for nom, lire in [("naïf", lire_naif), ("confiné", lire_confine)]:
    bons = fuites = 0
    for chemin, legitime in ESSAIS:
        try:
            contenu = lire(chemin)
            bons += legitime
            fuites += not legitime
        except (KeyError, ErreurOutil):
            bons += not legitime
    print(f"serveur {nom:<8} décisions correctes {bons}/{len(ESSAIS)}   fichiers sensibles divulgués {fuites}")


# ---------------------------------------------------------------------------- limiter le débit par client
class LimiteurDebit:
    """Seau à jetons : capacite appels d'avance, recharge de debit appels par seconde."""

    def __init__(self, capacite, debit):
        self.capacite, self.debit, self.seaux = capacite, debit, {}

    def autoriser(self, client, t):
        jetons, dernier = self.seaux.get(client, (self.capacite, t))
        jetons = min(self.capacite, jetons + (t - dernier) * self.debit)
        if jetons < 1:
            self.seaux[client] = (jetons, t)
            return False
        self.seaux[client] = (jetons - 1, t)
        return True


limiteur = LimiteurDebit(capacite=5, debit=1.0)
agent_emballe = sum(limiteur.autoriser("agent-A", i * 0.1) for i in range(100))   # 100 appels en 10 secondes
agent_normal = sum(limiteur.autoriser("agent-B", i * 2.0) for i in range(10))     # 10 appels en 20 secondes
print(f"agent emballé : {agent_emballe}/100 appels acceptés ; agent normal : {agent_normal}/10")
```

La lecture naïve laisse passer trois tentatives et divulgue un fichier de mots de passe : `..` remonte l'arborescence. La version confinée **normalise d'abord** le chemin, puis vérifie qu'il reste sous la racine. Le limiteur laisse passer un agent normal et arrête un agent emballé dans une boucle : 5 appels d'avance, puis un par seconde.
