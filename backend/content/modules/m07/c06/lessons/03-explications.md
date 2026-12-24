---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Construire un prompt few-shot par programme

```python-run
SYSTEME = ("Tu classes les messages des clients d'une banque. Réponds uniquement par une étiquette parmi : "
           "carte, virement, credit, autre.")
EXEMPLES = [
    ("Ma carte est bloquée depuis ce matin.", "carte"),
    ("Le virement vers mon fils n'est pas arrivé.", "virement"),
    ("Quel taux pour un prêt immobilier sur 20 ans ?", "credit"),
]


def construire_messages(message_client):
    messages = []
    for texte, etiquette in EXEMPLES:                          # les exemples deviennent des tours de conversation
        messages.append({"role": "user", "content": f"<message>{texte}</message>"})
        messages.append({"role": "assistant", "content": etiquette})
    messages.append({"role": "user", "content": f"<message>{message_client}</message>"})
    return {"system": SYSTEME, "messages": messages, "max_tokens": 5, "temperature": 0}


requete = construire_messages("Je n'arrive pas à payer en ligne avec ma CB.")
for m in requete["messages"]:
    print(f"{m['role']:>9} : {m['content']}")
caracteres = len(requete["system"]) + sum(len(m["content"]) for m in requete["messages"])
print(f"Environ {caracteres / 3.5:.0f} jetons d'entrée, {requete['max_tokens']} jetons de sortie au plus")
```

Les exemples sont présentés comme de vrais échanges : le modèle voit le format attendu et le reproduit. Le message du client est **délimité** par des balises, ce qui sépare clairement la donnée des consignes. `max_tokens` à 5 suffit pour une étiquette et plafonne le coût.

## Réessayer avec une attente exponentielle

```python-run
import random


class ErreurTemporaire(Exception):
    pass


class API:                                                     # une API simulée qui échoue trois fois puis répond
    def __init__(self, echecs):
        self.echecs = echecs

    def appeler(self):
        if self.echecs > 0:
            self.echecs -= 1
            raise ErreurTemporaire("429 : trop de requêtes")
        return "réponse"


def avec_reessais(fonction, essais_max=5, base=1.0, plafond=30.0, graine=0):
    aleatoire = random.Random(graine)
    attentes = []
    for essai in range(essais_max):
        try:
            return fonction(), attentes
        except ErreurTemporaire:
            if essai == essais_max - 1:
                raise
            attente = min(plafond, base * 2 ** essai) * (0.5 + aleatoire.random() / 2)   # gigue
            attentes.append(round(attente, 2))                 # en production : time.sleep(attente)


resultat, attentes = avec_reessais(API(echecs=3).appeler)
print(f"Résultat : {resultat} après des attentes de {attentes} secondes")
try:
    avec_reessais(API(echecs=10).appeler)
except ErreurTemporaire as e:
    print("Abandon après 5 essais :", e)
```

L'attente de base double à chaque échec (1, 2, puis 4 secondes) et la gigue en retire une part aléatoire : ici 0,92, 1,76 et 2,84 secondes. Après le nombre maximal d'essais, l'erreur est **remontée** : mieux vaut un échec visible qu'une attente infinie. Seules les erreurs temporaires sont réessayées : une requête invalide (400) échouerait de la même façon.

## Valider une sortie JSON

```python-run
import json

ATTENDU = {"categorie": {"carte", "virement", "credit", "autre"}, "urgence": {"basse", "moyenne", "haute"}}


def analyser(texte):
    debut, fin = texte.find("{"), texte.rfind("}")
    if debut == -1 or fin == -1:
        return None, "pas de JSON"
    try:
        donnees = json.loads(texte[debut:fin + 1])
    except json.JSONDecodeError:
        return None, "JSON invalide"
    for champ, valeurs in ATTENDU.items():
        if donnees.get(champ) not in valeurs:
            return None, f"champ {champ} absent ou hors liste"
    return donnees, "ok"


sorties = [
    '{"categorie": "carte", "urgence": "haute"}',
    'Voici la réponse : {"categorie": "virement", "urgence": "basse"} J\'espère que cela aide.',
    '{"categorie": "assurance", "urgence": "haute"}',
    '{"categorie": "carte", "urgence": haute}',
    "Je pense qu'il s'agit d'un problème de carte.",
]
for s in sorties:
    print(analyser(s))
```

Même avec une consigne de format, une réponse peut contenir du texte autour du JSON, une valeur hors liste ou une syntaxe invalide. Le code doit **toujours** valider et prévoir un repli : réessayer une fois en rappelant le format, ou envoyer le cas à un humain. Les sorties structurées imposées par l'API (chapitre 4 du module 9) réduisent fortement ces erreurs.

## Le code réel, en flux

```python
import anthropic

client = anthropic.Anthropic(max_retries=4, timeout=30.0)
with client.messages.stream(
    model="claude-sonnet-5-5",
    max_tokens=400,
    messages=[{"role": "user", "content": "Explique en trois phrases ce qu'est un prêt à taux fixe."}],
) as flux:
    for morceau in flux.text_stream:
        print(morceau, end="", flush=True)
```
