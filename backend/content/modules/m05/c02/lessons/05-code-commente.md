---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Deux programmes : une régression linéaire régularisée avec choix de α par validation croisée, puis une régression logistique interprétée.

## Programme 1 : Ridge et Lasso avec validation croisée

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LassoCV, LinearRegression, RidgeCV
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(11)
n, p = 150, 40                                                   # peu d'observations, beaucoup de variables
X = pd.DataFrame(rng.normal(size=(n, p)), columns=[f"v{i:02d}" for i in range(p)])
y = 4 * X["v00"] - 3 * X["v01"] + 2 * X["v02"] + rng.normal(0, 2, n)   # seules 3 variables comptent
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0)

alphas = np.logspace(-3, 2, 30)                                  # les forces de régularisation essayées
modeles = {
    "Moindres carrés": make_pipeline(StandardScaler(), LinearRegression()),
    "Ridge": make_pipeline(StandardScaler(), RidgeCV(alphas=alphas)),           # α choisi par validation croisée interne
    "Lasso": make_pipeline(StandardScaler(), LassoCV(alphas=alphas, cv=5, random_state=0)),
}
for nom, m in modeles.items():
    m.fit(X_tr, y_tr)
    print(f"{nom:<16} R² entraînement {m.score(X_tr, y_tr):.3f} | test {m.score(X_te, y_te):.3f}")

lasso = modeles["Lasso"][-1]                                     # la dernière étape du pipeline
coefs = pd.Series(lasso.coef_, index=X.columns)
print(f"α retenu par le Lasso : {lasso.alpha_:.3f}")
print(f"Variables conservées ({(coefs != 0).sum()}) :", coefs[coefs != 0].round(2).to_dict())
```

**Ce qu'il faut remarquer**

- Avec 40 variables pour 105 observations d'entraînement, les moindres carrés sur-apprennent : l'écart entre R² d'entraînement et de test est important.
- `RidgeCV` et `LassoCV` choisissent α automatiquement par validation croisée **sur l'entraînement**.
- Le Lasso retrouve les variables v00, v01, v02 (et éventuellement quelques variables de bruit avec de petits coefficients).

## Programme 2 : une régression logistique interprétée

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(12)
n = 4000
clients = pd.DataFrame({"anciennete_mois": rng.integers(1, 72, n), "appels_sav": rng.poisson(1.2, n),
                        "facture_mad": rng.normal(250, 60, n).round()})
score = -1.0 - 0.04 * clients["anciennete_mois"] + 0.5 * clients["appels_sav"] + 0.004 * (clients["facture_mad"] - 250)
clients["resiliation"] = (rng.random(n) < 1 / (1 + np.exp(-score))).astype(int)

X, y = clients.drop(columns="resiliation"), clients["resiliation"]
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)
modele = make_pipeline(StandardScaler(), LogisticRegression()).fit(X_tr, y_tr)

coefs = pd.Series(modele[-1].coef_[0], index=X.columns)          # coefficients pour une hausse d'un écart-type
print(pd.DataFrame({"coefficient": coefs.round(2), "rapport_de_cotes": np.exp(coefs).round(2)}))

probas = modele.predict_proba(X_te)[:, 1]                        # probabilité de résiliation
print(f"Exactitude au seuil 0,5 : {modele.score(X_te, y_te):.1%}")
print("Trois clients les plus à risque :")
print(X_te.assign(proba=probas.round(2)).nlargest(3, "proba"))
```

**Ce qu'il faut remarquer**

- Après standardisation, les rapports de cotes se comparent : une hausse d'un écart-type d'ancienneté divise fortement les cotes de résiliation, une hausse d'un écart-type d'appels au SAV les multiplie.
- `predict_proba` renvoie des probabilités : on peut **classer** les clients par risque et cibler les plus menacés, sans choisir de seuil.
