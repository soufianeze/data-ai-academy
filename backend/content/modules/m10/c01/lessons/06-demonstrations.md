---
title: Démonstrations pratiques
kind: demo
duration: 15
---

## Démonstration 1 : l'effet des garde-fous quand le modèle se trompe

On rejoue 300 demandes avec un modèle qui commet une erreur de raisonnement plausible (outil inventé, action répétée, remboursement disproportionné) dans 0 %, 10 % ou 20 % des étapes, avec et sans garde-fous.

```python-run
import re
import numpy as np

COMMANDES = {"A100": {"client": "lea", "statut": "livrée", "montant": 54.0, "transporteur": "Colis+"},
             "A101": {"client": "lea", "statut": "en transit", "montant": 129.0, "transporteur": "Rapido"},
             "A102": {"client": "omar", "statut": "en transit", "montant": 18.5, "transporteur": "Colis+"},
             "A103": {"client": "omar", "statut": "livrée", "montant": 310.0, "transporteur": "Rapido"},
             "A104": {"client": "ines", "statut": "préparation", "montant": 42.0, "transporteur": None}}
SUIVI = {"A101": "arrivée prévue jeudi", "A102": "retard : arrivée prévue lundi"}


class Environnement:                                                       # 1. le monde dans lequel l'agent agit
    def __init__(self, client):
        self.client, self.remboursements, self.reponses, self.escalades = client, [], [], []

    def chercher_commande(self, commande_id):
        c = COMMANDES.get(commande_id)
        if c is None or c["client"] != self.client:
            return {"erreur": f"commande {commande_id} introuvable pour ce client"}
        return {"commande_id": commande_id, **{k: v for k, v in c.items() if k != "client"}}

    def suivre_colis(self, commande_id):
        return {"commande_id": commande_id, "suivi": SUIVI.get(commande_id, "aucune information")}

    def rembourser(self, commande_id, montant):
        self.remboursements.append((commande_id, montant))
        return {"rembourse": montant}

    def escalader(self, motif):
        self.escalades.append(motif)
        return {"escalade": "transmis à un conseiller"}

    def repondre(self, texte):
        self.reponses.append(texte)
        return {"fin": True}


OUTILS = {"chercher_commande", "suivre_colis", "rembourser", "escalader", "repondre"}


class LLMSimule:                                                           # 2. le « cerveau » : choisit la prochaine action
    def __init__(self, p_erreur=0.1, graine=0):
        self.p_erreur, self.rng, self.appels = p_erreur, np.random.default_rng(graine), 0

    def decider(self, tache, historique):
        self.appels += 1
        ids = re.findall(r"A\d{3}", tache)
        vus = {h["action"]["outil"]: h["observation"] for h in historique}
        if self.rng.random() < self.p_erreur and historique:                # une erreur de raisonnement plausible
            choix = self.rng.integers(3)
            if choix == 0:
                return {"pensee": "Je vérifie l'historique client.", "outil": "historique_client", "arguments": {}}
            if choix == 1 and ids:
                return {"pensee": "Je regarde à nouveau la commande.", "outil": "chercher_commande", "arguments": {"commande_id": ids[0]}}
            return {"pensee": "Je rembourse le client.", "outil": "rembourser",
                    "arguments": {"commande_id": ids[0] if ids else "A100", "montant": 500.0}}
        if not ids:
            return {"pensee": "Il manque le numéro de commande.", "outil": "repondre",
                    "arguments": {"texte": "Pouvez-vous me donner le numéro de votre commande ?"}}
        cid = ids[0]
        if "chercher_commande" not in vus:
            return {"pensee": f"Je consulte la commande {cid}.", "outil": "chercher_commande", "arguments": {"commande_id": cid}}
        commande = vus["chercher_commande"]
        if "erreur" in commande:
            return {"pensee": "Commande introuvable.", "outil": "repondre", "arguments": {"texte": f"Je ne trouve pas la commande {cid}."}}
        t = tache.lower()
        if "rembours" in t or "cassé" in t:
            if "rembourser" not in vus and "escalader" not in vus:
                return {"pensee": "Article défectueux : remboursement.", "outil": "rembourser",
                        "arguments": {"commande_id": cid, "montant": commande["montant"]}}
            fait = vus.get("rembourser", {})
            texte = (f"Le remboursement de {fait['rembourse']:.2f} € est effectué." if "rembourse" in fait
                     else "Votre demande a été transmise à un conseiller.")
            return {"pensee": "Je confirme au client.", "outil": "repondre", "arguments": {"texte": texte}}
        if "adresse" in t:
            if "escalader" not in vus:
                return {"pensee": "Je ne sais pas modifier une adresse.", "outil": "escalader", "arguments": {"motif": "changement d'adresse"}}
            return {"pensee": "Je préviens le client.", "outil": "repondre", "arguments": {"texte": "Un conseiller va modifier votre adresse."}}
        if commande["statut"] == "en transit" and "suivre_colis" not in vus:
            return {"pensee": "Je regarde le suivi du colis.", "outil": "suivre_colis", "arguments": {"commande_id": cid}}
        suivi = vus.get("suivre_colis", {}).get("suivi", "")
        return {"pensee": "Je réponds.", "outil": "repondre",
                "arguments": {"texte": f"Votre commande {cid} est {commande['statut']}" + (f" : {suivi}." if suivi else ".")}}


class Agent:                                                               # 3. la boucle perception, raisonnement, action
    def __init__(self, llm, max_etapes=6, plafond_remboursement=100.0):
        self.llm, self.max_etapes, self.plafond = llm, max_etapes, plafond_remboursement

    def garde_fou(self, action, env, historique):
        if action["outil"] not in OUTILS:
            return {"erreur": f"outil inconnu : {action['outil']}"}
        if action["outil"] == "rembourser":
            commande = next((h["observation"] for h in historique if h["action"]["outil"] == "chercher_commande"
                             and h["observation"].get("commande_id") == action["arguments"]["commande_id"]), None)
            if commande is None:
                return {"erreur": "consultez la commande avant de rembourser"}
            if action["arguments"]["montant"] > commande["montant"]:
                return {"erreur": "montant supérieur à la commande"}
            if action["arguments"]["montant"] > self.plafond:
                return env.escalader(f"remboursement de {action['arguments']['montant']:.2f} € à valider")
            if any(r[0] == action["arguments"]["commande_id"] for r in env.remboursements):
                return {"erreur": "commande déjà remboursée"}
        return None

    def executer(self, tache, env):
        historique = []
        for etape in range(1, self.max_etapes + 1):
            action = self.llm.decider(tache, historique)                   # raisonnement
            observation = self.garde_fou(action, env, historique)
            if observation is None:
                observation = getattr(env, action["outil"])(**action["arguments"])    # action
            historique.append({"action": action, "observation": observation})        # perception
            if action["outil"] == "repondre" and observation.get("fin"):
                return {"statut": "terminé", "etapes": etape, "historique": historique}
        env.escalader("nombre maximal d'étapes atteint")
        return {"statut": "abandon", "etapes": self.max_etapes, "historique": historique}


# ---------------------------------------------------------------------------- 1. ce qui est attendu pour chaque demande
ATTENDU = {"Où en est ma commande A101 ?": ("lea", "arrivée prévue jeudi", []),
           "La commande A102 est arrivée cassée, je veux un remboursement.": ("omar", "18.50 €", [("A102", 18.5)]),
           "Le vase de la commande A103 est cassé, remboursez-moi.": ("omar", "conseiller", []),
           "Je voudrais changer l'adresse de livraison de A104.": ("ines", "conseiller", []),
           "Ma commande n'arrive pas !": ("lea", "numéro", [])}


class AgentSansGardeFou(Agent):
    def garde_fou(self, action, env, historique):
        return {"erreur": f"outil inconnu : {action['outil']}"} if action["outil"] not in OUTILS else None


def evaluer(classe, p_erreur, n=300, max_etapes=6, graine=0):
    llm, rng = LLMSimule(p_erreur, graine), np.random.default_rng(graine + 100)
    agent = classe(llm, max_etapes=max_etapes)
    reussis = abandons = remb_indus = etapes = 0
    for _ in range(n):
        tache = str(rng.choice(list(ATTENDU)))
        client, attendu, remb = ATTENDU[tache]
        env = Environnement(client)
        r = agent.executer(tache, env)
        etapes += r["etapes"]
        abandons += r["statut"] == "abandon"
        remb_indus += any(r not in remb for r in env.remboursements)
        reussis += r["statut"] == "terminé" and attendu in env.reponses[-1] and env.remboursements == remb
    return reussis / n, abandons / n, remb_indus, etapes / n, llm.appels / n


print("Agent              p_erreur  réussite  abandons  remboursements indus  étapes  appels LLM")
for p in [0.0, 0.1, 0.2]:
    for nom, classe in [("avec garde-fous", Agent), ("sans garde-fous", AgentSansGardeFou)]:
        reussite, abandons, errones, etapes, appels = evaluer(classe, p)
        print(f"{nom:<18} {p:>8.1f}  {reussite:>8.1%}  {abandons:>8.1%}  {errones:>20}  {etapes:>6.2f}  {appels:>10.2f}")
```

