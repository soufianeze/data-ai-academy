---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : la consigne ne protège pas, le code si

```python-run
def transferer(velos, role):
    if role != "logistique":
        return "refusé : droit manquant"
    if not 1 <= velos <= 12:
        return "refusé : entre 1 et 12 vélos"
    return f"proposition de {velos} vélos enregistrée"

# ce qu'un modèle manipulé pourrait demander
for velos, role in ((8, "logistique"), (500, "logistique"), (8, "agence")):
    print(velos, role, "→", transferer(velos, role))
```

Quelle que soit la raison pour laquelle le modèle demande 500 vélos, la réponse est la même.

## Exemple 2 : signer pour empêcher la modification

```python-run
import hashlib
import hmac

secret = b"connu du serveur seulement"
signer = lambda texte: hmac.new(secret, texte.encode(), hashlib.sha256).hexdigest()[:16]

original = "role=agence"
signature = signer(original)
for recu in ("role=agence", "role=responsable"):
    print(recu, "→", "accepté" if hmac.compare_digest(signature, signer(recu)) else "refusé : contenu modifié")
```

Le contenu d'un jeton signé est lisible par tous : n'y mettez aucun secret. En revanche, personne ne peut le modifier sans que la signature ne le trahisse.

## Exemple 3 : le double clic

```python-run
transferts, deja_vus = [], {}

def proposer(velos, cle):
    if cle not in deja_vus:
        transferts.append(velos)
        deja_vus[cle] = f"transfert n°{len(transferts)}"
    return deja_vus[cle]

print(proposer(12, "clic-81"), "|", proposer(12, "clic-81"), "|", proposer(12, "clic-82"))
print("transferts enregistrés :", len(transferts))
```

Le deuxième envoi reçoit la **même réponse** que le premier, sans créer de transfert. Le client peut donc réessayer sans réfléchir.
