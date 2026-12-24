---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations : la taille du jeu d'évaluation et l'incertitude des mesures, la comparaison appariée de deux versions, et les biais d'un juge LLM.

## Démonstration 1 : combien de questions faut-il ?

```python-run
import numpy as np

rng = np.random.default_rng(6)
vraie_exactitude = 0.80
print("questions | exactitudes mesurées sur 5 tirages      | intervalle à 95 %")
for n in [20, 50, 100, 300, 1000]:
    mesures = [rng.binomial(n, vraie_exactitude) / n for _ in range(5)]
    demi = 1.96 * np.sqrt(vraie_exactitude * (1 - vraie_exactitude) / n)
    print(f"{n:>9} | {', '.join(f'{m:.0%}' for m in mesures):<40} | ± {demi:.1%}")
```

Avec 20 questions, la même version d'un assistant, dont la vraie exactitude est de 80 %, obtient de 60 % à 85 % selon les questions tirées : une différence de 5 points entre deux versions ne veut rien dire. À 300 questions, l'incertitude descend sous ± 5 points. D'où la règle : au moins 100 questions, et davantage pour départager des versions proches.

## Démonstration 2 : comparer deux versions sur les mêmes questions

```python-run
import numpy as np

rng = np.random.default_rng(14)
n = 200
difficulte = rng.random(n)
v1 = rng.random(n) < 0.95 - 0.5 * difficulte                      # version 1
v2 = v1.copy()                                                    # version 2 : même comportement, sauf quelques questions
gagnees = rng.choice(np.where(~v1)[0], 14, replace=False)
perdues = rng.choice(np.where(v1)[0], 5, replace=False)
v2[gagnees], v2[perdues] = True, False

print(f"Exactitude v1 = {v1.mean():.1%}, v2 = {v2.mean():.1%}")
b, c = int((~v1 & v2).sum()), int((v1 & ~v2).sum())
print(f"Questions gagnées par v2 : {b}, perdues : {c}")
signes = rng.random((20_000, b + c)) < 0.5                       # sous l'hypothèse « aucune différence », chaque changement est un pile ou face
p_valeur = np.mean(np.abs(signes.sum(axis=1) - (b + c) / 2) >= abs(b - (b + c) / 2))
print(f"Probabilité d'un écart au moins aussi grand par hasard : {p_valeur:.3f}")
```

Comparer deux versions sur les **mêmes** questions est bien plus sensible que comparer deux pourcentages : seules les questions qui **changent** de verdict comptent (c'est le principe du test de McNemar). Ici, v2 gagne 14 questions et en perd 5 : la probabilité d'un tel écart par hasard est de 6,6 %. C'est encourageant, mais au-dessus du seuil habituel de 5 % : pour conclure, il faudrait davantage de questions. Et les 5 questions perdues méritent d'être lues : ce sont des **régressions**.

## Démonstration 3 : les biais d'un juge

On simule un juge LLM qui note de 1 à 10 des réponses dont on connaît la qualité réelle, avec deux biais connus : une préférence pour les réponses **longues** et pour la réponse présentée en **premier** dans une comparaison.

```python-run
import numpy as np

rng = np.random.default_rng(8)
n = 400
qualite = rng.uniform(3, 9, n)
longueur = rng.integers(30, 300, n)
note = np.clip(qualite + 0.012 * (longueur - 150) + rng.normal(0, 0.8, n), 1, 10)
print(f"Corrélation note-qualité : {np.corrcoef(note, qualite)[0, 1]:.2f} ; note-longueur : {np.corrcoef(note, longueur)[0, 1]:.2f}")

# comparaison par paires : deux réponses de même qualité, présentées dans un ordre puis dans l'autre
premiere_preferee = rng.random(n) < 0.62
inverse_preferee = rng.random(n) < 0.62
coherent = premiere_preferee != inverse_preferee
print(f"Le juge préfère la réponse présentée en premier dans {premiere_preferee.mean():.0%} des cas")
print(f"Verdicts cohérents quand on inverse l'ordre : {coherent.mean():.0%}")
```

Le juge confond en partie **longueur** et qualité : une version qui produit des réponses plus longues semblera meilleure sans l'être. Et dans une comparaison de deux réponses équivalentes, il favorise celle qui vient en premier. Ici, moins d'un verdict sur deux (47 %) reste le même quand on inverse l'ordre. Parades : présenter les paires dans les **deux ordres** et ne retenir que les verdicts cohérents, demander une note sur des critères précis plutôt qu'une impression globale, et surtout **valider** le juge contre des annotations humaines.
