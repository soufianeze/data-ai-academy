---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : un pipeline de préparation complet

```python-run
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, OrdinalEncoder, StandardScaler

rng = np.random.default_rng(5)
n = 1500
logements = pd.DataFrame({
    "surface": rng.uniform(25, 180, n),
    "chambres": rng.integers(1, 6, n),
    "ville": rng.choice(["Rabat", "Casablanca", "Fès", "Agadir"], n),
    "etat": rng.choice(["à rénover", "bon", "neuf"], n),
    "charges": rng.lognormal(6, 0.7, n),
})
logements.loc[rng.random(n) < 0.1, "charges"] = np.nan
prix_ville = logements["ville"].map({"Rabat": 14000, "Casablanca": 16000, "Fès": 8000, "Agadir": 10000})
bonus = logements["etat"].map({"à rénover": 0.85, "bon": 1.0, "neuf": 1.2})
y = logements["surface"] * prix_ville * bonus * rng.lognormal(0, 0.1, n) / 1000          # milliers de MAD

preparation = ColumnTransformer([
    ("num", Pipeline([("imputer", SimpleImputer(strategy="median")),         # 1. compléter
                      ("log", FunctionTransformer(np.log1p, feature_names_out="one-to-one")),                # 2. réduire l'asymétrie
                      ("std", StandardScaler())]), ["surface", "charges"]),  # 3. mettre à l'échelle
    ("cat", OneHotEncoder(handle_unknown="ignore"), ["ville"]),               # catégories sans ordre
    ("ord", OrdinalEncoder(categories=[["à rénover", "bon", "neuf"]]), ["etat"]),   # catégorie ordonnée
], remainder="passthrough")                                                   # les autres colonnes passent telles quelles

modele = Pipeline([("prep", preparation), ("reg", Ridge(alpha=1.0))])
X_app, X_test, y_app, y_test = train_test_split(logements, y, test_size=0.25, random_state=0)
modele.fit(X_app, y_app)                                                      # tout est appris sur l'entraînement
print(f"R² sur le test : {modele.score(X_test, y_test):.3f}")
print("Variables produites :", list(modele.named_steps["prep"].get_feature_names_out()))
```

**Ce qu'il faut remarquer**

- Chaque groupe de colonnes reçoit sa propre chaîne de transformations ; `remainder="passthrough"` conserve les colonnes non citées (ici `chambres`).
- `handle_unknown="ignore"` évite une erreur si une ville inconnue apparaît en production.
- L'état est encodé dans **son ordre réel** grâce à `categories=`.
- Un seul `fit` apprend médianes, moyennes, écarts-types et modalités sur l'entraînement : aucune fuite vers le test.

## Programme 2 : des variables par client à partir de transactions

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(6)
n = 5000
tx = pd.DataFrame({
    "client": rng.integers(1, 401, n),
    "date": pd.Timestamp("2025-01-01") + pd.to_timedelta(rng.integers(0, 330, n), "D"),
    "montant": rng.lognormal(5.3, 0.7, n).round(2),
    "categorie": rng.choice(["alimentaire", "maison", "loisirs"], n, p=[0.6, 0.25, 0.15]),
    "canal": rng.choice(["magasin", "web"], n, p=[0.7, 0.3]),
})
coupure = pd.Timestamp("2025-11-27")                          # on ne regarde que le passé de cette date

passe = tx[tx["date"] < coupure]
variables = passe.groupby("client").agg(
    nb_achats=("montant", "size"),
    montant_total=("montant", "sum"),
    montant_max=("montant", "max"),
    jours_depuis_dernier=("date", lambda d: (coupure - d.max()).days),
    anciennete_jours=("date", lambda d: (coupure - d.min()).days),
    part_web=("canal", lambda c: (c == "web").mean()),
)
variables["panier_moyen"] = variables["montant_total"] / variables["nb_achats"]
variables["frequence_mensuelle"] = variables["nb_achats"] / (variables["anciennete_jours"] / 30).clip(lower=1)
parts = pd.crosstab(passe["client"], passe["categorie"], normalize="index").add_prefix("part_")
variables = variables.join(parts)                              # part de chaque catégorie dans les achats
print(variables.round(2).head())
print("Colonnes :", list(variables.columns))
```

**Ce qu'il faut remarquer**

- La **date de coupure** sépare le passé (pour construire les variables) du futur (ce que l'on voudra prédire) : c'est la règle d'or contre les fuites temporelles.
- `agg` accepte des fonctions personnalisées (`lambda`) pour les récences et les proportions.
- Le tableau croisé normalisé ajoute la répartition des achats par catégorie, un bon résumé des habitudes du client.
