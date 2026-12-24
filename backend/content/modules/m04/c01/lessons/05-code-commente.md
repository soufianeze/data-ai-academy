---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes réutilisables, commentés ligne par ligne.

## Programme 1 : une fonction de profilage

```python-run
import numpy as np
import pandas as pd


def profiler(df):
    lignes = []
    for col in df.columns:
        s = df[col]
        info = {
            "colonne": col,
            "type": str(s.dtype),
            "manquants_%": round(100 * s.isna().mean(), 1),       # part de valeurs manquantes
            "distinctes": s.nunique(),                             # nombre de valeurs différentes
        }
        if pd.api.types.is_numeric_dtype(s):                       # résumé spécifique aux nombres
            info.update(min=s.min(), mediane=s.median(), max=s.max(),
                        asymetrie=round(s.skew(), 2))
        else:                                                      # résumé spécifique aux catégories
            freq = s.value_counts(normalize=True)
            info.update(modalite_principale=freq.index[0] if len(freq) else None,
                        part_principale=round(freq.iloc[0], 3) if len(freq) else None)
        lignes.append(info)
    return pd.DataFrame(lignes).set_index("colonne")


rng = np.random.default_rng(1)
clients = pd.DataFrame({
    "age": rng.integers(18, 80, 500).astype(float),
    "revenu": rng.lognormal(9.5, 0.6, 500).round(),
    "ville": rng.choice(["Casablanca", "Rabat", "Fès", "Oujda"], 500, p=[0.5, 0.3, 0.15, 0.05]),
    "segment": rng.choice(["A", "B"], 500),
})
clients.loc[rng.choice(500, 40, replace=False), "age"] = np.nan
pd.set_option("display.width", 120)
print(profiler(clients))
```

**Ce qu'il faut remarquer**

- Une ligne par colonne : on voit d'un coup d'œil les types, les manquants et les distributions.
- `skew()` mesure l'asymétrie : au-delà de 1 en valeur absolue, la distribution est très asymétrique (ici le revenu).
- Le résumé dépend du type : `pd.api.types.is_numeric_dtype` choisit la bonne branche.

## Programme 2 : croiser chaque variable avec la cible

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(2)
n = 4000
abonnes = pd.DataFrame({
    "anciennete": rng.integers(1, 60, n),
    "offre": rng.choice(["essentiel", "confort", "premium"], n),
    "appels_support": rng.poisson(1.2, n),
    "region": rng.choice(["Nord", "Centre", "Sud"], n),
})
p = 0.35 - 0.004 * abonnes["anciennete"] + 0.06 * abonnes["appels_support"]
abonnes["resilie"] = rng.random(n) < p.clip(0.02, 0.9)


def lien_avec_cible(df, cible, n_tranches=4):
    resultats = {}
    for col in df.columns.drop(cible):
        x = df[col]
        if pd.api.types.is_numeric_dtype(x) and x.nunique() > 10:
            x = pd.qcut(x, n_tranches, duplicates="drop")         # tranches de même effectif
        taux = df.groupby(x, observed=True)[cible].mean()          # taux de la cible par groupe
        resultats[col] = round(taux.max() - taux.min(), 3)         # amplitude : écart entre groupes extrêmes
    return pd.Series(resultats).sort_values(ascending=False)


print("Amplitude du taux de résiliation selon chaque variable :")
print(lien_avec_cible(abonnes, "resilie"))
```

**Ce qu'il faut remarquer**

- `pd.qcut` découpe en tranches de **même effectif**, ce qui évite des groupes minuscules.
- L'**amplitude** (écart entre le groupe le plus et le moins exposé) classe les variables par force de lien apparent : ici l'ancienneté et les appels au support, alors que l'offre et la région n'ont pas d'effet.
- C'est un outil de **tri** pour orienter l'exploration, pas une preuve : les variables peuvent être liées entre elles.
