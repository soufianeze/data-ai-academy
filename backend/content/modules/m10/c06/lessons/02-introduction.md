---
title: Introduction théorique
kind: theorie
duration: 35
---

## 1. Le squelette d'un serveur

```python
from typing import Literal
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("notes-de-frais")


@mcp.tool()
def lister_notes(statut: Literal["en attente", "validée", "refusée"] = "en attente") -> list[dict]:
    """Liste les notes de frais ayant un statut donné."""
    return [n for n in base.notes() if n["statut"] == statut]


@mcp.resource("frais://notes/{numero}")
def note(numero: str) -> str:
    return base.note(numero).to_json()


@mcp.prompt()
def verifier_note(numero: str) -> str:
    return f"Vérifie la note de frais {numero} : plafond, justificatifs, cohérence."


if __name__ == "__main__":
    mcp.run()                                       # stdio ; mcp.run(transport="streamable-http") pour un serveur distant
```

Le SDK fait le travail du protocole : initialisation, capacités, listes, sérialisation, erreurs. Vous écrivez des **fonctions métier typées**. La signature devient l'`inputSchema` (un `Literal` devient une énumération, une valeur par défaut rend le paramètre facultatif) et la docstring devient la description.

## 2. Bien déclarer : le modèle ne lit que la déclaration

Le modèle choisit un outil et remplit ses arguments **uniquement** d'après le nom, la description et le schéma :

- **Un nom verbe-objet** précis : `creer_note`, pas `note` ni `gestion`.
- **Une description qui dit quand l'utiliser** et ce qu'elle renvoie, en une ou deux phrases ; les détails d'implémentation restent hors de la description.
- **Des types contraints** : énumérations plutôt que texte libre, nombres plutôt que chaînes, listes typées.
- **Peu d'outils, bien découpés** : un outil par intention, pas un outil fourre-tout avec un paramètre `action`, ni vingt variantes.
- **Des annotations** : `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`. Ce sont des indications pour l'hôte (par exemple, demander une confirmation), pas des garanties.

## 3. Deux sortes d'erreurs

| Situation | Réponse | Pour qui |
|---|---|---|
| Message illisible, méthode inconnue, arguments non conformes au schéma | Erreur JSON-RPC (`-32700`, `-32601`, `-32602`) | Le client |
| Règle métier non respectée (montant négatif, note déjà validée) | Résultat avec `isError: true` et un message **actionnable** | Le modèle, qui peut corriger |
| Exception imprévue (bogue, base indisponible) | Résultat `isError: true` avec un message **générique** ; le détail va dans les journaux | Le modèle, sans fuite d'informations |

Avec le transport stdio, **stdout est réservé aux messages du protocole** : un simple `print` de débogage corrompt le flux. On journalise sur stderr (ou via les notifications de journal du protocole).

## 4. Tester

1. **Tests unitaires** des fonctions métier, comme n'importe quel code Python.
2. **Tests de protocole** avec un client en mémoire : le SDK permet de connecter une `ClientSession` directement au serveur, sans processus.
3. **Une suite de conformité** réutilisable : initialisation obligatoire, capacités cohérentes, descriptions présentes, arguments invalides rejetés, aucune fuite de détails internes.
4. **MCP Inspector** (`npx @modelcontextprotocol/inspector python serveur.py`) : une interface pour lister et appeler outils, ressources et prompts à la main.
5. **Un essai avec un vrai modèle** sur quelques demandes types : choisit-il le bon outil ? remplit-il bien les arguments ? Sinon, améliorez noms et descriptions.

## 5. Sécuriser

- **Ne jamais faire confiance aux arguments** : ils viennent d'un modèle, qui peut avoir lu une injection. Validez le schéma, puis les règles métier.
- **Confinement** : un serveur de fichiers résout les chemins (`..`) **avant** de vérifier qu'ils restent sous sa racine ; il refuse les chemins absolus et les fichiers cachés.
- **Moindre privilège** : un compte de base de données en lecture seule, des jetons d'API à portée minimale, aucune commande système arbitraire.
- **Limitation du débit** par client, et des délais d'expiration sur les appels externes.
- **Journaux** utiles (outil, durée, statut) mais sans secrets ni données personnelles inutiles.
- **Serveur distant** : HTTPS, authentification OAuth 2.1 ; le serveur **vérifie que le jeton lui est destiné** (audience) et ne le transmet jamais tel quel à une autre API. Vérifiez aussi l'en-tête `Origin` pour éviter les attaques par rebond DNS sur un serveur local.

## À retenir

- `FastMCP` transforme des fonctions typées et documentées en outils, ressources et prompts.
- Le modèle ne voit que la déclaration : noms verbe-objet, descriptions orientées usage, types contraints, annotations.
- Erreurs de protocole pour le client, erreurs métier actionnables pour le modèle, erreurs imprévues génériques ; rien sur stdout sauf le protocole.
- Tests unitaires, tests de protocole en mémoire, suite de conformité, Inspector, essai avec un modèle.
- Validation, confinement, moindre privilège, débit limité, journaux propres, authentification des serveurs distants.
