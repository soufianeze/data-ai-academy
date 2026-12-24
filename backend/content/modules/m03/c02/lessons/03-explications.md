---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée par un calcul exact **et** une simulation. Exécutez les blocs, puis modifiez les paramètres.

## Vérifier un calcul par simulation

La méthode de **Monte-Carlo** estime une probabilité en répétant l'expérience un grand nombre de fois et en comptant la fréquence de l'événement.

```python-run
import numpy as np

rng = np.random.default_rng(0)
n = 100_000
des = rng.integers(1, 7, size=(n, 2))                     # deux dés, n fois
somme = des.sum(axis=1)
print(f"P(somme = 7) simulée : {np.mean(somme == 7):.4f} | exacte : {6 / 36:.4f}")
print(f"P(au moins un 6) simulée : {np.mean((des == 6).any(axis=1)):.4f} | exacte : {1 - (5 / 6) ** 2:.4f}")
```

L'erreur d'une estimation de Monte-Carlo diminue comme $1/\sqrt{n}$ : il faut 100 fois plus de tirages pour gagner un chiffre de précision.

## « Au moins un » : passer par le complémentaire

Quelle est la probabilité qu'au moins un serveur sur 20 tombe en panne dans le mois, si chacun a 2 % de risque, indépendamment des autres ?

```python-run
p_panne = 0.02
for n_serveurs in [1, 5, 20, 50, 100]:
    p_au_moins_une = 1 - (1 - p_panne) ** n_serveurs
    print(f"{n_serveurs:>3} serveurs : P(au moins une panne) = {p_au_moins_une:.1%}")
```

Calculer directement « au moins un » demanderait d'additionner de nombreux cas ; son complémentaire, « aucun », est un simple produit grâce à l'indépendance.

## Le problème des anniversaires

```python-run
import math

def p_anniversaire_commun(n):
    p_tous_differents = math.prod((365 - i) / 365 for i in range(n))
    return 1 - p_tous_differents

for n in [10, 23, 30, 50, 70]:
    print(f"{n} personnes : {p_anniversaire_commun(n):.1%}")
```

Avec seulement 23 personnes, la probabilité que deux d'entre elles partagent leur anniversaire dépasse 50 %. Ce résultat contre-intuitif explique les **collisions** de fonctions de hachage et pourquoi des identifiants « aléatoires » trop courts finissent par se répéter.

## La loi de probabilité totale sur un cas métier

Un site reçoit 60 % de visiteurs depuis le mobile, 40 % depuis un ordinateur. Le taux de conversion est de 2 % sur mobile et 5 % sur ordinateur.

```python-run
part = {"mobile": 0.6, "ordinateur": 0.4}
conversion = {"mobile": 0.02, "ordinateur": 0.05}

p_achat = sum(conversion[c] * part[c] for c in part)
print(f"Taux de conversion global : {p_achat:.1%}")
for canal in part:
    print(f"P({canal} | achat) = {conversion[canal] * part[canal] / p_achat:.1%}")
```

Bien que minoritaires en visites, les ordinateurs représentent 62,5 % des achats : c'est encore Bayes.

## Le paradoxe de Simpson

```python-run
import pandas as pd

essai = pd.DataFrame({
    "gravite": ["légère"] * 2 + ["sévère"] * 2,
    "traitement": ["A", "B", "A", "B"],
    "patients": [80, 320, 320, 80],
    "gueris": [72, 272, 160, 32],
})
essai["taux"] = essai["gueris"] / essai["patients"]
print(essai)
global_ = essai.groupby("traitement")[["gueris", "patients"]].sum()
global_["taux"] = global_["gueris"] / global_["patients"]
print(global_)
```

Le traitement A guérit mieux **dans chaque groupe** (90 % contre 85 %, 50 % contre 40 %), mais moins bien **au global** (58 % contre 76 %) : il a surtout été donné aux cas sévères. La gravité est une **variable de confusion** ; il faut comparer à gravité égale.

## La variance d'une somme

```python-run
import numpy as np

rng = np.random.default_rng(1)
x = rng.normal(100, 10, 100_000)                 # ventes du magasin 1
y = rng.normal(80, 8, 100_000)                   # ventes du magasin 2, indépendantes
z = 0.8 * x + rng.normal(0, 4.8, 100_000)        # ventes d'un magasin corrélé au magasin 1
print(f"V(X) + V(Y) = {x.var() + y.var():.0f} | V(X + Y) = {(x + y).var():.0f}  (indépendants)")
print(f"V(X) + V(Z) = {x.var() + z.var():.0f} | V(X + Z) = {(x + z).var():.0f}  (corrélés)")
```

L'espérance d'une somme est toujours la somme des espérances. La variance d'une somme n'est la somme des variances que pour des variables **indépendantes** ; des risques corrélés s'additionnent davantage, ce qui est essentiel en finance et en assurance.
