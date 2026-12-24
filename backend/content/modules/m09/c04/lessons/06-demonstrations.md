---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : combien d'essais de réparation ?

Un modèle simulé produit une sortie invalide avec une certaine probabilité (texte autour du JSON, champ manquant, valeur hors liste). Quand on lui renvoie ses erreurs, il les corrige le plus souvent, mais pas toujours.

```python-run
import numpy as np

rng = np.random.default_rng(1)
n = 20_000
strategies = {                                         # probabilité d'invalidité au 1er essai, de correction après retour des erreurs
    "consignes seules": (0.12, 0.85),
    "consignes + exemple + préremplissage": (0.05, 0.85),
    "appel d'outil forcé": (0.015, 0.9),
}
cout_appel = 0.004
print(f"{'stratégie':<38} {'essais max':>10} {'valides':>8} {'à vérifier':>10} {'appels moyens':>14} {'coût / 1000':>11}")
for nom, (p_invalide, p_correction) in strategies.items():
    for essais_max in [1, 2, 3]:
        invalide = rng.random(n) < p_invalide
        appels = np.ones(n)
        for _ in range(essais_max - 1):
            appels += invalide
            invalide &= rng.random(n) >= p_correction
        print(f"{nom:<38} {essais_max:>10} {1 - invalide.mean():>8.2%} {invalide.mean():>10.2%} {appels.mean():>14.3f} "
              f"{appels.mean() * cout_appel * 1000:>9.2f} €")
```

Un seul essai de réparation suffit presque toujours : il fait passer les sorties valides de 88 % à environ 98 % avec les seules consignes, pour 12 % d'appels en plus. Le deuxième essai ne gagne plus qu'un point et demi (99,7 %). La meilleure stratégie reste de réduire les erreurs **à la source** (exemple, préremplissage, appel d'outil) : la réparation coûte des appels et de la latence.

## Démonstration 2 : un format valide n'est pas une réponse juste

```python-run
import numpy as np

rng = np.random.default_rng(7)
n = 5000
urgence_vraie = rng.choice([1, 2, 3, 4], n, p=[0.1, 0.25, 0.4, 0.25])
bruit = rng.choice([-1, 0, 1], n, p=[0.12, 0.76, 0.12])
urgence_modele = np.clip(urgence_vraie + bruit, 1, 4)               # toujours un entier entre 1 et 4 : le schéma est respecté
print(f"Sorties conformes au schéma : 100 % ; urgence exacte : {(urgence_modele == urgence_vraie).mean():.0%}")
for u in [1, 2, 3, 4]:
    masque = urgence_vraie == u
    print(f"  urgence réelle {u} : exacte dans {(urgence_modele[masque] == u).mean():.0%} des cas")
manques = ((urgence_vraie == 1) & (urgence_modele > 1)).sum()
print(f"Tickets bloquants sous-estimés : {manques} sur {(urgence_vraie == 1).sum()}")
```

Toutes les sorties respectent le schéma, mais l'urgence est fausse dans 20 % des cas, et 60 tickets bloquants sur 503 sont sous-estimés. La validation garantit que le code ne plantera pas ; seule l'**évaluation** sur un jeu annoté dit si le contenu est fiable. Pour les champs à fort enjeu, on ajoute des règles métier (un mot comme « bloqué » ou « production arrêtée » impose l'urgence 1) ou une vérification humaine.

## Démonstration 3 : où partent les sorties « à vérifier » ?

```python-run
import numpy as np

rng = np.random.default_rng(4)
jours, tickets_par_jour = 20, 1200
taux_a_verifier = 0.004                                              # après un essai de réparation
minutes_par_verification = 1.5
a_verifier = rng.binomial(tickets_par_jour, taux_a_verifier, jours)
print(f"Tickets à vérifier par jour : moyenne {a_verifier.mean():.1f}, maximum {a_verifier.max()}")
print(f"Charge humaine : {a_verifier.mean() * minutes_par_verification:.0f} minutes par jour en moyenne")
pic = a_verifier.copy()
pic[12:] = rng.binomial(tickets_par_jour, 0.03, jours - 12)              # à partir du jour 13, le fournisseur change de modèle
seuil = 3 * taux_a_verifier * tickets_par_jour
alerte = next((j + 1 for j, v in enumerate(pic) if v > seuil), None)
print(f"Après le changement de modèle : alerte le jour {alerte} ({pic[alerte - 1]} tickets à vérifier, seuil {seuil:.0f})")
```

Le repli explicite crée une petite file de vérification humaine, à dimensionner : environ 6 tickets et 9 minutes par jour ici. Surtout, le **taux de replis** est un excellent signal de supervision : quand il triple, le prompt, le modèle ou les données d'entrée ont changé, et l'alerte se déclenche le jour même (chapitre 6).
