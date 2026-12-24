---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : le même chiffre, deux affichages

```python-run
stocks = {"Campus": (30, 18), "Gare": (38, 41), "Plage": (21, 36)}
print("version tableur :", {a: s - p for a, (s, p) in stocks.items()})
print("version décision :")
for a, (s, p) in sorted(stocks.items(), key=lambda x: x[1][0] - x[1][1]):
    print(f"  {a} : {'manque ' + str(p - s) if p > s else str(s - p) + ' à redistribuer'}")
```

Les données sont identiques. La seconde version donne l'ordre dans lequel agir.

## Exemple 2 : un texte qui devient du code

```python-run
import html

commentaire = '<img src=x onerror="voler()">'
print("inséré tel quel :", f"<p>{commentaire}</p>")
print("échappé         :", f"<p>{html.escape(commentaire)}</p>")
```

Dans le premier cas, le navigateur exécuterait la fonction. Dans le second, il affiche les caractères. React et la plupart des moteurs de modèles échappent par défaut : n'utilisez pas les options qui désactivent cette protection.

## Exemple 3 : « ça marche chez moi »

```python-run
necessaires = {"BASE_URL", "CLE_API", "PEDALIA_SEL"}
ma_machine = {"BASE_URL": "localhost", "CLE_API": "…", "PEDALIA_SEL": "…"}
serveur = {"BASE_URL": "base.interne", "CLE_API": ""}

for nom, env in (("ma machine", ma_machine), ("serveur", serveur)):
    manque = sorted(v for v in necessaires if not env.get(v))
    print(f"{nom} :", "démarrage" if not manque else f"refus de démarrer, il manque {', '.join(manque)}")
```

Un refus immédiat et explicite vaut mieux qu'une erreur mystérieuse au premier clic du jury.
