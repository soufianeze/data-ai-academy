---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : les petits risques s'additionnent

```python-run
reussite = 1.0
for etape, p in [("ouvrir le site", 0.98), ("afficher samedi", 0.97), ("poser une question", 0.93), ("lancer l'agent", 0.90), ("valider", 0.98)]:
    reussite *= p
    print(f"{etape:<20} réussit {p:.0%} du temps → jusqu'ici {reussite:.0%}")
```

Chaque étape semble sûre. Pourtant, une démonstration sur cinq s'arrête en route. Le calcul suppose des pannes indépendantes ; une coupure du réseau de la salle, elle, ferait tomber **toutes** les étapes à la fois.

## Exemple 2 : combien de temps parlez-vous ?

```python-run
script = "Samedi dernier, la Plage a refusé quinze clients. Au même moment, douze vélos dormaient au Campus. " * 8
mots = len(script.split())
for debit, nom in ((110, "posé"), (130, "calme"), (170, "stressé")):
    print(f"{mots} mots, débit {nom} : {mots / debit:.1f} min")
```

Le stress accélère la parole d'un bon quart. Écrivez pour un débit calme et marquez les pauses dans vos notes : elles servent aussi à respirer.

## Exemple 3 : la même mesure, trois formulations

```python-run
erreur, reference = 2.21, 4.59
print("technique  :", f"MAE de {erreur}")
print("comparée   :", f"{erreur:.1f} vélos d'erreur contre {reference:.1f} avec la méthode actuelle")
print("décision   :", f"deux fois moins d'erreur : on peut préparer samedi dès le jeudi soir")
```

La première convient au rapport, la deuxième au jury, la troisième au responsable d'agence. Les trois sont vraies. Attention à la dernière : vérifiez que le modèle a bien été évalué avec deux jours d'avance avant de la prononcer.
