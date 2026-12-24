---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Appeler un LLM depuis une API

```python
import os
import anthropic

client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])     # la clé vient de l'environnement
reponse = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=400,                                                        # plafond de sortie : latence et coût bornés
    temperature=0,                                                         # reproductible pour une classification
    system="Tu classes des tickets de support. Réponds uniquement par l'étiquette.",
    messages=[{"role": "user", "content": "Ticket : mon écran reste noir au démarrage"}],
)
print(reponse.content[0].text, reponse.usage.input_tokens, reponse.usage.output_tokens)
```

Trois règles :

- La clé d'API reste **côté serveur**, dans une variable d'environnement ou un coffre ; l'interface n'appelle jamais le fournisseur directement.
- On fixe **toujours** `max_tokens` (et un délai d'expiration, chapitre 6).
- On lit l'objet `usage` : le nombre réel de jetons, base du suivi des coûts.

## 2. Une couche d'abstraction

Le reste de l'application ne doit pas dépendre du SDK d'un fournisseur.

```python
from typing import Iterator, Protocol


class ClientLLM(Protocol):
    def generer(self, systeme: str, messages: list[dict], max_tokens: int, temperature: float) -> "Reponse": ...
    def generer_flux(self, systeme: str, messages: list[dict], max_tokens: int) -> Iterator[str]: ...


class ClientAnthropic:                      # l'implémentation réelle
    ...


class ClientFactice:                        # pour les tests : réponses déterministes, aucun coût, aucun réseau
    ...
```

Avantages : changer de fournisseur ou de modèle sans toucher aux routes, **tester** l'application avec un client factice, centraliser la journalisation, les reprises et le comptage des jetons.

## 3. Les prompts sont du code

Un prompt modifié change le comportement de l'application autant qu'une ligne de code. On les gère donc comme du code :

```yaml
# prompts/classer_ticket/v3.yaml
id: classer_ticket
version: 3
modele: claude-sonnet-5-5
temperature: 0
max_tokens: 10
variables: [ticket]
systeme: |
  Tu classes des tickets de support informatique.
  Étiquettes possibles : materiel, logiciel, acces, reseau.
  Réponds uniquement par l'étiquette, en minuscules.
  Exemples :
  - « l'imprimante fait un bruit » → materiel
  - « je n'arrive pas à me connecter au VPN » → reseau
utilisateur: "Ticket : {ticket}"
```

- Des **fichiers versionnés** dans le dépôt (Git), relus en revue de code.
- Une **version** explicite, et une **empreinte** (hash) du contenu pour détecter une modification sans changement de version.
- Les **paramètres** d'appel (modèle, température, plafond) avec le prompt : ils font partie du comportement.
- Le numéro de version **journalisé** avec chaque appel : en cas de problème, on sait quel prompt a produit quelle réponse.

## 4. Tester ses prompts

| Test | Ce qu'il vérifie | Quand |
|---|---|---|
| Rendu | Toutes les variables sont fournies, le gabarit se remplit | À chaque commit, sans appel au modèle |
| Format | La sortie respecte le format attendu (étiquette autorisée, JSON valide) | Sur le jeu d'évaluation |
| Qualité | Exactitude, fidélité, refus (module 8, chapitre 6) | Avant chaque nouvelle version |
| Non-régression | La nouvelle version ne casse pas ce que l'ancienne réussissait | Avant le déploiement |

Une nouvelle version n'est déployée que si elle fait **au moins aussi bien** que l'actuelle sur le jeu d'évaluation, catégorie par catégorie.

## 5. Le streaming

Le modèle produit sa réponse jeton par jeton. Le streaming transmet chaque morceau dès qu'il est prêt : le **temps jusqu'au premier jeton** devient la latence perçue.

```python
from fastapi.responses import StreamingResponse


@app.post("/v1/assistant/flux")
async def flux(question: Question):
    async def evenements():
        async with client_async.messages.stream(model="claude-sonnet-5-5", max_tokens=600,
                                                messages=[{"role": "user", "content": question.texte}]) as stream:
            async for morceau in stream.text_stream:
                yield f"data: {json.dumps({'texte': morceau})}\n\n"            # format Server-Sent Events
        yield "data: [FIN]\n\n"
    return StreamingResponse(evenements(), media_type="text/event-stream")
```

Le format **Server-Sent Events** (SSE) : des lignes `data: ...` séparées par une ligne vide, lues côté navigateur avec `EventSource` ou `fetch`. Points d'attention : les contrôles sur la réponse complète (citations, filtres) se font à la fin ; une erreur au milieu du flux doit être signalée par un événement dédié ; le comptage des jetons se fait sur l'événement final.

## 6. Maîtriser les coûts

- **Mesurer** : jetons d'entrée et de sortie par appel, par route, par utilisateur, par version de prompt.
- **Plafonner** : `max_tokens`, longueur de l'historique conservé, nombre de passages RAG.
- **Budgets** : quotas de jetons par utilisateur ou par client, alertes.
- **Cache** : des réponses identiques, et la mise en cache du préfixe du prompt proposée par certains fournisseurs (le prompt système et les documents stables sont facturés moins cher quand ils sont réutilisés).
- **Choisir le modèle** par tâche : un petit modèle pour classer, un grand pour rédiger (chapitre 1).

## À retenir

- Le client LLM est caché derrière une interface ; un client factice sert aux tests.
- Les prompts sont des fichiers versionnés, avec leurs paramètres, leur empreinte et leurs tests.
- Une nouvelle version de prompt se déploie seulement si elle ne régresse pas.
- Le streaming réduit la latence perçue ; il se transmet en SSE.
- Mesurer les jetons, plafonner, budgéter, mettre en cache, choisir le bon modèle.
