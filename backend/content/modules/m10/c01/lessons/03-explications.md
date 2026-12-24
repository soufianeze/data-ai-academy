---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : les erreurs composées

```python-run
for fiabilite in [0.99, 0.95, 0.90]:
    ligne = "  ".join(f"{n:>2} étapes : {fiabilite ** n:5.1%}" for n in [1, 3, 5, 10, 20])
    print(f"Fiabilité par étape {fiabilite:.0%} → {ligne}")
```

La probabilité de réussir toute la tâche est le produit des fiabilités de chaque étape. Même un modèle fiable à 95 % par étape échoue plus d'une fois sur trois sur une tâche de dix étapes. D'où deux principes : **raccourcir** les chaînes d'actions quand c'est possible, et **vérifier** les étapes critiques (garde-fous, validation, observation du résultat) pour rattraper les erreurs au lieu de les propager.

## Exemple 2 : le coût d'une boucle d'agent

```python-run
systeme, outils, question = 800, 1200, 60                          # jetons du prompt système, des déclarations, de la question
par_etape_sortie, par_observation = 150, 400                       # ce que chaque étape ajoute à l'historique
for etapes in [1, 3, 5, 10, 20]:
    entree = sum(systeme + outils + question + k * (par_etape_sortie + par_observation) for k in range(etapes))
    sortie = etapes * par_etape_sortie
    cout = entree * 3 / 1e6 + sortie * 15 / 1e6                     # tarif illustratif : 3 € et 15 € le million de jetons
    print(f"{etapes:>2} étapes : {entree:>7} jetons d'entrée, {sortie:>5} de sortie, {cout * 100:5.2f} centimes")
```

À chaque étape, le modèle relit **tout** l'historique : le nombre de jetons d'entrée croît comme le carré du nombre d'étapes. Une tâche de 20 étapes coûte ici près de 60 fois une tâche d'une étape. La mise en cache du préfixe (module 9, chapitre 3), le résumé de l'historique (chapitre 2) et un nombre maximal d'étapes maîtrisent ce coût.

## Exemple 3 : un routeur devant des workflows et un agent

```python-run
import re

def router(demande):
    d = demande.lower()
    if not re.search(r"\b[a-z]\d{3}\b", d):
        return "demander le numéro de commande"                    # aucune étape à automatiser
    if re.search(r"où en est|suivi|arrive", d):
        return "workflow suivi : consulter commande → suivi colis → réponse"
    if re.search(r"rembours|cassé|abîmé", d):
        return "workflow remboursement : consulter → contrôles → rembourser ou escalader → réponse"
    return "agent généraliste (avec garde-fous et escalade)"


for d in ["Où en est la commande A101 ?", "Article cassé dans A102, remboursez-moi", "Bonjour !",
          "A104 : je pars en vacances, pouvez-vous livrer chez ma voisine et décaler la date ?"]:
    print(f"{d:<80} → {router(d)}")
```

Les demandes fréquentes et bien comprises passent par des **workflows** : chemins fixes, testés, peu coûteux. Seules les demandes ouvertes sont confiées à l'**agent**. En production, le routeur est souvent lui-même un appel au modèle avec une sortie structurée (module 9, chapitre 4), et l'on suit la part de demandes envoyées à chaque branche.
