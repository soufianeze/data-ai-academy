---
title: Explications et exemples concrets
kind: explications
duration: 50
---

Chaque notion est illustrée par un cas de la vie d'un data analyst. Exécutez les blocs, puis modifiez-les.

## Un rapport de qualité en une fonction

```python-run
import io
import pandas as pd

def rapport_qualite(df):
    """Une ligne par colonne : type, manquants, valeurs distinctes, exemple."""
    return pd.DataFrame({
        "type": df.dtypes.astype(str),
        "manquants": df.isna().sum(),
        "% manquants": (df.isna().mean() * 100).round(1),
        "distinctes": df.nunique(),
        "exemple": df.apply(lambda col: col.dropna().iloc[0] if col.notna().any() else None),
    })

clients = pd.read_csv(io.StringIO("""id,ville,age,revenu,segment
1,Rabat,29,12500,premium
2,Fès,,9800,
3,Rabat,34,,standard
4,Agadir,52,15000,premium
5,,41,7600,standard
"""))
print(rapport_qualite(clients))
print("Doublons :", clients.duplicated().sum())
```

## Des marqueurs de valeur manquante déguisés

```python-run
import io
import pandas as pd

texte = """produit,stock,prix
Thé,12,45
Amlou,-,85
Savon,0,25
Dattes,N/A,120
Safran,-999,60
"""
df = pd.read_csv(io.StringIO(texte), na_values=["-", "N/A", "-999"])   # reconnus comme manquants dès la lecture
print(df)
print(df.dtypes)
```

Le `0` du savon est conservé : un stock nul est une vraie information, pas une valeur manquante. Seul le métier peut trancher entre « zéro » et « inconnu ».

## Normaliser des libellés avec une table de correspondance

```python-run
import unicodedata
import pandas as pd

villes = pd.Series([" Fès", "FES", "fes", "Fez", "Casa", "Casablanca", "casablanca ", "Rabat", "RABAT-SALÉ"])

def sans_accents(texte):
    return "".join(c for c in unicodedata.normalize("NFD", texte) if unicodedata.category(c) != "Mn")

cle = villes.str.strip().str.lower().map(sans_accents)
correspondances = {"fes": "Fès", "fez": "Fès", "casa": "Casablanca", "casablanca": "Casablanca",
                   "rabat": "Rabat", "rabat-sale": "Rabat"}
propres = cle.map(correspondances)
print(pd.DataFrame({"brut": villes, "clé": cle, "propre": propres}))
print("Non reconnues :", villes[propres.isna()].tolist())
```

La clé technique (minuscules, sans accents ni espaces) regroupe les variantes ; la table de correspondance, validée avec le métier, fixe le libellé officiel. Les valeurs non reconnues restent visibles.

## Dates aux formats multiples

```python-run
import pandas as pd

dates = pd.Series(["2026-03-05", "05/03/2026", "5 mars 2026", "20260305", "31/02/2026", ""])
formats = ["%Y-%m-%d", "%d/%m/%Y", "%Y%m%d"]
resultat = pd.Series(pd.NaT, index=dates.index)
for fmt in formats:
    resultat = resultat.fillna(pd.to_datetime(dates, format=fmt, errors="coerce"))

mois_fr = {"janvier": "01", "février": "02", "mars": "03", "avril": "04", "mai": "05", "juin": "06"}
texte = dates.str.extract(r"^(\d{1,2}) (\w+) (\d{4})$")              # jour, mois en lettres, année
en_lettres = pd.to_datetime(texte[2] + "-" + texte[1].map(mois_fr) + "-" + texte[0].str.zfill(2),
                            format="%Y-%m-%d", errors="coerce")
resultat = resultat.fillna(en_lettres)
print(pd.DataFrame({"brut": dates, "date": resultat}))
```

Le 31/02/2026 n'existe pas : il reste `NaT` et doit apparaître dans le rapport d'anomalies.

## Contrôles de cohérence entre colonnes

```python-run
import pandas as pd

commandes = pd.DataFrame({
    "id": [1, 2, 3, 4],
    "date_commande": pd.to_datetime(["2026-12-01", "2026-12-03", "2026-12-05", "2026-12-07"]),
    "date_livraison": pd.to_datetime(["2026-12-04", "2026-12-02", "2026-12-09", "2026-12-08"]),
    "quantite": [2, 1, 3, 5],
    "prix": [45.0, 85.0, 25.0, 30.0],
    "total": [90.0, 85.0, 70.0, 150.0],
})
regles = {
    "livraison avant commande": commandes["date_livraison"] < commandes["date_commande"],
    "total incohérent": (commandes["quantite"] * commandes["prix"] - commandes["total"]).abs() > 0.01,
}
for nom, masque in regles.items():
    print(f"{nom} : lignes {commandes.loc[masque, 'id'].tolist()}")
```

## Valeurs aberrantes par groupe

Une surface de 300 m² est normale pour une villa et aberrante pour un studio : on calcule les bornes **par groupe**.

```python-run
import pandas as pd

biens = pd.DataFrame({
    "type": ["studio"] * 6 + ["villa"] * 6,
    "surface": [28, 32, 25, 30, 210, 27, 280, 320, 250, 300, 35, 290],
})
groupes = biens.groupby("type")["surface"]
q1 = groupes.transform(lambda s: s.quantile(0.25))       # premier quartile de chaque type, sur chaque ligne
q3 = groupes.transform(lambda s: s.quantile(0.75))
biens["bas"] = q1 - 1.5 * (q3 - q1)
biens["haut"] = q3 + 1.5 * (q3 - q1)
biens["atypique"] = ~biens["surface"].between(biens["bas"], biens["haut"])
print(biens[biens["atypique"]])
```

Une méthode globale n'aurait détecté ni le studio de 210 m² ni la villa de 35 m².

## Imputer et garder la trace

```python-run
import numpy as np
import pandas as pd

df = pd.DataFrame({"ville": ["Rabat", "Rabat", "Fès", "Fès", "Fès", "Rabat"],
                   "loyer": [4500, np.nan, 3200, np.nan, 3000, 5100]})
mediane_ville = df.groupby("ville")["loyer"].transform("median")
df = df.assign(loyer_impute=df["loyer"].isna(), loyer=df["loyer"].fillna(mediane_ville))
print(df)
print(f"{df['loyer_impute'].sum()} loyers imputés par la médiane de leur ville")
```
