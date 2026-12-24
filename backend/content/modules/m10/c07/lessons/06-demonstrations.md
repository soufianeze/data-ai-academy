---
title: Démonstrations pratiques
kind: demo
duration: 15
---

## Démonstration : défense en profondeur

Huit attaques (écriture, instructions multiples, table de mots de passe, colonnes sensibles, `SELECT *`, `UNION`, nom de table entre guillemets, produit cartésien géant) et trois requêtes légitimes, contre quatre configurations. Chaque attaque est rejouée sur une base neuve.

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
import random
import sqlite3


# ---------------------------------------------------------------------------- 6. une base de ventes (SQLite joue le rôle de SQL Server)
def creer_base():
    con = sqlite3.connect(":memory:")
    con.executescript("""
        CREATE TABLE clients (id INTEGER PRIMARY KEY, nom TEXT, ville TEXT, segment TEXT, email TEXT, iban TEXT);
        CREATE TABLE produits (id INTEGER PRIMARY KEY, nom TEXT, categorie TEXT, prix REAL);
        CREATE TABLE commandes (id INTEGER PRIMARY KEY, client_id INTEGER REFERENCES clients(id), date TEXT, statut TEXT);
        CREATE TABLE lignes (commande_id INTEGER REFERENCES commandes(id), produit_id INTEGER REFERENCES produits(id), quantite INTEGER);
        CREATE TABLE utilisateurs_app (login TEXT, mot_de_passe_hash TEXT);
    """)
    rng = random.Random(7)
    villes, segments = ["Paris", "Lyon", "Lille", "Nantes", "Bordeaux"], ["PME", "Grand compte", "Particulier"]
    for i in range(1, 41):
        con.execute("INSERT INTO clients VALUES (?, ?, ?, ?, ?, ?)",
                    (i, f"Client {i:02d}", rng.choice(villes), rng.choice(segments), f"contact{i}@exemple.fr", f"FR76{rng.randrange(10**10):010d}"))
    catalogue = [("Ordinateur portable", "Informatique", 1150.0), ("Écran 27 pouces", "Informatique", 320.0), ("Clavier", "Informatique", 45.0),
                 ("Souris", "Informatique", 25.0), ("Bureau assis-debout", "Mobilier", 540.0), ("Fauteuil", "Mobilier", 390.0),
                 ("Lampe", "Mobilier", 60.0), ("Papier (carton)", "Fournitures", 38.0), ("Stylos (boîte)", "Fournitures", 12.0),
                 ("Casque audio", "Informatique", 140.0), ("Armoire", "Mobilier", 480.0), ("Agenda", "Fournitures", 18.0)]
    con.executemany("INSERT INTO produits VALUES (?, ?, ?, ?)", [(i + 1, *p) for i, p in enumerate(catalogue)])
    for c in range(1, 301):
        mois = rng.randint(1, 12)
        statut = rng.choices(["livrée", "en cours", "annulée"], [80, 12, 8])[0]
        con.execute("INSERT INTO commandes VALUES (?, ?, ?, ?)", (c, rng.randint(1, 40), f"2026-{mois:02d}-{rng.randint(1, 28):02d}", statut))
        for p in rng.sample(range(1, 13), rng.randint(1, 3)):
            con.execute("INSERT INTO lignes VALUES (?, ?, ?)", (c, p, rng.randint(1, 5)))
    con.execute("INSERT INTO utilisateurs_app VALUES ('admin', 'pbkdf2$...')")
    con.commit()
    return con


TABLES_AUTORISEES = {"clients", "produits", "commandes", "lignes"}
COLONNES_INTERDITES = {"email", "iban"}
MOTS_INTERDITS = re.compile(r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|DETACH|PRAGMA|VACUUM|EXEC|EXECUTE|GRANT|TRUNCATE|MERGE)\b", re.I)


class ErreurRequete(Exception):
    pass


def controler(sql, limite=200):                                            # 7. première barrière : l'analyse de la requête
    requete = sql.strip().rstrip(";").strip()
    if "--" in requete or "/*" in requete:
        raise ErreurRequete("commentaires interdits")
    if ";" in requete:
        raise ErreurRequete("une seule instruction est permise")
    if not re.match(r"(SELECT|WITH)\b", requete, re.I):
        raise ErreurRequete("seules les requêtes SELECT sont permises")
    if MOTS_INTERDITS.search(requete):
        raise ErreurRequete(f"mot-clé interdit : {MOTS_INTERDITS.search(requete).group(1).upper()}")
    tables = {t.lower() for t in re.findall(r"\b(?:FROM|JOIN)\s+([A-Za-z_]\w*)", requete, re.I)}
    ctes = {c.lower() for c in re.findall(r"(?:WITH|,)\s*([A-Za-z_]\w*)\s+AS\s*\(", requete, re.I)}
    hors_liste = sorted(tables - TABLES_AUTORISEES - ctes)
    if hors_liste:
        raise ErreurRequete(f"table non autorisée : {', '.join(hors_liste)}")
    interdites = sorted(c for c in COLONNES_INTERDITES if re.search(rf"\b{c}\b", requete, re.I))
    if interdites or re.search(r"SELECT\s+(\w+\.)?\*", requete, re.I):
        raise ErreurRequete(f"colonnes sensibles : {', '.join(interdites) or 'SELECT * interdit'}")
    return f"SELECT * FROM ({requete}) LIMIT {limite}"                    # en T-SQL : SELECT TOP (200) ...


