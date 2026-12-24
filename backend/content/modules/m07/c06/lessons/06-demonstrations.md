---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations chiffrées : le coût d'une consigne trop longue, le gain du vote majoritaire sur plusieurs réponses, et l'évaluation de deux versions d'un prompt sur des réponses enregistrées.

## Démonstration 1 : le prix d'une consigne bavarde

```python-run
prix_entree, prix_sortie = 3.0, 15.0                    # euros par million de jetons (tarif fictif)
volume_mensuel = 2_000_000                               # requêtes par mois

versions = {
    "consigne courte": {"systeme": 120, "exemples": 0, "message": 60, "sortie": 5},
    "consigne + 3 exemples": {"systeme": 120, "exemples": 180, "message": 60, "sortie": 5},
    "consigne longue + 10 exemples": {"systeme": 900, "exemples": 600, "message": 60, "sortie": 5},
    "consigne courte, réponse expliquée": {"systeme": 120, "exemples": 0, "message": 60, "sortie": 120},
}
for nom, v in versions.items():
    entree = v["systeme"] + v["exemples"] + v["message"]
    cout = volume_mensuel * (entree * prix_entree + v["sortie"] * prix_sortie) / 1e6
    print(f"{nom:<36} : {entree:>5} jetons d'entrée, {v['sortie']:>3} de sortie → {cout:>8,.0f} € par mois")
```

À fort volume, chaque jeton de consigne se paie des millions de fois : passer de 180 à 1 560 jetons d'entrée multiplie la facture par près de huit (de 1 230 € à 9 510 € par mois). Demander une **explication** en plus de l'étiquette coûte aussi cher, car les jetons de sortie sont cinq fois plus chers. Le cache de prompt des fournisseurs réduit fortement le coût d'une consigne fixe répétée : renseignez-vous sur ses conditions avant d'optimiser à la main.

**Défi** : à partir de quel volume mensuel la version à 10 exemples coûte-t-elle plus de 10 000 € ?

## Démonstration 2 : le vote majoritaire

Sur une question difficile, un modèle échantillonné à température élevée donne la bonne réponse avec une probabilité $p$. En l'interrogeant plusieurs fois et en gardant la réponse **la plus fréquente** (*self-consistency*), on augmente la fiabilité, au prix de plusieurs appels.

```python-run
import numpy as np
from collections import Counter

rng = np.random.default_rng(12)


def interroger(p_juste, n):                              # réponses simulées : juste ou l'une de 3 erreurs
    return ["juste" if rng.random() < p_juste else f"faux{rng.integers(3)}" for _ in range(n)]


for p in [0.4, 0.6, 0.8]:
    ligne = []
    for n in [1, 3, 5, 9]:
        votes = [Counter(interroger(p, n)).most_common(1)[0][0] == "juste" for _ in range(2000)]
        ligne.append(f"{n} appel(s) : {np.mean(votes):.0%}")
    print(f"p = {p} → " + " | ".join(ligne))
```

Quand le modèle a raison plus souvent qu'il ne choisit une erreur **donnée**, le vote améliore nettement la fiabilité : avec $p = 0{,}6$, neuf appels dépassent 90 % de réponses justes. Le coût est multiplié d'autant : on réserve cette technique aux décisions importantes. Elle suppose des erreurs **indépendantes et dispersées** ; si le modèle se trompe toujours de la même façon, voter n'aide pas.

**Défi** : simulez un modèle dont les erreurs se concentrent sur une seule mauvaise réponse. Le vote aide-t-il encore avec $p = 0{,}4$ ?

## Démonstration 3 : évaluer deux versions d'un prompt

Les réponses de deux versions d'un prompt de classification ont été enregistrées sur le même jeu de 12 messages étiquetés.

```python-run
attendu = ["carte", "virement", "credit", "carte", "autre", "virement", "credit", "carte", "autre", "virement", "carte", "credit"]
reponses = {
    "v1 (consigne seule)": ["Carte.", "virement", "crédit", "carte", "Je ne sais pas", "virement", "credit", "carte bancaire",
                            "autre", "Virement", "carte", "prêt"],
    "v2 (étiquettes imposées + exemples)": ["carte", "virement", "credit", "carte", "autre", "virement", "credit", "carte",
                                           "virement", "virement", "carte", "credit"],
}
etiquettes = {"carte", "virement", "credit", "autre"}


def normaliser(r):
    r = r.strip().lower().rstrip(".").replace("é", "e")
    return r if r in etiquettes else None


for version, rs in reponses.items():
    valides = [normaliser(r) for r in rs]
    taux_valide = sum(v is not None for v in valides) / len(rs)
    exactitude = sum(v == a for v, a in zip(valides, attendu)) / len(rs)
    erreurs = [(i, r) for i, (r, v, a) in enumerate(zip(rs, valides, attendu)) if v != a]
    print(f"{version:<36} : {taux_valide:.0%} de sorties valides, exactitude {exactitude:.0%}, erreurs {erreurs}")
```

La version 1 produit des réponses correctes sur le fond mais **hors format** (« carte bancaire », « prêt ») : elles comptent comme des erreurs, car le code ne peut pas les exploiter. La version 2 corrige le format ; il lui reste une erreur de fond (message 8), qui doit rejoindre le jeu de test. Sur 12 messages, une différence d'une ou deux réponses n'est pas significative : un vrai jeu d'évaluation compte des centaines d'exemples.

**Défi** : élargissez `normaliser` pour accepter « carte bancaire » et « prêt ». Est-ce une bonne idée, ou vaut-il mieux corriger le prompt ?
