---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : la moyenne qui rassure à tort

```python-run
import numpy as np

latences = np.array([50] * 95 + [3000] * 5)
print("moyenne :", latences.mean(), "ms")
for q in (50, 95, 99):
    print(f"p{q} :", round(float(np.percentile(latences, q))), "ms")
```

La médiane dit que tout va bien, la moyenne ne décrit personne, et le p99 montre qu'une partie des utilisateurs attend trois secondes. Suivez au moins p50 et p95.

## Exemple 2 : dépenser un budget d'erreur

```python-run
requetes_par_mois, objectif = 6_000_000, 0.995
budget = requetes_par_mois * (1 - objectif)
print(f"budget : {budget:,.0f} erreurs par mois".replace(",", " "))
incidents = {"déploiement raté du 3": 9_000, "panne de la base du 12": 16_500}
for nom, erreurs in incidents.items():
    budget -= erreurs
    print(f"après {nom} : il reste {budget:,.0f}".replace(",", " "))
```

Après deux incidents, il reste 15 % du budget pour finir le mois. L'équipe peut décider calmement, sur un chiffre partagé, de repousser un déploiement risqué.

## Exemple 3 : calculer un PSI à la main

```python-run
import math

reference = {"moins de 2 ans": 0.30, "2 à 5 ans": 0.40, "plus de 5 ans": 0.30}
actuel = {"moins de 2 ans": 0.50, "2 à 5 ans": 0.35, "plus de 5 ans": 0.15}
total = 0
for seau, p in reference.items():
    q = actuel[seau]
    contribution = (q - p) * math.log(q / p)
    total += contribution
    print(f"{seau:<15} {p:.0%} → {q:.0%} : {contribution:.3f}")
print(f"PSI = {total:.2f}")
```

Chaque contribution est positive, que la part monte ou baisse. Avec 0,21, la population est « à surveiller » : la clientèle s'est renouvelée. Le détail par seau dit **où** le changement a lieu, ce que le total ne dit pas.