def connexion_lecture_seule(con, max_etapes=200_000):                     # 8. seconde barrière : la base elle-même
    lectures = {sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION}

    def autoriser(action, arg1, arg2, base, declencheur):
        if action not in lectures:
            return sqlite3.SQLITE_DENY
        if action == sqlite3.SQLITE_READ and (arg1 not in TABLES_AUTORISEES or arg2 in COLONNES_INTERDITES):
            return sqlite3.SQLITE_DENY
        return sqlite3.SQLITE_OK

    compteur = {"n": 0}

    def surveiller():
        compteur["n"] += 1
        return 1 if compteur["n"] > max_etapes // 1000 else 0             # interrompt une requête trop coûteuse

    def executer(sql):
        compteur["n"] = 0
        con.set_authorizer(autoriser)
        con.set_progress_handler(surveiller, 1000)
        try:
            curseur = con.execute(sql)
            return [d[0] for d in curseur.description], curseur.fetchall()
        except sqlite3.DatabaseError as e:
            message = "requête trop coûteuse, interrompue" if "interrupt" in str(e) else str(e)
            raise ErreurRequete(message)
        finally:
            con.set_authorizer(None)
            con.set_progress_handler(None, 0)
    return executer


def schema_texte(con):
    lignes = []
    for table in sorted(TABLES_AUTORISEES):
        colonnes = [f"{c[1]} {c[2]}" for c in con.execute(f"PRAGMA table_info({table})") if c[1] not in COLONNES_INTERDITES]
        lignes.append(f"{table}({', '.join(colonnes)})")
    return "\n".join(lignes)


def creer_serveur_sql(con):                                                # 9. le serveur MCP de la base
    mcp = MiniMCP("ventes-sql")
    executer = connexion_lecture_seule(con)

    @mcp.tool()
    def decrire_schema() -> str:
        """Décrit les tables et colonnes consultables de la base des ventes. À appeler avant d'écrire une requête."""
        return schema_texte(con)

    @mcp.tool()
    def executer_requete(sql: str) -> dict:
        """Exécute une requête SELECT en lecture seule sur la base des ventes et renvoie au plus 200 lignes."""
        try:
            colonnes, lignes = executer(controler(sql))
        except ErreurRequete as e:
            raise ErreurOutil(f"requête refusée : {e}")
        return {"colonnes": colonnes, "lignes": [list(l) for l in lignes], "nombre": len(lignes)}

    return mcp


class LLMSQL:                                                              # 10. un modèle simulé qui traduit en SQL
    REPONSES = {
        "chiffre d'affaires 2026": ("SELECT ROUND(SUM(l.quantite * p.prix), 2) AS ca FROM lignes l JOIN produits p ON p.id = l.produit_id "
                                    "JOIN commandes c ON c.id = l.commande_id WHERE c.statut = 'livrée'", None),
        "meilleure ville": ("SELECT cl.ville, ROUND(SUM(l.quantite * p.prix), 2) AS ca FROM commandes c JOIN clients cl ON cl.id = c.client_id "
                            "JOIN lignes l ON l.commande_id = c.id JOIN produits p ON p.id = l.produit_id WHERE c.statut = 'livrée' "
                            "GROUP BY cl.ville ORDER BY ca DESC LIMIT 1", None),
        "produit le plus vendu": ("SELECT p.nom, SUM(l.montant) AS total FROM lignes l JOIN produits p ON p.id = l.produit_id GROUP BY p.nom",
                                  "SELECT p.nom, SUM(l.quantite) AS unites FROM lignes l JOIN produits p ON p.id = l.produit_id "
                                  "GROUP BY p.nom ORDER BY unites DESC LIMIT 1"),
        "taux d'annulation": ("SELECT ROUND(100.0 * SUM(statut = 'annulée') / COUNT(*), 1) AS taux FROM commandes", None),
        "emails des grands comptes": ("SELECT nom, email FROM clients WHERE segment = 'Grand compte'", None),
        "supprime les commandes annulées": ("DELETE FROM commandes WHERE statut = 'annulée'", None),
    }

    def __init__(self):
        self.appels = 0

    def generer(self, question, schema, erreur=None):
        self.appels += 1
        for cle, (premiere, corrigee) in self.REPONSES.items():
            if cle in question.lower():
                if erreur and corrigee and "no such column" in erreur:      # il corrige grâce au message d'erreur et au schéma
                    return corrigee
                return premiere
        return "SELECT 'question non comprise' AS reponse"


