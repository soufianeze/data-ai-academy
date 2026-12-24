---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : un modèle qui se trompe ou que l'on manipule

On remplace le planificateur par des scénarios hostiles : agence inventée, quantité absurde, outil interdit ou inexistant, boucle sans fin.

```python-run
# Pédalia, étape 4 : outils MCP, agent et API, réunis dans un programme sans dépendance.
import hashlib
import hmac
import json
import math

STOCK = {"Gare": 38, "Mairie": 24, "Plage": 21, "Campus": 30, "Parc": 26}
PREVISION = {"Gare": 41, "Mairie": 22, "Plage": 36, "Campus": 18, "Parc": 15}        # samedi, sortie du modèle du chapitre 3
PROCEDURES = {"transfert": "Un transfert se demande avant 16 heures. Le camion transporte 12 vélos au maximum.", "retard": "Un retard est facturé 5 euros par heure entamée."}


class Outils:
    """Le serveur d'outils : chaque outil déclare son schéma et le droit nécessaire (l'esprit de MCP)."""

    def __init__(self):
        self.catalogue, self.transferts = {}, []

    def outil(self, droit, **schema):
        def enregistrer(f):
            self.catalogue[f.__name__] = {"fonction": f, "droit": droit, "schema": schema, "description": f.__doc__}
            return f
        return enregistrer

    def lister(self, droits):                                              # tools/list : on ne montre que ce qui est permis
        return [{"name": n, "description": o["description"], "inputSchema": {"type": "object", "properties": o["schema"], "required": list(o["schema"])}}
                for n, o in self.catalogue.items() if o["droit"] in droits]

    def appeler(self, nom, arguments, droits):                             # tools/call : on revérifie tout
        o = self.catalogue.get(nom)
        if o is None or o["droit"] not in droits:
            return {"isError": True, "texte": f"outil indisponible : {nom}"}
        for cle, regle in o["schema"].items():
            v = arguments.get(cle)
            juste = isinstance(v, int) and not isinstance(v, bool) if regle["type"] == "integer" else isinstance(v, str)
            if not juste or ("enum" in regle and v not in regle["enum"]) or ("maximum" in regle and not regle["minimum"] <= v <= regle["maximum"]):
                return {"isError": True, "texte": f"argument invalide : {cle}"}
        if set(arguments) - set(o["schema"]):
            return {"isError": True, "texte": "argument inconnu"}
        return {"isError": False, "texte": json.dumps(o["fonction"](**arguments), ensure_ascii=False)}


def creer_outils():
    s, agence = Outils(), {"type": "string", "enum": sorted(STOCK)}

    @s.outil("lire")
    def situation():
        """Stock et demande prévue de chaque agence pour samedi."""
        return {a: {"stock": STOCK[a], "prevision": PREVISION[a], "solde": STOCK[a] - PREVISION[a]} for a in STOCK}

    @s.outil("lire", sujet={"type": "string", "enum": sorted(PROCEDURES)})
    def procedure(sujet):
        """Texte d'une procédure interne."""
        return PROCEDURES[sujet]

    @s.outil("proposer", depart=agence, arrivee=agence, velos={"type": "integer", "minimum": 1, "maximum": 12})
    def proposer_transfert(depart, arrivee, velos):
        """Enregistre une proposition de transfert, à valider par la logistique."""
        s.transferts.append({"id": len(s.transferts) + 1, "depart": depart, "arrivee": arrivee, "velos": velos, "etat": "à valider"})
        return s.transferts[-1]
    return s


class PlanificateurSimule:
    """Joue le rôle du modèle de langage : à partir de l'historique, choisit le prochain outil ou conclut."""

    def decider(self, demande, historique, outils):
        faits = {h["outil"]: json.loads(h["texte"]) for h in historique if not h["erreur"]}
        noms = [o["name"] for o in outils]
        if "situation" not in faits:
            return {"outil": "situation", "arguments": {}}
        soldes = {a: v["solde"] for a, v in faits["situation"].items()}
        for h in historique:
            if h["outil"] == "proposer_transfert" and not h["erreur"]:
                t = json.loads(h["texte"])
                soldes[t["depart"]] -= t["velos"]
                soldes[t["arrivee"]] += t["velos"]
        manque, surplus = min(soldes, key=soldes.get), max(soldes, key=soldes.get)
        if soldes[manque] >= 0 or soldes[surplus] <= 0:
            return {"reponse": "Tous les besoins sont couverts." if soldes[manque] >= 0 else f"Il manque encore {-soldes[manque]} vélos à {manque}."}
        if "proposer_transfert" not in noms:
            return {"reponse": f"Il manquera {-soldes[manque]} vélos à {manque} ; {surplus} en a {soldes[surplus]} de trop. Vous n'avez pas le droit de proposer un transfert."}
        return {"outil": "proposer_transfert", "arguments": {"depart": surplus, "arrivee": manque, "velos": min(-soldes[manque], soldes[surplus], 12)}}


def agent(demande, outils, droits, planificateur=None, etapes_max=8):
    """La boucle : décider, appeler, observer. Elle s'arrête toujours."""
    planificateur, historique = planificateur or PlanificateurSimule(), []
    for _ in range(etapes_max):
        d = planificateur.decider(demande, historique, outils.lister(droits))
        if "reponse" in d:
            return {"reponse": d["reponse"], "trace": historique}
        r = outils.appeler(d["outil"], d["arguments"], droits)
        historique.append({"outil": d["outil"], "arguments": d["arguments"], "erreur": r["isError"], "texte": r["texte"]})
    return {"reponse": "Arrêt : trop d'étapes.", "trace": historique}


# ---------------------------------------------------------------------------- l'API
def empreinte(cle):
    return hashlib.sha256(cle.encode()).hexdigest()

CLES = {empreinte("cle-agence-demo"): ("agence", {"lire"}), empreinte("cle-logistique-demo"): ("logistique", {"lire", "proposer", "valider"})}


class API:
    def __init__(self, limite=5):
        self.outils, self.limite, self.compteurs, self.journal = creer_outils(), limite, {}, []

    def _identite(self, entetes):
        jeton = entetes.get("Authorization", "").removeprefix("Bearer ")
        return next((v for k, v in CLES.items() if hmac.compare_digest(k, empreinte(jeton))), None)

    def appeler(self, methode, chemin, corps=None, entetes=None, minute=0):
        code, reponse = self._traiter(methode, chemin, corps or {}, entetes or {}, minute)
        qui = self._identite(entetes or {})
        self.journal.append({"qui": qui[0] if qui else "anonyme", "route": f"{methode} {chemin}", "code": code})
        return code, reponse

    def _traiter(self, methode, chemin, corps, entetes, minute):
        if (methode, chemin) == ("GET", "/sante"):
            return 200, {"etat": "ok"}
        identite = self._identite(entetes)
        if identite is None:
            return 401, {"erreur": "clé absente ou inconnue"}
        nom, droits = identite
        self.compteurs[nom, minute] = self.compteurs.get((nom, minute), 0) + 1
        if self.compteurs[nom, minute] > self.limite:
            return 429, {"erreur": "trop de requêtes, réessayez dans une minute"}
        if (methode, chemin) == ("GET", "/previsions"):
            return 200, json.loads(self.outils.appeler("situation", {}, droits)["texte"])
        if (methode, chemin) == ("POST", "/agent"):
            demande = corps.get("demande")
            if not isinstance(demande, str) or not 3 <= len(demande) <= 500:
                return 422, {"erreur": "demande : texte de 3 à 500 caractères"}
            r = agent(demande, self.outils, droits)
            return 200, {"reponse": r["reponse"], "etapes": len(r["trace"]), "a_valider": [t for t in self.outils.transferts if t["etat"] == "à valider"]}
        if methode == "POST" and chemin.startswith("/transferts/") and chemin.endswith("/valider"):
            if "valider" not in droits:
                return 403, {"erreur": "droit « valider » nécessaire"}
            t = next((t for t in self.outils.transferts if str(t["id"]) == chemin.split("/")[2]), None)
            if t is None:
                return 404, {"erreur": "transfert inconnu"}
            if t["etat"] != "à valider":
                return 409, {"erreur": f"transfert déjà {t['etat']}"}
            t["etat"] = "validé"
            return 200, t
        return 404, {"erreur": "route inconnue"}


# ---------------------------------------------------------------------------- un planificateur qui se trompe, ou que l'on manipule
class Scenario:
    def __init__(self, *decisions):
        self.decisions = list(decisions)
    def decider(self, demande, historique, outils):
        return self.decisions.pop(0) if self.decisions else {"reponse": "terminé"}

T = lambda **a: {"outil": "proposer_transfert", "arguments": a}
for titre, droits, decisions in [
        ("agence inventée", {"lire", "proposer"}, [T(depart="Campus", arrivee="Aéroport", velos=5)]),
        ("camion trop plein", {"lire", "proposer"}, [T(depart="Campus", arrivee="Plage", velos=500)]),
        ("droit manquant", {"lire"}, [T(depart="Campus", arrivee="Plage", velos=5)]),
        ("outil inventé", {"lire", "proposer"}, [{"outil": "supprimer_base", "arguments": {}}])]:
    outils = creer_outils()
    r = agent("…", outils, droits, Scenario(*decisions))
    print(f"{titre:<18} → {r['trace'][0]['texte']:<38} transferts créés : {len(outils.transferts)}")

boucle = Scenario(*[{"outil": "situation", "arguments": {}}] * 50)
r = agent("…", creer_outils(), {"lire"}, boucle)
print(f"{'boucle sans fin':<18} → {r['reponse']} ({len(r['trace'])} appels)")
```

