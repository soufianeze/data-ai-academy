---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque technique est illustrée sur un cas concret. Exécutez les blocs, puis modifiez les données.

## L'effet d'une bonne variable

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import cross_val_score

rng = np.random.default_rng(0)
n = 1000
appart = pd.DataFrame({"surface": rng.uniform(30, 160, n), "quartier": rng.choice(["centre", "périphérie"], n)})
prix_m2 = appart["quartier"].map({"centre": 18000, "périphérie": 9000})
appart["prix"] = appart["surface"] * prix_m2 * rng.lognormal(0, 0.08, n)

X_brut = pd.get_dummies(appart[["surface", "quartier"]], dtype=float)
X_metier = X_brut.assign(surface_x_centre=appart["surface"] * (appart["quartier"] == "centre"))
for nom, X in [("surface + quartier", X_brut), ("+ interaction surface × centre", X_metier)]:
    r2 = cross_val_score(LinearRegression(), X, appart["prix"], cv=5).mean()
    print(f"{nom:<32} R² = {r2:.3f}")
```

Le prix dépend du produit surface × prix au m² du quartier. Un modèle linéaire ne peut pas inventer ce produit ; lui fournir l'**interaction** fait bondir le R².

## L'encodage par la cible et sa fuite

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(1)
n = 2000
df = pd.DataFrame({"code_postal": rng.integers(0, 400, n).astype(str)})   # 400 modalités, en moyenne 5 lignes
df["achat"] = rng.random(n) < 0.3                                          # aucun lien réel avec le code postal

naif = df.groupby("code_postal")["achat"].transform("mean")                # inclut la ligne elle-même
print(f"Corrélation encodage naïf / cible : {np.corrcoef(naif, df['achat'])[0, 1]:.2f}")

somme = df.groupby("code_postal")["achat"].transform("sum")
compte = df.groupby("code_postal")["achat"].transform("count")
hors_ligne = (somme - df["achat"]) / (compte - 1).replace(0, np.nan)        # sans la ligne elle-même
print(f"Corrélation encodage sans la ligne : {np.corrcoef(hors_ligne.fillna(0.3), df['achat'])[0, 1]:.2f}")
```

Le code postal n'a **aucun lien** avec l'achat, mais l'encodage naïf affiche une forte corrélation : chaque ligne contribue à sa propre moyenne. Exclure la ligne (ou calculer l'encodage sur d'autres données) fait disparaître ce faux signal.

## Le lissage des modalités rares

```python-run
import pandas as pd

stats = pd.DataFrame({"modalite": ["A", "B", "C"], "n": [2000, 40, 2], "taux": [0.21, 0.30, 1.00]})
moyenne_globale, m = 0.20, 20                                   # m : poids de la moyenne globale
stats["taux_lisse"] = (stats["n"] * stats["taux"] + m * moyenne_globale) / (stats["n"] + m)
print(stats.round(3))
```

Une modalité vue 2 fois avec 2 achats n'a pas vraiment un taux de 100 %. Le lissage la ramène vers la moyenne globale, d'autant plus fortement qu'elle est rare.

## Logarithme et standardisation

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(2)
revenus = pd.Series(rng.lognormal(9.2, 0.9, 5000))
log_rev = np.log1p(revenus)
print(f"Asymétrie : brut {revenus.skew():.2f} | log {log_rev.skew():.2f}")
z = (log_rev - log_rev.mean()) / log_rev.std()
minmax = (revenus - revenus.min()) / (revenus.max() - revenus.min())
print(f"Standardisé : moyenne {z.mean():.2f}, écart-type {z.std():.2f}")
print(f"Min-max : 95 % des valeurs sous {minmax.quantile(0.95):.3f}")
```

Avec la normalisation min-max sur des données asymétriques, une poignée de valeurs extrêmes écrase toutes les autres près de 0. Le logarithme suivi d'une standardisation donne une variable bien répartie.

## Des agrégations par client (RFM)

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(3)
n = 3000
achats = pd.DataFrame({
    "client": rng.integers(1, 301, n),
    "date": pd.Timestamp("2025-01-01") + pd.to_timedelta(rng.integers(0, 365, n), "D"),
    "montant": rng.lognormal(5.5, 0.6, n).round(2),
})
reference = pd.Timestamp("2026-01-01")
rfm = achats.groupby("client").agg(
    recence_jours=("date", lambda d: (reference - d.max()).days),
    frequence=("date", "size"),
    montant_total=("montant", "sum"),
)
rfm["panier_moyen"] = rfm["montant_total"] / rfm["frequence"]
print(rfm.head())
print(rfm.describe().round(1))
```

Des milliers de lignes de transactions deviennent une ligne par client, directement exploitable par un modèle de prédiction ou de segmentation.

## Des décalages sans regarder le futur

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(4)
jours = pd.date_range("2025-01-01", periods=15)
ventes = pd.DataFrame({"ventes": (100 + rng.normal(0, 10, 15)).round()}, index=jours)
ventes["veille"] = ventes["ventes"].shift(1)                                  # la valeur d'hier
ventes["moy_7j_passee"] = ventes["ventes"].shift(1).rolling(7).mean().round(1)  # moyenne des 7 jours précédents
ventes["moy_7j_fuite"] = ventes["ventes"].rolling(7).mean().round(1)          # inclut le jour à prédire !
print(ventes.tail(5))
```

`rolling(7).mean()` sans décalage inclut le jour même : pour prédire les ventes d'aujourd'hui, ce serait utiliser… les ventes d'aujourd'hui. On décale toujours d'au moins une période.
