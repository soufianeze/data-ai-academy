---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : analyse ABC des produits

La règle des 80/20 : quelques produits font l'essentiel du chiffre d'affaires. La classe A regroupe les produits qui cumulent 80 % du CA, la classe B les 15 % suivants, la classe C le reste.

```python-run
import pandas as pd

ca = pd.Series({"Dattes": 48200, "Huile d'argan": 39500, "Thé vert": 21300, "Amlou": 12800, "Safran": 9100,
                "Savon noir": 4200, "Ghassoul": 3100, "Eau de rose": 1900, "Henné": 900}, name="ca")
abc = ca.sort_values(ascending=False).to_frame()
abc["part"] = abc["ca"] / abc["ca"].sum()
abc["cumul"] = abc["part"].cumsum()
abc["classe"] = pd.cut(abc["cumul"], bins=[0, 0.8, 0.95, 1.0], labels=["A", "B", "C"])
print(abc.round(3))
print(abc.groupby("classe", observed=True)["ca"].agg(["count", "sum"]))
```

**Défi** : ajoutez une colonne `rang` avec `abc["ca"].rank(ascending=False)`.

## Démonstration 2 : moyennes mobiles et cumuls

```python-run
import numpy as np
import pandas as pd

jours = pd.date_range("2026-12-01", periods=21, freq="D")
rng = np.random.default_rng(3)
visites = pd.Series(1000 + 40 * np.arange(21) + rng.normal(0, 120, 21).round(), index=jours, name="visites")
tableau = pd.DataFrame({
    "visites": visites,
    "moyenne_7j": visites.rolling(7).mean().round(),
    "cumul": visites.cumsum(),
    "vs_semaine_precedente": visites.pct_change(7).mul(100).round(1),
})
print(tableau.tail(8))
print(visites.resample("W").sum())     # agrégation par semaine grâce à l'index de dates
```

**Défi** : trouvez le jour où les visites ont le plus dépassé leur moyenne mobile.

## Démonstration 3 : détecter les doublons et les incohérences

```python-run
import pandas as pd

clients = pd.DataFrame({
    "email": ["sara@mail.ma", "SARA@mail.ma ", "mehdi@mail.ma", "ines@mail.ma", "mehdi@mail.ma"],
    "ville": ["Rabat", "rabat", "Fès", "Agadir", "Fes"],
    "inscription": ["2026-01-12", "2026-03-02", "2026-02-20", "2026-04-11", "2026-02-20"],
})
clients["email_norm"] = clients["email"].str.strip().str.lower()
print(clients[clients.duplicated("email_norm", keep=False)])
uniques = (clients.sort_values("inscription")
           .drop_duplicates("email_norm", keep="first"))
print(uniques[["email_norm", "ville", "inscription"]])
```

**Défi** : normalisez aussi la ville (`str.capitalize()` puis `replace({"Fes": "Fès"})`) et comptez les clients par ville.

## Démonstration 4 : enrichir des transactions avec deux référentiels

```python-run
import pandas as pd

transactions = pd.DataFrame({"ref": ["P1", "P2", "P1", "P3", "P4"], "magasin": ["M1", "M2", "M2", "M1", "M3"],
                             "quantite": [3, 1, 2, 5, 4]})
produits = pd.DataFrame({"ref": ["P1", "P2", "P3"], "libelle": ["Thé", "Amlou", "Savon"], "prix": [45, 85, 25]})
magasins = pd.DataFrame({"magasin": ["M1", "M2", "M3"], "ville": ["Rabat", "Fès", "Agadir"]})

enrichi = (transactions
           .merge(produits, on="ref", how="left", indicator=True)
           .merge(magasins, on="magasin", how="left"))
enrichi["ca"] = enrichi["quantite"] * enrichi["prix"]
print(enrichi)
print("Références inconnues :", enrichi.loc[enrichi["_merge"] == "left_only", "ref"].tolist())
```

`indicator=True` ajoute une colonne `_merge` qui indique d'où vient chaque ligne : indispensable pour contrôler une jointure.

**Défi** : calculez le CA par ville en ignorant les références inconnues.