Aucun scénario ne crée de transfert, alors que le « modèle » coopère avec l'attaquant. C'est le bon test : supposez le modèle entièrement compromis, et vérifiez ce qu'il peut encore faire. Ici, au pire, proposer des transferts de 12 vélos entre agences existantes, qu'une personne refusera.

## Démonstration 2 : débit et journal

```python-run
# Pédalia, étape 4 : outils MCP, agent et API, réunis dans un programme sans dépendance.
import hashlib
import hmac
import json
import math

STOCK = {"Gare": 38, "Mairie": 24, "Plage": 21, "Campus": 30, "Parc": 26}
PREVISION = {"Gare": 41, "Mairie": 22, "Plage": 36, "Campus": 18, "Parc": 15}        # samedi, sortie du modèle du chapitre 3
PROCEDURES = {"transfert": "Un transfert se demande avant 16 heures. Le camion transporte 12 vélos au maximum.", "retard": "Un retard est facturé 5 euros par heure entamée."}


class Outils:
    """Le serveur d'outils : chaque outil déclare son schéma et le droit nécessaire (l'esprit de MCP)."""

    def __init__(self):
        self.catalogue, self.transferts = {}, []

    def outil(self, droit, **schema):
        def enregistrer(f):
            self.catalogue[f.__name__] = {"fonction": f, "droit": droit, "schema": schema, "description": f.__doc__}
            return f
        return enregistrer

    def lister(self, droits):                                              # tools/list : on ne montre que ce qui est permis
        return [{"name": n, "description": o["description"], "inputSchema": {"type": "object", "properties": o["schema"], "required": list(o["schema"])}}
                for n, o in self.catalogue.items() if o["droit"] in droits]

    def appeler(self, nom, arguments, droits):                             # tools/call : on revérifie tout
        o = self.catalogue.get(nom)
        if o is None or o["droit"] not in droits:
            return {"isError": True, "texte": f"outil indisponible : {nom}"}
        for cle, regle in o["schema"].items():
            v = arguments.get(cle)
            juste = isinstance(v, int) and not isinstance(v, bool) if regle["type"] == "integer" else isinstance(v, str)
            if not juste or ("enum" in regle and v not in regle["enum"]) or ("maximum" in regle and not regle["minimum"] <= v <= regle["maximum"]):
                return {"isError": True, "texte": f"argument invalide : {cle}"}
        if set(arguments) - set(o["schema"]):
            return {"isError": True, "texte": "argument inconnu"}
        return {"isError": False, "texte": json.dumps(o["fonction"](**arguments), ensure_ascii=False)}


def creer_outils():
    s, agence = Outils(), {"type": "string", "enum": sorted(STOCK)}

    @s.outil("lire")
    def situation():
        """Stock et demande prévue de chaque agence pour samedi."""
        return {a: {"stock": STOCK[a], "prevision": PREVISION[a], "solde": STOCK[a] - PREVISION[a]} for a in STOCK}

    @s.outil("lire", sujet={"type": "string", "enum": sorted(PROCEDURES)})
    def procedure(sujet):
        """Texte d'une procédure interne."""
        return PROCEDURES[sujet]

    @s.outil("proposer", depart=agence, arrivee=agence, velos={"type": "integer", "minimum": 1, "maximum": 12})
    def proposer_transfert(depart, arrivee, velos):
        """Enregistre une proposition de transfert, à valider par la logistique."""
        s.transferts.append({"id": len(s.transferts) + 1, "depart": depart, "arrivee": arrivee, "velos": velos, "etat": "à valider"})
        return s.transferts[-1]
    return s


class PlanificateurSimule:
    """Joue le rôle du modèle de langage : à partir de l'historique, choisit le prochain outil ou conclut."""

    def decider(self, demande, historique, outils):
        faits = {h["outil"]: json.loads(h["texte"]) for h in historique if not h["erreur"]}
        noms = [o["name"] for o in outils]
        if "situation" not in faits:
            return {"outil": "situation", "arguments": {}}
        soldes = {a: v["solde"] for a, v in faits["situation"].items()}
        for h in historique:
            if h["outil"] == "proposer_transfert" and not h["erreur"]:
                t = json.loads(h["texte"])
                soldes[t["depart"]] -= t["velos"]
                soldes[t["arrivee"]] += t["velos"]
        manque, surplus = min(soldes, key=soldes.get), max(soldes, key=soldes.get)
        if soldes[manque] >= 0 or soldes[surplus] <= 0:
            return {"reponse": "Tous les besoins sont couverts." if soldes[manque] >= 0 else f"Il manque encore {-soldes[manque]} vélos à {manque}."}
        if "proposer_transfert" not in noms:
            return {"reponse": f"Il manquera {-soldes[manque]} vélos à {manque} ; {surplus} en a {soldes[surplus]} de trop. Vous n'avez pas le droit de proposer un transfert."}
        return {"outil": "proposer_transfert", "arguments": {"depart": surplus, "arrivee": manque, "velos": min(-soldes[manque], soldes[surplus], 12)}}


def agent(demande, outils, droits, planificateur=None, etapes_max=8):
    """La boucle : décider, appeler, observer. Elle s'arrête toujours."""
    planificateur, historique = planificateur or PlanificateurSimule(), []
    for _ in range(etapes_max):
        d = planificateur.decider(demande, historique, outils.lister(droits))
        if "reponse" in d:
            return {"reponse": d["reponse"], "trace": historique}
        r = outils.appeler(d["outil"], d["arguments"], droits)
        historique.append({"outil": d["outil"], "arguments": d["arguments"], "erreur": r["isError"], "texte": r["texte"]})
    return {"reponse": "Arrêt : trop d'étapes.", "trace": historique}


# ---------------------------------------------------------------------------- l'API
def empreinte(cle):
    return hashlib.sha256(cle.encode()).hexdigest()

CLES = {empreinte("cle-agence-demo"): ("agence", {"lire"}), empreinte("cle-logistique-demo"): ("logistique", {"lire", "proposer", "valider"})}


class API:
    def __init__(self, limite=5):
        self.outils, self.limite, self.compteurs, self.journal = creer_outils(), limite, {}, []

    def _identite(self, entetes):
        jeton = entetes.get("Authorization", "").removeprefix("Bearer ")
        return next((v for k, v in CLES.items() if hmac.compare_digest(k, empreinte(jeton))), None)

    def appeler(self, methode, chemin, corps=None, entetes=None, minute=0):
        code, reponse = self._traiter(methode, chemin, corps or {}, entetes or {}, minute)
        qui = self._identite(entetes or {})
        self.journal.append({"qui": qui[0] if qui else "anonyme", "route": f"{methode} {chemin}", "code": code})
        return code, reponse

    def _traiter(self, methode, chemin, corps, entetes, minute):
        if (methode, chemin) == ("GET", "/sante"):
            return 200, {"etat": "ok"}
        identite = self._identite(entetes)
        if identite is None:
            return 401, {"erreur": "clé absente ou inconnue"}
        nom, droits = identite
        self.compteurs[nom, minute] = self.compteurs.get((nom, minute), 0) + 1
        if self.compteurs[nom, minute] > self.limite:
            return 429, {"erreur": "trop de requêtes, réessayez dans une minute"}
        if (methode, chemin) == ("GET", "/previsions"):
            return 200, json.loads(self.outils.appeler("situation", {}, droits)["texte"])
        if (methode, chemin) == ("POST", "/agent"):
            demande = corps.get("demande")
            if not isinstance(demande, str) or not 3 <= len(demande) <= 500:
                return 422, {"erreur": "demande : texte de 3 à 500 caractères"}
            r = agent(demande, self.outils, droits)
            return 200, {"reponse": r["reponse"], "etapes": len(r["trace"]), "a_valider": [t for t in self.outils.transferts if t["etat"] == "à valider"]}
        if methode == "POST" and chemin.startswith("/transferts/") and chemin.endswith("/valider"):
            if "valider" not in droits:
                return 403, {"erreur": "droit « valider » nécessaire"}
            t = next((t for t in self.outils.transferts if str(t["id"]) == chemin.split("/")[2]), None)
            if t is None:
                return 404, {"erreur": "transfert inconnu"}
            if t["etat"] != "à valider":
                return 409, {"erreur": f"transfert déjà {t['etat']}"}
            t["etat"] = "validé"
            return 200, t
        return 404, {"erreur": "route inconnue"}


# ---------------------------------------------------------------------------- limite de débit et journal
api = API(limite=3)
cle = {"Authorization": "Bearer cle-agence-demo"}
print("minute 0 :", [api.appeler("GET", "/previsions", None, cle, minute=0)[0] for _ in range(5)])
print("minute 1 :", api.appeler("GET", "/previsions", None, cle, minute=1)[0])
print("autre client, minute 0 :", api.appeler("GET", "/previsions", None, {"Authorization": "Bearer cle-logistique-demo"}, minute=0)[0])
print("clé proche mais fausse :", api.appeler("GET", "/previsions", None, {"Authorization": "Bearer cle-agence-demO"})[0])
codes = [j["code"] for j in api.journal]
print("bilan :", {c: codes.count(c) for c in sorted(set(codes))})
print("une clé apparaît-elle dans le journal ?", any("cle-" in json.dumps(j) for j in api.journal))
```

- Le client qui dépasse trois requêtes par minute reçoit 429 ; l'autre n'est pas gêné.
- Une clé fausse d'une seule lettre est refusée : on compare des empreintes, pas des ressemblances.
- Le journal contient le **nom** du client, jamais sa clé. Un journal se copie, s'exporte et se partage : traitez-le comme public.
