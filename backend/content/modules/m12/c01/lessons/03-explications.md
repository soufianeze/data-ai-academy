---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : la référence à battre

```python-run
locations = [31, 28, 35, 40, 52, 88, 74,  30, 33, 36, 38, 55, 92, 70]      # deux semaines, du lundi au dimanche
semaine_1, semaine_2 = locations[:7], locations[7:]
moyenne = sum(semaine_1) / 7
erreur_moyenne = sum(abs(v - moyenne) for v in semaine_2) / 7
erreur_semaine = sum(abs(v - w) for v, w in zip(semaine_2, semaine_1)) / 7
print(f"prévoir la moyenne        : erreur de {erreur_moyenne:.1f} vélos par jour")
print(f"reprendre le même jour, semaine passée : erreur de {erreur_semaine:.1f}")
```

« La même chose que la semaine dernière » se calcule en une ligne et se trompe déjà peu. Votre modèle doit battre **cette** référence, pas la moyenne. Annoncez les deux chiffres au jury.

## Exemple 2 : ce que coûte le problème

```python-run
agences, samedis, ruptures, locations_perdues, prix = 12, 4, 0.20, 10, 18
perte = agences * samedis * ruptures * locations_perdues * prix
print(f"perte estimée : {perte:.0f} € par mois")
print(f"si l'on divise les ruptures par deux : {perte / 2:.0f} € récupérés par mois")
```

Ces hypothèses sont discutables, et c'est leur intérêt : écrites, elles se corrigent. Une estimation simple et transparente convainc davantage qu'un « gain significatif ».

## Exemple 3 : pourquoi garder une marge

```python-run
estimations = {"pipeline": 7, "modèle": 6, "assistant": 6, "agent": 6, "API": 4, "interface": 5, "déploiement": 3}
total = sum(estimations.values())
for depassement in (0, 0.10, 0.25, 0.50):
    besoin = total * (1 + depassement)
    print(f"dépassement de {depassement:.0%} : {besoin:.0f} h", "→ tient en 40 h" if besoin <= 40 else "→ il faut couper")
```

Avec 37 heures prévues, un dépassement de 10 % suffit déjà à déborder. Décidez **avant** ce que vous couperez : le vendredi, on coupe mal.
