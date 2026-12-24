---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : pourquoi viser au-dessus de la prévision

```python-run
demandes = [18, 20, 22, 25, 19, 21, 27, 20, 23, 24]          # la prévision annonçait 22 à chaque fois
for stock in (22, 24, 26, 28):
    refuses = sum(max(d - stock, 0) for d in demandes)
    inutiles = sum(max(stock - d, 0) for d in demandes)
    print(f"{stock} vélos : {refuses} locations refusées, {inutiles} vélos inutilisés, coût {18 * refuses + 3 * inutiles} €")
```

La prévision est juste en moyenne, mais préparer exactement ce nombre n'est pas le meilleur choix : les deux erreurs ne coûtent pas le même prix.

## Exemple 2 : la recherche par mots et ses limites

```python-run
procedures = {"retard": "vélo rendu en retard facturé 5 euros", "dommage": "remplissez la fiche dommage du vélo"}

def score(question, texte):
    q, t = set(question.lower().split()), set(texte.split())
    return len(q & t) / len(q)

for question in ("vélo rendu en retard", "le client a cassé le vélo"):
    print(question, "→", {k: round(score(question, t), 2) for k, t in procedures.items()})
```

« Cassé » et « dommage » n'ont aucune lettre commune utile : la seconde question ne se distingue plus. Une recherche **par le sens** (embeddings) rapproche ces mots. En pratique, on combine les deux.

## Exemple 3 : un petit jeu de test est une mesure grossière

```python-run
import math

for n, justes in ((12, 11), (50, 46), (200, 184)):
    p = justes / n
    marge = 1.96 * math.sqrt(p * (1 - p) / n)
    print(f"{justes}/{n} = {p:.0%}, à plus ou moins {marge:.0%} environ")
```

Le même taux de réussite n'a pas le même poids sur douze ou deux cents questions. Annoncez toujours le nombre de cas avec le pourcentage. Pour douze cas, ce calcul rapide reste lui-même approximatif.
