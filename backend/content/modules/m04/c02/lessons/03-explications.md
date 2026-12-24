---
title: Explications et exemples concrets
kind: explications
duration: 35
---

Chaque méthode est illustrée sur un cas concret. Exécutez les blocs, puis modifiez les paramètres.

## Visualiser où sont les trous

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

rng = np.random.default_rng(2)
n = 120
df = pd.DataFrame(rng.normal(size=(n, 5)), columns=["age", "revenu", "poids", "taille", "score"])
df.loc[rng.random(n) < 0.1, "age"] = np.nan
df.loc[40:70, ["poids", "taille"]] = np.nan                    # un bloc : une campagne sans balance
df.loc[rng.random(n) < 0.3, "score"] = np.nan
plt.figure(figsize=(7, 4))
plt.imshow(df.isna(), aspect="auto", cmap="Greys", interpolation="none")
plt.xticks(range(df.shape[1]), df.columns)
plt.ylabel("ligne")
plt.title("Valeurs manquantes (en noir)")
plt.show()
print(df.isna().mean().round(2))
```

La carte révèle la **structure** : un bloc de lignes où poids et taille manquent ensemble (une même cause), des trous dispersés ailleurs.

## L'effet de dropna en cascade

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(3)
df = pd.DataFrame(rng.normal(size=(1000, 8)))
for col in df.columns:
    df.loc[rng.random(1000) < 0.08, col] = np.nan              # 8 % de manquants par colonne
print(f"Lignes complètes après dropna : {len(df.dropna())} sur 1000")
```

Seulement 8 % de manquants par colonne, mais sur 8 colonnes indépendantes il ne reste qu'environ 0,92⁸ ≈ 51 % de lignes complètes.

## Moyenne, médiane et variance

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(4)
salaire = pd.Series(rng.lognormal(9.3, 0.5, 2000))
avec_trous = salaire.copy()
avec_trous[rng.random(2000) < 0.3] = np.nan

for nom, imp in [("moyenne", avec_trous.fillna(avec_trous.mean())),
                 ("médiane", avec_trous.fillna(avec_trous.median()))]:
    print(f"Imputation par la {nom:<8} : moyenne {imp.mean():.0f}, écart-type {imp.std():.0f}")
print(f"Données complètes          : moyenne {salaire.mean():.0f}, écart-type {salaire.std():.0f}")
```

Remplacer 30 % des valeurs par une même constante **réduit l'écart-type** d'environ 16 % : les intervalles de confiance deviennent faussement étroits.

## L'imputation par groupe

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(5)
n = 2000
logements = pd.DataFrame({"ville": rng.choice(["Casablanca", "Fès", "Oujda"], n)})
logements["loyer_m2"] = logements["ville"].map({"Casablanca": 95, "Fès": 55, "Oujda": 45}) + rng.normal(0, 8, n)
vrai = logements["loyer_m2"].copy()
logements.loc[rng.random(n) < 0.25, "loyer_m2"] = np.nan

globale = logements["loyer_m2"].fillna(logements["loyer_m2"].median())
par_ville = logements["loyer_m2"].fillna(logements.groupby("ville")["loyer_m2"].transform("median"))
masque = logements["loyer_m2"].isna()
print(f"Erreur moyenne, médiane globale  : {(globale[masque] - vrai[masque]).abs().mean():.1f} MAD/m²")
print(f"Erreur moyenne, médiane par ville : {(par_ville[masque] - vrai[masque]).abs().mean():.1f} MAD/m²")
```

`groupby(...).transform("median")` renvoie, pour chaque ligne, la médiane de son groupe : l'erreur d'imputation est divisée par trois.

## Les séries temporelles : report et interpolation

```python-run
import numpy as np
import pandas as pd

heures = pd.date_range("2025-07-01", periods=12, freq="h")
temperature = pd.Series([22.0, 21.5, np.nan, np.nan, 20.0, 21.0, 23.5, np.nan, 27.0, 28.5, np.nan, 30.0], index=heures)
comparaison = pd.DataFrame({
    "brut": temperature,
    "ffill": temperature.ffill(),
    "interpolation": temperature.interpolate(method="time"),
})
print(comparaison.round(2))
```

Le report (`ffill`) convient à une valeur qui ne change que par paliers (un prix, un statut) ; l'**interpolation** à une grandeur qui évolue continûment (température, niveau d'un réservoir). On limite la longueur des trous comblés avec `limit=`.

## L'indicateur de valeur manquante

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(6)
n = 4000
dossiers = pd.DataFrame({"anciennete_emploi": rng.integers(0, 25, n).astype(float)})
dossiers["defaut"] = rng.random(n) < 0.06
manquant = rng.random(n) < np.where(dossiers["defaut"], 0.45, 0.1)     # les mauvais payeurs omettent plus souvent
dossiers.loc[manquant, "anciennete_emploi"] = np.nan
dossiers["anciennete_manquante"] = dossiers["anciennete_emploi"].isna()
print(dossiers.groupby("anciennete_manquante")["defaut"].mean().round(3))
```

Le taux de défaut est bien plus élevé quand l'ancienneté n'est pas renseignée : l'absence est en elle-même un **signal**. Un indicateur 0/1 la conserve pour le modèle, quelle que soit la valeur imputée.
