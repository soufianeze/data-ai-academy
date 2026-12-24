---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un agent de support client complet, en quatre parties : l'**environnement** (les commandes et les outils qui agissent dessus), le **LLM simulé** qui choisit la prochaine action à partir de la demande et de l'historique, l'**agent** qui fait tourner la boucle perception, raisonnement, action avec ses garde-fous, et cinq demandes de clients avec la trace de chaque étape.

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


# ---------------------------------------------------------------------------- 4. quatre demandes, avec la trace de l'agent
demandes = [("lea", "Où en est ma commande A101 ?"),
            ("omar", "Mon article de la commande A102 est arrivé cassé, je veux un remboursement."),
            ("omar", "Le vase de la commande A103 est cassé, remboursez-moi."),
            ("ines", "Je voudrais changer l'adresse de livraison de A104."),
            ("lea", "Ma commande n'arrive pas !")]
agent = Agent(LLMSimule(p_erreur=0.0))
for client, tache in demandes:
    env = Environnement(client)
    resultat = agent.executer(tache, env)
    n = resultat["etapes"]
    print(f"\n« {tache} » ({client}) → {resultat['statut']} en {n} étape{'s' if n > 1 else ''}")
    for h in resultat["historique"]:
        a = h["action"]
        args = ", ".join(f"{k}={v}" for k, v in a["arguments"].items())
        print(f"   {a['pensee']:<38} {a['outil']}({args[:60]})")
    print(f"   réponse : {env.reponses[-1]}  | remboursements {env.remboursements}  | escalades {env.escalades}")
```

**Ce qu'il faut remarquer**

- L'environnement vérifie que la commande **appartient au client** connecté : l'agent ne peut pas consulter la commande d'un autre, quoi qu'il demande.
- Chaque décision du modèle contient une **pensée** (son raisonnement, utile pour les traces), un outil et des arguments, comme un bloc `tool_use` d'une vraie API.
- Les **garde-fous** sont dans le code de l'agent, pas dans le modèle : outil inconnu refusé, remboursement impossible sans avoir consulté la commande, montant limité au montant de la commande, remboursement au-delà de 100 € transformé en **escalade** vers un conseiller, double remboursement refusé.
- La boucle s'arrête sur la réponse finale ou au bout de `max_etapes` ; dans ce cas, la demande est escaladée plutôt que laissée sans réponse.
- Les cinq demandes empruntent des chemins différents (deux, trois ou une seule étape) : c'est le modèle qui décide du chemin, ce qui distingue l'agent d'un workflow.
- Pour la commande A103 (310 €), le modèle propose un remboursement, mais le garde-fou l'escalade : la décision sensible revient à un humain.
