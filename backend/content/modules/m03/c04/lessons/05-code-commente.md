---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : la régression linéaire par l'algèbre

La régression multiple se résout par l'algèbre linéaire : on cherche le vecteur $\beta$ qui minimise $\|y - X\beta\|^2$. Sa solution s'écrit $\beta = (X^\top X)^{-1} X^\top y$ ; en pratique, on utilise `np.linalg.lstsq`, plus stable numériquement.

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(4)
n = 120
donnees = pd.DataFrame({
    "surface": rng.uniform(30, 150, n),
    "anciennete": rng.uniform(0, 40, n),
})
donnees["loyer"] = 800 + 55 * donnees["surface"] - 25 * donnees["anciennete"] + rng.normal(0, 400, n)

X = np.column_stack([np.ones(n), donnees[["surface", "anciennete"]].to_numpy()])   # colonne de 1 : la constante
y = donnees["loyer"].to_numpy()
beta, *_ = np.linalg.lstsq(X, y, rcond=None)                 # moindres carrés
predictions = X @ beta
residus = y - predictions
r2 = 1 - (residus ** 2).sum() / ((y - y.mean()) ** 2).sum()

print(f"loyer ≈ {beta[0]:.0f} + {beta[1]:.1f} × surface {beta[2]:+.1f} × ancienneté")
print(f"R² = {r2:.3f}")
print(f"Écart-type des résidus : {residus.std(ddof=3):.0f} MAD")     # n - 3 paramètres estimés
print(f"Loyer prédit pour 80 m², 10 ans : {np.array([1, 80, 10]) @ beta:.0f} MAD")
beta_formule = np.linalg.inv(X.T @ X) @ X.T @ y              # la formule fermée, pour vérifier
print("Même résultat avec (XᵀX)⁻¹Xᵀy :", np.allclose(beta, beta_formule))
```

**Ce qu'il faut remarquer**

- La colonne de 1 dans $X$ permet d'estimer la constante comme un coefficient ordinaire.
- `X @ beta` calcule toutes les prédictions en un produit matriciel ; le chapitre 6 détaillera ces opérations.
- L'écart-type des résidus (environ 400 MAD, l'erreur introduite à la simulation) donne l'**ordre de grandeur de l'erreur** d'une prédiction, plus parlant pour un client que le R².

## Programme 2 : une régression complète avec scikit-learn

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score

rng = np.random.default_rng(8)
n = 300
voitures = pd.DataFrame({
    "age": rng.integers(0, 15, n),
    "km": rng.uniform(5_000, 250_000, n).round(-3),
    "carburant": rng.choice(["diesel", "essence", "hybride"], n, p=[0.5, 0.35, 0.15]),
})
prime = voitures["carburant"].map({"diesel": 0.0, "essence": -0.05, "hybride": 0.12})
voitures["prix"] = (250_000 * np.exp(-0.09 * voitures["age"] - 0.0000015 * voitures["km"] + prime)
                    * rng.lognormal(0, 0.08, n)).round(-2)

X = pd.get_dummies(voitures[["age", "km", "carburant"]], drop_first=True, dtype=float)   # diesel en référence
y = np.log(voitures["prix"])                                 # relation multiplicative : on modélise le log du prix
modele = LinearRegression().fit(X, y)

coefficients = pd.Series(modele.coef_, index=X.columns)
print((100 * (np.exp(coefficients) - 1)).round(2).rename("effet en % sur le prix"))
prix_predit = np.exp(modele.predict(X))                      # retour à l'échelle des prix
print(f"R² (log) : {r2_score(y, modele.predict(X)):.3f}")
print(f"Erreur absolue moyenne : {mean_absolute_error(voitures['prix'], prix_predit):,.0f} MAD")
```

**Ce qu'il faut remarquer**

- Modéliser le **logarithme** du prix rend les effets multiplicatifs : chaque année d'âge enlève un **pourcentage** du prix, ce qui est réaliste.
- $100 \times (e^{a} - 1)$ convertit un coefficient sur le log en effet en pourcentage : environ -8,6 % par année et +12,7 % pour un hybride par rapport à un diesel équivalent.
- L'erreur absolue moyenne, en MAD, est l'indicateur à communiquer à un utilisateur ; le R² sert surtout à comparer des modèles.
