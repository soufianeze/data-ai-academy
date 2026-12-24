---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un service d'intégration LLM complet, tel qu'on le placerait derrière les routes d'une API : une interface de client (ici un client factice déterministe), un registre de prompts versionnés avec leurs paramètres, un comptage des jetons et des coûts, un budget quotidien par utilisateur, une journalisation de chaque appel, et une version en flux (SSE).

```python-run
import hashlib
import json
import re
import string
from dataclasses import dataclass, field

PRIX = {"petit": (0.8, 4.0), "grand": (3.0, 15.0)}                         # 1. euros par million de jetons (fictifs)


def compter_jetons(texte):                                                  # 2. estimation : ~1,3 jeton par mot
    return max(1, round(len(texte.split()) * 1.3))


@dataclass
class Reponse:
    texte: str
    jetons_entree: int
    jetons_sortie: int


class ClientFactice:                                                        # 3. même interface qu'un vrai client
    def _repondre(self, systeme, message):
        if "résume" in systeme.lower():
            return message.split(". ")[0].removeprefix("Texte : ") + "."
        etiquettes = re.search(r"parmi : ([\w, ]+)", systeme)
        etiquettes = [e.strip() for e in etiquettes.group(1).split(",")] if etiquettes else ["inconnu"]
        mots = {m[:5] for m in re.findall(r"\w{4,}", message.lower())}
        exemples = re.findall(r"« (.+?) » → (\w+)", systeme)
        score = lambda e: sum(len(mots & {m[:5] for m in re.findall(r"\w{4,}", x.lower())}) for x, et in exemples if et == e)
        return max(etiquettes, key=score)

    def generer(self, systeme, message, max_tokens):
        texte = " ".join(self._repondre(systeme, message).split()[:max_tokens])  # le plafond coupe la sortie
        return Reponse(texte, compter_jetons(systeme + " " + message), compter_jetons(texte))

    def generer_flux(self, systeme, message, max_tokens):
        reponse = self.generer(systeme, message, max_tokens)
        for mot in reponse.texte.split():
            yield mot + " "
        yield reponse                                                       # le dernier élément porte l'usage


REGISTRE = {                                                                # 4. les prompts et leurs paramètres
    ("classer_ticket", 3): {"modele": "petit", "max_tokens": 5, "systeme":
        "Classe ce ticket parmi : materiel, logiciel, acces, reseau. Réponds uniquement par l'étiquette.\n"
        "Exemples : « écran noir » → materiel ; « connexion VPN impossible » → reseau ; « mot de passe oublié » → acces ;"
        " « Excel plante » → logiciel", "utilisateur": "Ticket : {ticket}"},
    ("resumer", 1): {"modele": "grand", "max_tokens": 60, "systeme": "Résume le texte en une phrase.", "utilisateur": "Texte : {texte}"},
}


@dataclass
class ServiceLLM:
    client: object
    budget_jour: int = 2000                                                 # 5. jetons par utilisateur et par jour
    consommation: dict = field(default_factory=dict)
    journal: list = field(default_factory=list)

    def _preparer(self, identifiant, utilisateur, variables):
        version = max(v for i, v in REGISTRE if i == identifiant)
        p = REGISTRE[(identifiant, version)]
        manquantes = {n for _, n, _, _ in string.Formatter().parse(p["utilisateur"]) if n} - set(variables)
        if manquantes:
            raise ValueError(f"variables manquantes : {sorted(manquantes)}")
        message = p["utilisateur"].format(**variables)
        estimation = compter_jetons(p["systeme"] + " " + message) + p["max_tokens"]
        if self.consommation.get(utilisateur, 0) + estimation > self.budget_jour:   # 6. refuser avant de payer
            raise PermissionError(f"budget quotidien atteint pour {utilisateur}")
        return version, p, message

    def _enregistrer(self, identifiant, version, p, utilisateur, reponse):
        pe, ps = PRIX[p["modele"]]
        cout = (reponse.jetons_entree * pe + reponse.jetons_sortie * ps) / 1e6
        self.consommation[utilisateur] = self.consommation.get(utilisateur, 0) + reponse.jetons_entree + reponse.jetons_sortie
        empreinte = hashlib.sha256(p["systeme"].encode()).hexdigest()[:8]
        self.journal.append({"prompt": f"{identifiant}@v{version}", "empreinte": empreinte, "modele": p["modele"],
                             "utilisateur": utilisateur, "entree": reponse.jetons_entree, "sortie": reponse.jetons_sortie,
                             "cout": round(cout, 6)})                       # 7. une ligne de journal par appel

    def appeler(self, identifiant, utilisateur, **variables):
        version, p, message = self._preparer(identifiant, utilisateur, variables)
        reponse = self.client.generer(p["systeme"], message, p["max_tokens"])
        self._enregistrer(identifiant, version, p, utilisateur, reponse)
        return reponse.texte

    def flux_sse(self, identifiant, utilisateur, **variables):              # 8. la même chose, en Server-Sent Events
        version, p, message = self._preparer(identifiant, utilisateur, variables)
        for morceau in self.client.generer_flux(p["systeme"], message, p["max_tokens"]):
            if isinstance(morceau, Reponse):
                self._enregistrer(identifiant, version, p, utilisateur, morceau)
                yield "data: [FIN]\n\n"
            else:
                yield f"data: {json.dumps({'texte': morceau}, ensure_ascii=False)}\n\n"


service = ServiceLLM(ClientFactice(), budget_jour=300)
print(service.appeler("classer_ticket", "alice", ticket="Mon écran reste noir"))
print(service.appeler("classer_ticket", "alice", ticket="Excel plante à l'ouverture"))
texte = ("Le télétravail est ouvert à tous les salariés après la période d'essai. Il est limité à deux jours par semaine. "
         "Une indemnité de 2,50 euros est versée par jour.")
evenements = list(service.flux_sse("resumer", "bob", texte=texte))
print(f"{len(evenements)} événements SSE, premier : {evenements[0]!r}, dernier : {evenements[-1]!r}")
for _ in range(10):
    try:
        service.appeler("resumer", "alice", texte=texte)
    except PermissionError as e:
        print("Refusé :", e)
        break
print(f"\n{'prompt':<18} {'empreinte':<9} {'modèle':<6} {'util.':<6} {'entrée':>6} {'sortie':>6} {'coût (€)':>9}")
for j in service.journal:
    print(f"{j['prompt']:<18} {j['empreinte']:<9} {j['modele']:<6} {j['utilisateur']:<6} {j['entree']:>6} {j['sortie']:>6} {j['cout']:>9.6f}")
print("Consommation du jour :", service.consommation)
```

**Ce qu'il faut remarquer**

- Le service ne connaît le client que par deux méthodes, `generer` et `generer_flux` : remplacer `ClientFactice` par un client Anthropic ne change rien d'autre.
- Le **budget** est vérifié **avant** l'appel, à partir d'une estimation (entrée plus plafond de sortie) : on refuse une requête plutôt que de dépasser le budget et de s'en apercevoir après coup.
- Chaque ligne du **journal** porte la version et l'empreinte du prompt, le modèle, l'utilisateur et les jetons : on peut répondre à « combien coûte la fonction résumé ? » ou « quelle version a produit cette réponse ? ».
- En flux, l'usage n'est connu qu'à la **fin** : le service l'enregistre sur le dernier élément, puis envoie l'événement `[FIN]`.
- Le plafond `max_tokens` est un vrai contrôle : un prompt de classification à 5 jetons ne peut pas produire un paragraphe coûteux, même si le modèle « dérape ».
