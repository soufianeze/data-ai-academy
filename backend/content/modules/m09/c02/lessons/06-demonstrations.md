---
title: Démonstrations pratiques
kind: demo
duration: 35
---

## Démonstration 1 : pagination par décalage ou par curseur

Un client parcourt la liste des documents page par page pendant que de nouveaux documents arrivent en tête de liste.

```python-run
import base64
import json

documents = [{"id": i, "titre": f"document {i}"} for i in range(1, 31)]       # du plus récent (30) au plus ancien
documents.sort(key=lambda d: -d["id"])


def page_offset(offset, limit=10):
    return documents[offset:offset + limit]


def page_curseur(curseur, limit=10):
    dernier_id = json.loads(base64.urlsafe_b64decode(curseur))["avant"] if curseur else float("inf")
    page = [d for d in documents if d["id"] < dernier_id][:limit]
    suivant = base64.urlsafe_b64encode(json.dumps({"avant": page[-1]["id"]}).encode()).decode() if page else None
    return page, suivant


def nouveaux_documents(n):
    for _ in range(n):
        documents.insert(0, {"id": documents[0]["id"] + 1, "titre": "nouveau"})


vus_offset = []
for numero in range(3):
    vus_offset += [d["id"] for d in page_offset(numero * 10)]
    nouveaux_documents(4)                                                       # 4 documents arrivent entre deux pages
print(f"Par décalage : {len(vus_offset)} lus, {len(vus_offset) - len(set(vus_offset))} doublons, "
      f"{len(set(range(1, 31)) - set(vus_offset))} documents d'origine jamais vus")

documents = [{"id": i, "titre": f"document {i}"} for i in range(30, 0, -1)]
vus, curseur = [], None
for numero in range(3):
    page, curseur = page_curseur(curseur)
    vus += [d["id"] for d in page]
    nouveaux_documents(4)
print(f"Par curseur  : {len(vus)} lus, {len(vus) - len(set(vus))} doublons, "
      f"{len(set(range(1, 31)) - set(vus))} documents d'origine jamais vus ; curseur final : {curseur}")
```

Avec le décalage, chaque insertion décale les pages : le client relit des documents déjà vus et en manque d'autres. Le curseur désigne une **position dans les données** (« les documents avant l'identifiant 11 »), pas un rang : il reste juste quand la liste change. Il est encodé pour rester **opaque** : le client le renvoie tel quel sans en dépendre.

## Démonstration 2 : la clé d'idempotence

Un client crée une commande de résumé ; la réponse se perd sur le réseau et le client réessaie.

```python-run
import uuid

taches, deja_traitees = {}, {}


def post_resume(corps, cle_idempotence=None):
    if cle_idempotence in deja_traitees:                         # la même clé : on renvoie la même réponse
        return deja_traitees[cle_idempotence]
    tache_id = f"tache-{len(taches) + 1}"
    taches[tache_id] = corps
    reponse = (202, {"tache": tache_id})
    if cle_idempotence:
        deja_traitees[cle_idempotence] = reponse
    return reponse


for _ in range(3):                                               # trois essais sans clé
    post_resume({"document": 42})
print(f"Sans clé : {len(taches)} tâches créées pour une seule demande")

taches.clear()
cle = str(uuid.uuid4())                                          # le client génère la clé une fois par demande
reponses = [post_resume({"document": 42}, cle) for _ in range(3)]
print(f"Avec clé : {len(taches)} tâche créée, réponses identiques : {len(set(map(str, reponses))) == 1}")
```

Sans clé, trois essais créent trois tâches, donc trois résumés facturés. Avec une clé générée **une fois par demande** et envoyée à chaque essai (en-tête `Idempotency-Key`), le serveur reconnaît la répétition et renvoie la réponse d'origine. En production, les clés sont stockées avec une durée de vie (24 h par exemple), et une même clé avec un corps différent est rejetée (409).

## Démonstration 3 : limiter le débit avec un seau à jetons

```python-run
class SeauAJetons:
    def __init__(self, capacite, recharge_par_s):
        self.capacite, self.recharge, self.jetons, self.dernier = capacite, recharge_par_s, capacite, 0.0

    def autoriser(self, instant):
        self.jetons = min(self.capacite, self.jetons + (instant - self.dernier) * self.recharge)
        self.dernier = instant
        if self.jetons >= 1:
            self.jetons -= 1
            return True, 0.0
        return False, round((1 - self.jetons) / self.recharge, 2)  # le Retry-After, en secondes


seau = SeauAJetons(capacite=5, recharge_par_s=1)
instants = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 1.2, 1.3, 3.0, 3.1, 3.2]
for t in instants:
    ok, attente = seau.autoriser(t)
    print(f"t={t:>4} s : {'200' if ok else f'429, Retry-After {attente} s'}")
```

Le seau autorise une **rafale** de 5 requêtes, puis une requête par seconde en régime établi. Une requête refusée reçoit 429 et l'en-tête `Retry-After`, qui dit au client quand réessayer. Pour une API qui appelle un LLM, on limite par clé ou par utilisateur, et souvent aussi en **jetons consommés**, pas seulement en nombre de requêtes.
