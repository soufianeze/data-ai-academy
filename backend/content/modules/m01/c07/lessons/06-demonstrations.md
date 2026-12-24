---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : l'effet du nettoyage sur un indicateur

```python-run
import pandas as pd

brut = pd.DataFrame({
    "commande": [1, 2, 2, 3, 4, 5, 6],
    "ville": ["Rabat", "Fès", "Fès", "rabat", "RABAT", "Agadir", "Fès "],
    "montant": [300, 450, 450, 120, 980, 250, 610],
})
print("Avant :", brut.groupby("ville")["montant"].sum().to_dict())
propre = brut.drop_duplicates("commande").assign(ville=lambda d: d["ville"].str.strip().str.capitalize())
print("Après :", propre.groupby("ville")["montant"].sum().to_dict())
```

Avant nettoyage, Rabat semble faire 300 MAD et Fès 900 : les conclusions seraient fausses.

**Défi** : calculez l'écart de chiffre d'affaires total avant et après suppression du doublon.

## Démonstration 2 : extraire des informations d'un texte libre

```python-run
import pandas as pd

annonces = pd.Series([
    "Appartement 85 m² à Rabat, 3 pièces, 1 250 000 MAD",
    "Studio 32m2 Fès - 420000 MAD",
    "Villa 280 m² Marrakech 4 800 000 MAD",
    "Duplex à Tanger, prix sur demande",
])
infos = annonces.str.extract(r"(?P<type>^\w+).*?(?P<surface>\d+)\s*m(?:²|2)")
infos["prix"] = pd.to_numeric(annonces.str.extract(r"([\d ]+)\s*MAD")[0].str.replace(" ", ""), errors="coerce")
print(infos)
```

Les **expressions régulières** (`str.extract`) transforment du texte libre en colonnes structurées. Les annonces sans prix restent visibles avec `NaN`.

**Défi** : extrayez aussi le nombre de pièces quand il est indiqué.

## Démonstration 3 : interpoler une série temporelle

```python-run
import numpy as np
import pandas as pd

jours = pd.date_range("2026-12-01", periods=10, freq="D")
temperature = pd.Series([12.1, 12.8, np.nan, np.nan, 14.9, 15.2, np.nan, 14.1, 13.8, 13.5], index=jours)
print(pd.DataFrame({
    "brut": temperature,
    "interpolée": temperature.interpolate().round(2),
    "dernière connue": temperature.ffill(),
}))
```

Pour une mesure qui varie continûment, l'interpolation linéaire est plus réaliste que la dernière valeur connue (`ffill`), qui crée des paliers artificiels.

**Défi** : comparez avec un remplacement par la moyenne de la série.

## Démonstration 4 : valider un schéma de données

```python-run
import pandas as pd

SCHEMA = {
    "id": {"type": "int64", "unique": True},
    "email": {"type": "object", "motif": r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$"},
    "age": {"type": "int64", "min": 18, "max": 100},
}

def valider(df, schema):
    erreurs = []
    for colonne, regles in schema.items():
        if colonne not in df:
            erreurs.append(f"{colonne} : colonne absente")
            continue
        s = df[colonne]
        if str(s.dtype) != regles["type"]:
            erreurs.append(f"{colonne} : type {s.dtype} au lieu de {regles['type']}")
        if regles.get("unique") and not s.is_unique:
            erreurs.append(f"{colonne} : valeurs en double")
        if "motif" in regles:
            invalides = s[~s.astype(str).str.match(regles["motif"])]
            erreurs += [f"{colonne} : format invalide « {v} »" for v in invalides]
        if "min" in regles:
            hors = s[(s < regles["min"]) | (s > regles["max"])]
            erreurs += [f"{colonne} : valeur hors bornes {v}" for v in hors]
    return erreurs

df = pd.DataFrame({"id": [1, 2, 2], "email": ["sara@mail.ma", "mehdi@mail", "ines@mail.ma"], "age": [29, 17, 34]})
for erreur in valider(df, SCHEMA):
    print("-", erreur)
```

Des bibliothèques spécialisées (*pandera*, *Great Expectations*) industrialisent cette idée ; vous les retrouverez au module 2.

**Défi** : ajoutez au schéma une règle `"obligatoire": True` qui signale les valeurs manquantes.
