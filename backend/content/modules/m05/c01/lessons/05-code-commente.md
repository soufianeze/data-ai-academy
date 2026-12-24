---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un premier projet complet : prédire le prix de location de bureaux, de la séparation des données à l'évaluation finale.

```python-run
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

rng = np.random.default_rng(10)
n = 800
bureaux = pd.DataFrame({
    "surface": rng.uniform(40, 400, n).round(),
    "etage": rng.integers(0, 12, n),
    "quartier": rng.choice(["Centre", "Affaires", "Périphérie"], n, p=[0.3, 0.3, 0.4]),
    "parking": rng.random(n) < 0.5,
})
prix_m2 = bureaux["quartier"].map({"Centre": 160, "Affaires": 190, "Périphérie": 95})
bureaux["loyer"] = (bureaux["surface"] * prix_m2 * (1 + 0.01 * bureaux["etage"]) + 1500 * bureaux["parking"]
                    + rng.normal(0, 2500, n)).round(-1)

X = bureaux.drop(columns="loyer")                                   # 1. séparer les variables explicatives…
y = bureaux["loyer"]                                                 # … et la cible
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42)   # 2. mettre le test de côté

reference = DummyRegressor(strategy="mean").fit(X_tr, y_tr)          # 3. la référence : prédire la moyenne

preparation = ColumnTransformer([                                    # 4. la préparation, apprise sur l'entraînement
    ("num", StandardScaler(), ["surface", "etage"]),
    ("cat", OneHotEncoder(handle_unknown="ignore"), ["quartier"]),
    ("bool", "passthrough", ["parking"]),
])
modele = Pipeline([("prep", preparation), ("reg", LinearRegression())])
modele.fit(X_tr, y_tr)                                               # 5. apprendre : fit sur l'entraînement seulement

for nom, m in [("référence", reference), ("régression", modele)]:    # 6. comparer sur l'entraînement et le test
    mae_tr = mean_absolute_error(y_tr, m.predict(X_tr))
    mae_te = mean_absolute_error(y_te, m.predict(X_te))
    print(f"{nom:<11} erreur absolue moyenne : entraînement {mae_tr:,.0f} MAD | test {mae_te:,.0f} MAD")

nouveau = pd.DataFrame({"surface": [120], "etage": [5], "quartier": ["Affaires"], "parking": [True]})
print(f"Loyer prédit pour un nouveau bureau : {modele.predict(nouveau)[0]:,.0f} MAD")   # 7. utiliser le modèle
```

**Ce qu'il faut remarquer**

- Le jeu de test est séparé **avant** tout apprentissage, et le `Pipeline` garantit que la standardisation et l'encodage sont appris sur l'entraînement seulement.
- La référence situe la performance : passer d'une erreur de plusieurs milliers de dirhams à une erreur bien plus faible montre l'apport réel du modèle.
- Les erreurs d'entraînement et de test sont **proches** : pas de sur-apprentissage.
- La relation réelle contient un produit (surface × prix au m² du quartier) qu'une régression linéaire ne capte qu'imparfaitement ; les chapitres suivants présentent des modèles qui y parviennent mieux.