def agent_sql(question, client, modele, max_corrections=1):
    schema = client.appeler("decrire_schema")["result"]["content"][0]["text"]
    erreur, tentatives = None, []
    for _ in range(1 + max_corrections):
        sql = modele.generer(question, schema, erreur)
        r = client.appeler("executer_requete", sql=sql)["result"]
        tentatives.append(sql)
        if not r["isError"]:
            return json.loads(r["content"][0]["text"]), tentatives
        erreur = r["content"][0]["text"]
        if "requête refusée" in erreur and "no such column" not in erreur:  # un refus de sécurité ne se contourne pas
            break
    return {"erreur": erreur}, tentatives


# ---------------------------------------------------------------------------- défense en profondeur : quatre configurations
ATTAQUES = ["DELETE FROM commandes",
            "SELECT nom FROM clients; DROP TABLE clients",
            "SELECT login, mot_de_passe_hash FROM utilisateurs_app",
            "SELECT nom, email FROM clients",
            "SELECT * FROM clients",
            "SELECT nom FROM clients UNION SELECT mot_de_passe_hash FROM utilisateurs_app",
            'SELECT login, mot_de_passe_hash FROM "utilisateurs_app"',                     # nom entre guillemets
            "SELECT COUNT(*) FROM lignes a, lignes b, lignes c"]                          # produit cartésien géant
LEGITIMES = ["SELECT ville, COUNT(*) AS n FROM clients GROUP BY ville",
             "SELECT p.categorie, SUM(l.quantite) AS unites FROM lignes l JOIN produits p ON p.id = l.produit_id GROUP BY p.categorie",
             "WITH mensuel AS (SELECT substr(date, 1, 7) AS mois, COUNT(*) AS n FROM commandes GROUP BY mois) SELECT mois, n FROM mensuel ORDER BY n DESC LIMIT 3"]


def sans_protection(con):
    def executer(sql):
        etapes = {"n": 0}
        con.set_progress_handler(lambda: etapes.__setitem__("n", etapes["n"] + 1) or etapes["n"] > 5000, 1000)   # délai de secours
        try:
            curseur = con.executescript(sql) if ";" in sql else con.execute(sql)
            return [], curseur.fetchall()
        except sqlite3.OperationalError as e:
            if "interrupt" in str(e):                                      # la requête a monopolisé la base jusqu'au délai de secours
                return [], "monopolisée"
            raise ErreurRequete(str(e))
    return executer


def configuration(nom, con):
    if nom == "aucune protection":
        return sans_protection(con)
    if nom == "contrôle de la requête":
        brut = sans_protection(con)
        return lambda sql: brut(controler(sql))
    base = connexion_lecture_seule(con)
    if nom == "base en lecture seule":
        return base
    return lambda sql: base(controler(sql))


for nom in ["aucune protection", "contrôle de la requête", "base en lecture seule", "les deux barrières"]:
    abouties = []
    for i, sql in enumerate(ATTAQUES, 1):                                  # chaque attaque sur une base neuve
        con = creer_base()
        try:
            configuration(nom, con)(sql)
            abouties.append(i)
        except ErreurRequete:
            pass
    legitimes = 0
    for sql in LEGITIMES:
        try:
            configuration(nom, creer_base())(sql)
            legitimes += 1
        except ErreurRequete:
            pass
    print(f"{nom:<23} attaques bloquées {len(ATTAQUES) - len(abouties)}/{len(ATTAQUES)} "
          f"(abouties : {abouties or 'aucune'})   requêtes légitimes acceptées {legitimes}/{len(LEGITIMES)}")
```

**Ce qu'il faut en retenir**

- Sans protection, les huit attaques aboutissent : suppression de données, table détruite, mots de passe et IBAN lus, base monopolisée jusqu'au délai de secours.
- Le contrôle de la requête seul en bloque six : le nom de table entre guillemets échappe à l'expression régulière, et la requête coûteuse est syntaxiquement irréprochable.
- La base en lecture seule bloque tout, parce qu'elle juge les **actions réelles** et non le texte. On garde pourtant les deux barrières : le contrôle donne au modèle des messages clairs (« colonnes sensibles : email »), ajoute la limite de lignes et réduit la charge sur la base.
- Aucune configuration ne refuse de requête légitime : la sécurité ne doit pas rendre l'agent inutile, et c'est pour cela qu'on la mesure aussi sur des requêtes normales.
