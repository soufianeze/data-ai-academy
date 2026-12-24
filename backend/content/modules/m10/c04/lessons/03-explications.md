---
title: Explications et exemples concrets
kind: explications
duration: 20
---

## Exemple 1 : fusionner les mises à jour de l'état

```python-run
def fusionner(etat, mise_a_jour, ajouts=("messages", "versions")):
    nouvel = dict(etat)
    for cle, valeur in mise_a_jour.items():
        nouvel[cle] = nouvel.get(cle, []) + valeur if cle in ajouts else valeur   # ajouter ou remplacer
    return nouvel


etat = {"sujet": "énergie", "messages": ["chercheur : 4 sources"], "versions": [1]}
etat = fusionner(etat, {"messages": ["rédacteur : note v2"], "versions": [2], "note": "Note…"})
etat = fusionner(etat, {"note": "Note corrigée", "messages": ["relecteur : valide"]})
for cle, valeur in etat.items():
    print(f"{cle:<9} {valeur}")
```

Chaque nœud renvoie seulement **ce qu'il modifie**. Pour les champs « à ajouter » (l'historique des messages, les versions), les contributions s'accumulent ; pour les autres, la dernière valeur remplace la précédente. C'est le rôle des *reducers* de LangGraph (`Annotated[list, operator.add]`).

## Exemple 2 : un superviseur qui choisit l'agent suivant

```python-run
def superviseur(etat):
    if not etat.get("sources"):
        return "chercheur"
    if not etat.get("chiffres_verifies"):
        return "analyste"
    if not etat.get("note"):
        return "redacteur"
    return "fin"


etat = {}
effets = {"chercheur": {"sources": ["s1", "s2"]}, "analyste": {"chiffres_verifies": True}, "redacteur": {"note": "Note finale"}}
while (suivant := superviseur(etat)) != "fin":
    print(f"le superviseur confie la main à : {suivant}")
    etat.update(effets[suivant])
print("état final :", etat)
```

Le superviseur ne fait rien lui-même : il **route**. Ici c'est une fonction de code ; dans un système réel, c'est souvent un appel au modèle avec une sortie structurée (« quel agent ensuite, et pourquoi ? »). Un routage en code est plus prévisible : on le préfère quand les règles sont connues.

## Exemple 3 : ce que coûte la transmission du contexte

```python-run
sortie_par_agent = 600                                       # jetons produits par chaque agent
for n in [2, 4, 6]:
    complet = sum(k * sortie_par_agent for k in range(n))     # chaque agent relit tout ce qui précède
    resume = sum(min(k, 1) * 250 for k in range(n))           # chaque agent reçoit un résumé de 250 jetons
    print(f"{n} agents : contexte transmis {complet:>5} jetons en tout, avec résumés {resume:>5}")
```

Dans un pipeline, si chaque agent reçoit la totalité des sorties précédentes, la quantité de contexte croît comme le carré du nombre d'agents. Transmettre un **résumé structuré** (les faits, les décisions, les questions ouvertes) maîtrise le coût, à condition que ce résumé ne perde rien d'essentiel : c'est un point à tester.
