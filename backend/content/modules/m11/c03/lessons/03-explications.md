---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : les paramètres reviennent en texte

```python-run
params_enregistres = {k: str(v) for k, v in {"n_estimators": 150, "learning_rate": 0.1, "max_depth": None}.items()}
print(params_enregistres)

def relire(valeur):
    if valeur == "None":
        return None
    for conversion in (int, float):
        try:
            return conversion(valeur)
        except ValueError:
            pass
    return valeur

print({k: relire(v) for k, v in params_enregistres.items()})
```

MLflow stocke les paramètres en chaînes de caractères. Pour réentraîner un modèle à partir d'un run, il faut les reconvertir. C'est aussi pour cela qu'un filtre sur un paramètre compare des chaînes : `params.n_estimators = '150'`.

## Exemple 2 : la dernière valeur d'une métrique et sa meilleure valeur

```python-run
historique = [(50, 4.70), (100, 3.71), (150, 3.55), (200, 3.54), (250, 3.55), (300, 3.56)]
derniere = historique[-1]
meilleure = min(historique, key=lambda e: e[1])
print("dernière :", derniere, "| meilleure :", meilleure)
```

La colonne `metrics.mae` d'un run contient la **dernière** valeur enregistrée. Ici, le modèle commence à se dégrader après 200 arbres : l'historique le montre, la dernière valeur seule non. Enregistrez explicitement la métrique finale de référence (par exemple `mae_validation`) une seule fois, à la fin.

## Exemple 3 : une promotion avec marge

```python-run
def decider(mae_champion, mae_challenger, marge=0.02):
    if mae_champion is None:
        return "promu (premier modèle)"
    gain = 1 - mae_challenger / mae_champion
    return f"promu (gain {gain:.1%})" if gain >= marge else f"refusé (gain {gain:.1%} < {marge:.0%})"

for champion, challenger in [(None, 4.19), (4.19, 3.85), (3.59, 3.55), (3.59, 3.70)]:
    print(champion, "→", challenger, ":", decider(champion, challenger))
```

Un gain de 1 % sur un jeu de validation de quelques centaines de lignes est souvent du bruit. La marge évite de changer de modèle (et d'en assumer les risques) pour rien.
