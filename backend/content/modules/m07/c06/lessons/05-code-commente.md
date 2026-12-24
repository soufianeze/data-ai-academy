---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un client de LLM prêt pour la production, testé **sans réseau** grâce à un transport simulé : réessais avec attente exponentielle, erreurs non réessayables, comptage des jetons et du coût, cache des réponses identiques. Pour passer à une vraie API, il suffit de remplacer le transport.

```python-run
import hashlib
import json
import random


class ErreurAPI(Exception):
    def __init__(self, statut, message):
        super().__init__(f"{statut} : {message}")
        self.statut = statut


class TransportSimule:                                           # 1. imite une API : réponses, usage, pannes
    def __init__(self, taux_panne=0.3, graine=1):
        self.aleatoire = random.Random(graine)
        self.taux_panne = taux_panne
        self.appels = 0

    def envoyer(self, requete):
        self.appels += 1
        if self.aleatoire.random() < self.taux_panne:
            raise ErreurAPI(self.aleatoire.choice([429, 503]), "service indisponible")
        texte = requete["messages"][-1]["content"].lower()
        if len(texte) > 2000:
            raise ErreurAPI(400, "requête trop longue")
        etiquette = "carte" if "carte" in texte or "cb" in texte else "virement" if "virement" in texte else "autre"
        return {"texte": etiquette, "usage": {"entree": len(json.dumps(requete)) // 4, "sortie": 2}}


class ClientLLM:
    REESSAYABLES = {429, 500, 503, 529}

    def __init__(self, transport, modele, prix_entree, prix_sortie, essais_max=4, base=0.5):
        self.transport, self.modele = transport, modele
        self.prix = (prix_entree, prix_sortie)                       # euros par million de jetons
        self.essais_max, self.base = essais_max, base
        self.cache = {}
        self.journal = {"appels": 0, "reessais": 0, "cache": 0, "jetons_entree": 0, "jetons_sortie": 0, "attente_s": 0.0}

    def _cle(self, requete):                                         # 2. même requête → même clé de cache
        return hashlib.sha256(json.dumps(requete, sort_keys=True).encode()).hexdigest()

    def completer(self, systeme, message, max_tokens=50):
        requete = {"model": self.modele, "system": systeme, "max_tokens": max_tokens, "temperature": 0,
                   "messages": [{"role": "user", "content": message}]}
        cle = self._cle(requete)
        if cle in self.cache:                                        # 3. réutilisable car température 0
            self.journal["cache"] += 1
            return self.cache[cle]
        for essai in range(self.essais_max):
            try:
                self.journal["appels"] += 1
                reponse = self.transport.envoyer(requete)
                break
            except ErreurAPI as e:
                if e.statut not in self.REESSAYABLES or essai == self.essais_max - 1:
                    raise                                            # 4. erreur définitive : on remonte
                self.journal["reessais"] += 1
                self.journal["attente_s"] += self.base * 2 ** essai  # en production : time.sleep(...)
        self.journal["jetons_entree"] += reponse["usage"]["entree"]  # 5. comptabilité
        self.journal["jetons_sortie"] += reponse["usage"]["sortie"]
        self.cache[cle] = reponse["texte"]
        return reponse["texte"]

    def cout(self):
        return (self.journal["jetons_entree"] * self.prix[0] + self.journal["jetons_sortie"] * self.prix[1]) / 1e6


systeme = "Classe le message parmi : carte, virement, autre. Réponds par l'étiquette seule."
messages = ["Ma carte est bloquée", "Virement non reçu", "Ma CB est refusée", "Ouvrir un livret", "Ma carte est bloquée"] * 20
client = ClientLLM(TransportSimule(), modele="modele-simule", prix_entree=3.0, prix_sortie=15.0)
etiquettes = [client.completer(systeme, m) for m in messages]
print("Premières étiquettes :", etiquettes[:5])
print("Journal :", client.journal)
print(f"Coût : {client.cout():.6f} €")

try:
    client.completer(systeme, "x" * 3000)
except ErreurAPI as e:
    print("Erreur non réessayée :", e)
```

**Ce qu'il faut remarquer**

- Le **transport** est injecté : en test, un simulateur ; en production, une petite classe qui appelle le SDK du fournisseur. Le reste du code ne change pas, et les tests ne coûtent rien.
- Sur 100 messages, seuls 4 sont distincts : le **cache** évite 96 appels. Il n'est valable qu'à température 0, quand la même requête doit donner la même réponse.
- Les pannes simulées (30 % de probabilité par appel ; ici 4 échecs sur 8 appels) sont absorbées par les **réessais** ; le journal compte les tentatives et le temps d'attente cumulé, utiles pour la supervision.
- L'erreur 400 n'est **pas** réessayée : elle remonte immédiatement.
- Le coût est calculé à partir de l'**usage** renvoyé par l'API, jamais estimé après coup.

La classe de transport réelle tient en quelques lignes :

```python
import anthropic


class TransportAnthropic:
    def __init__(self):
        self.client = anthropic.Anthropic(max_retries=0)      # les réessais sont gérés par ClientLLM

    def envoyer(self, requete):
        try:
            r = self.client.messages.create(**requete)
        except anthropic.APIStatusError as e:
            raise ErreurAPI(e.status_code, str(e)) from e
        return {"texte": r.content[0].text, "usage": {"entree": r.usage.input_tokens, "sortie": r.usage.output_tokens}}
```
