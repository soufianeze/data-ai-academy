---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : un filtre anti-spam bayésien

Un **classifieur bayésien naïf** calcule la probabilité qu'un message soit un spam à partir des mots qu'il contient, en supposant (naïvement) les mots indépendants.

```python-run
import math
from collections import Counter

corpus = [
    ("gagnez un iphone gratuit maintenant", "spam"),
    ("offre gratuite cliquez maintenant", "spam"),
    ("vous avez gagné un prix cliquez ici", "spam"),
    ("réunion projet data demain matin", "ham"),
    ("le rapport mensuel est prêt", "ham"),
    ("pouvez vous relire le projet demain", "ham"),
]

comptes = {"spam": Counter(), "ham": Counter()}             # fréquence de chaque mot par classe
messages = Counter()                                         # nombre de messages par classe
for texte, classe in corpus:
    messages[classe] += 1
    comptes[classe].update(texte.split())
vocabulaire = set(comptes["spam"]) | set(comptes["ham"])


def log_vraisemblance(mots, classe):
    total = sum(comptes[classe].values())
    log_p = math.log(messages[classe] / sum(messages.values()))           # probabilité a priori
    for mot in mots:
        p_mot = (comptes[classe][mot] + 1) / (total + len(vocabulaire))   # lissage de Laplace
        log_p += math.log(p_mot)                                          # somme de logs : pas de sous-flux
    return log_p


def proba_spam(texte):
    mots = texte.split()
    a, b = log_vraisemblance(mots, "spam"), log_vraisemblance(mots, "ham")
    return 1 / (1 + math.exp(b - a))                         # normalisation des deux scores


for message in ["cliquez pour gagner un iphone", "le projet data est prêt", "offre projet demain"]:
    print(f"{proba_spam(message):6.1%}  {message}")
```

**Ce qu'il faut remarquer**

- Le **lissage de Laplace** (+1) évite qu'un mot jamais vu dans une classe donne une probabilité nulle, qui annulerait tout le produit.
- On additionne des **logarithmes** au lieu de multiplier des probabilités : le produit de centaines de petites probabilités deviendrait 0 pour l'ordinateur.
- La dernière ligne applique Bayes : $P(\text{spam} \mid \text{mots}) = \frac{a}{a + b}$, écrit sous une forme numériquement stable.

## Programme 2 : estimer et contrôler une probabilité par simulation

Une compagnie aérienne vend 210 billets pour un avion de 200 places ; chaque passager se présente avec une probabilité de 0,93, indépendamment des autres.

```python-run
import math

import numpy as np

places, vendus, p_present = 200, 210, 0.93

# Calcul exact : P(plus de 200 passagers présents), avec la loi binomiale
p_exacte = sum(math.comb(vendus, k) * p_present ** k * (1 - p_present) ** (vendus - k)
               for k in range(places + 1, vendus + 1))

# Simulation de Monte-Carlo
rng = np.random.default_rng(42)
n_vols = 200_000
presents = rng.binomial(vendus, p_present, size=n_vols)     # passagers présents sur chaque vol simulé
surbooking = presents > places
p_simulee = surbooking.mean()
erreur = 1.96 * math.sqrt(p_simulee * (1 - p_simulee) / n_vols)   # marge d'erreur à 95 %

print(f"P(surbooking) exacte   : {p_exacte:.4f}")
print(f"P(surbooking) simulée  : {p_simulee:.4f} ± {erreur:.4f}")
print(f"Passagers refusés en moyenne sur les vols en surbooking : {(presents[surbooking] - places).mean():.2f}")
```

**Ce qu'il faut remarquer**

- Le calcul exact somme les probabilités binomiales de 201 à 210 présents ; la loi binomiale est étudiée en détail au chapitre suivant.
- La simulation donne la même valeur, avec une **marge d'erreur** qui diminue quand le nombre de vols simulés augmente.
- La simulation répond facilement à des questions plus difficiles à calculer exactement, comme le nombre moyen de passagers refusés.