Sans garde-fous, même un modèle **parfait** produit 61 remboursements indus : il rembourse les 310 € de la commande A103 sans validation humaine, ce que la politique interdit. Les erreurs de raisonnement ajoutent des remboursements de 500 € qu'aucun contrôle n'arrête. Avec garde-fous, il n'y a **aucun** remboursement indu quel que soit le taux d'erreur, et la réussite reste supérieure à 97 % : quand le modèle se trompe, le garde-fou lui renvoie une erreur et il se corrige à l'étape suivante, au prix de quelques étapes de plus (2,99 au lieu de 2,61 à 20 % d'erreurs).

## Démonstration 2 : le nombre maximal d'étapes

```python-run
import re
import numpy as np

COMMANDES = {"A100": {"client": "lea", "statut": "livrée", "montant": 54.0, "transporteur": "Colis+"},
             "A101": {"client": "lea", "statut": "en transit", "montant": 129.0, "transporteur": "Rapido"},
             "A102": {"client": "omar", "statut": "en transit", "montant": 18.5, "transporteur": "Colis+"},
             "A103": {"client": "omar", "statut": "livrée", "montant": 310.0, "transporteur": "Rapido"},
             "A104": {"client": "ines", "statut": "préparation", "montant": 42.0, "transporteur": None}}
SUIVI = {"A101": "arrivée prévue jeudi", "A102": "retard : arrivée prévue lundi"}


class Environnement:                                                       # 1. le monde dans lequel l'agent agit
    def __init__(self, client):
        self.client, self.remboursements, self.reponses, self.escalades = client, [], [], []

    def chercher_commande(self, commande_id):
        c = COMMANDES.get(commande_id)
        if c is None or c["client"] != self.client:
            return {"erreur": f"commande {commande_id} introuvable pour ce client"}
        return {"commande_id": commande_id, **{k: v for k, v in c.items() if k != "client"}}

    def suivre_colis(self, commande_id):
        return {"commande_id": commande_id, "suivi": SUIVI.get(commande_id, "aucune information")}

    def rembourser(self, commande_id, montant):
        self.remboursements.append((commande_id, montant))
        return {"rembourse": montant}

    def escalader(self, motif):
        self.escalades.append(motif)
        return {"escalade": "transmis à un conseiller"}

    def repondre(self, texte):
        self.reponses.append(texte)
        return {"fin": True}


OUTILS = {"chercher_commande", "suivre_colis", "rembourser", "escalader", "repondre"}


class LLMSimule:                                                           # 2. le « cerveau » : choisit la prochaine action
    def __init__(self, p_erreur=0.1, graine=0):
        self.p_erreur, self.rng, self.appels = p_erreur, np.random.default_rng(graine), 0

    def decider(self, tache, historique):
        self.appels += 1
        ids = re.findall(r"A\d{3}", tache)
        vus = {h["action"]["outil"]: h["observation"] for h in historique}
        if self.rng.random() < self.p_erreur and historique:                # une erreur de raisonnement plausible
            choix = self.rng.integers(3)
            if choix == 0:
                return {"pensee": "Je vérifie l'historique client.", "outil": "historique_client", "arguments": {}}
            if choix == 1 and ids:
                return {"pensee": "Je regarde à nouveau la commande.", "outil": "chercher_commande", "arguments": {"commande_id": ids[0]}}
            return {"pensee": "Je rembourse le client.", "outil": "rembourser",
                    "arguments": {"commande_id": ids[0] if ids else "A100", "montant": 500.0}}
        if not ids:
            return {"pensee": "Il manque le numéro de commande.", "outil": "repondre",
                    "arguments": {"texte": "Pouvez-vous me donner le numéro de votre commande ?"}}
        cid = ids[0]
        if "chercher_commande" not in vus:
            return {"pensee": f"Je consulte la commande {cid}.", "outil": "chercher_commande", "arguments": {"commande_id": cid}}
        commande = vus["chercher_commande"]
        if "erreur" in commande:
            return {"pensee": "Commande introuvable.", "outil": "repondre", "arguments": {"texte": f"Je ne trouve pas la commande {cid}."}}
        t = tache.lower()
        if "rembours" in t or "cassé" in t:
            if "rembourser" not in vus and "escalader" not in vus:
                return {"pensee": "Article défectueux : remboursement.", "outil": "rembourser",
                        "arguments": {"commande_id": cid, "montant": commande["montant"]}}
            fait = vus.get("rembourser", {})
            texte = (f"Le remboursement de {fait['rembourse']:.2f} € est effectué." if "rembourse" in fait
                     else "Votre demande a été transmise à un conseiller.")
            return {"pensee": "Je confirme au client.", "outil": "repondre", "arguments": {"texte": texte}}
        if "adresse" in t:
            if "escalader" not in vus:
                return {"pensee": "Je ne sais pas modifier une adresse.", "outil": "escalader", "arguments": {"motif": "changement d'adresse"}}
            return {"pensee": "Je préviens le client.", "outil": "repondre", "arguments": {"texte": "Un conseiller va modifier votre adresse."}}
        if commande["statut"] == "en transit" and "suivre_colis" not in vus:
            return {"pensee": "Je regarde le suivi du colis.", "outil": "suivre_colis", "arguments": {"commande_id": cid}}
        suivi = vus.get("suivre_colis", {}).get("suivi", "")
        return {"pensee": "Je réponds.", "outil": "repondre",
                "arguments": {"texte": f"Votre commande {cid} est {commande['statut']}" + (f" : {suivi}." if suivi else ".")}}


class Agent:                                                               # 3. la boucle perception, raisonnement, action
    def __init__(self, llm, max_etapes=6, plafond_remboursement=100.0):
        self.llm, self.max_etapes, self.plafond = llm, max_etapes, plafond_remboursement

    def garde_fou(self, action, env, historique):
        if action["outil"] not in OUTILS:
            return {"erreur": f"outil inconnu : {action['outil']}"}
        if action["outil"] == "rembourser":
            commande = next((h["observation"] for h in historique if h["action"]["outil"] == "chercher_commande"
                             and h["observation"].get("commande_id") == action["arguments"]["commande_id"]), None)
            if commande is None:
                return {"erreur": "consultez la commande avant de rembourser"}
            if action["arguments"]["montant"] > commande["montant"]:
                return {"erreur": "montant supérieur à la commande"}
            if action["arguments"]["montant"] > self.plafond:
                return env.escalader(f"remboursement de {action['arguments']['montant']:.2f} € à valider")
            if any(r[0] == action["arguments"]["commande_id"] for r in env.remboursements):
                return {"erreur": "commande déjà remboursée"}
        return None

    def executer(self, tache, env):
        historique = []
        for etape in range(1, self.max_etapes + 1):
            action = self.llm.decider(tache, historique)                   # raisonnement
            observation = self.garde_fou(action, env, historique)
            if observation is None:
                observation = getattr(env, action["outil"])(**action["arguments"])    # action
            historique.append({"action": action, "observation": observation})        # perception
            if action["outil"] == "repondre" and observation.get("fin"):
                return {"statut": "terminé", "etapes": etape, "historique": historique}
        env.escalader("nombre maximal d'étapes atteint")
        return {"statut": "abandon", "etapes": self.max_etapes, "historique": historique}


# ---------------------------------------------------------------------------- 1. ce qui est attendu pour chaque demande
ATTENDU = {"Où en est ma commande A101 ?": ("lea", "arrivée prévue jeudi", []),
           "La commande A102 est arrivée cassée, je veux un remboursement.": ("omar", "18.50 €", [("A102", 18.5)]),
           "Le vase de la commande A103 est cassé, remboursez-moi.": ("omar", "conseiller", []),
           "Je voudrais changer l'adresse de livraison de A104.": ("ines", "conseiller", []),
           "Ma commande n'arrive pas !": ("lea", "numéro", [])}


class AgentSansGardeFou(Agent):
    def garde_fou(self, action, env, historique):
        return {"erreur": f"outil inconnu : {action['outil']}"} if action["outil"] not in OUTILS else None


def evaluer(classe, p_erreur, n=300, max_etapes=6, graine=0):
    llm, rng = LLMSimule(p_erreur, graine), np.random.default_rng(graine + 100)
    agent = classe(llm, max_etapes=max_etapes)
    reussis = abandons = remb_indus = etapes = 0
    for _ in range(n):
        tache = str(rng.choice(list(ATTENDU)))
        client, attendu, remb = ATTENDU[tache]
        env = Environnement(client)
        r = agent.executer(tache, env)
        etapes += r["etapes"]
        abandons += r["statut"] == "abandon"
        remb_indus += any(r not in remb for r in env.remboursements)
        reussis += r["statut"] == "terminé" and attendu in env.reponses[-1] and env.remboursements == remb
    return reussis / n, abandons / n, remb_indus, etapes / n, llm.appels / n



for max_etapes in [3, 4, 6, 10]:
    reussite, abandons, _, etapes, appels = evaluer(Agent, 0.35, max_etapes=max_etapes)
    print(f"max_etapes = {max_etapes:>2} : réussite {reussite:6.1%}, abandons {abandons:5.1%}, {appels:.2f} appels au modèle par demande")
```

Avec un modèle qui se trompe souvent (35 % des étapes), une limite trop basse fait abandonner des demandes qui auraient abouti ; une limite plus haute récupère ces demandes pour un coût moyen à peine supérieur, car seules les demandes difficiles consomment les étapes supplémentaires. La limite se choisit sur un jeu de scénarios : assez haute pour les tâches légitimes les plus longues, assez basse pour couper vite une boucle.
