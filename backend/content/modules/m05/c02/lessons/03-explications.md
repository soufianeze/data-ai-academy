---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Interpréter des coefficients

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(0)
n = 500
appart = pd.DataFrame({"surface": rng.uniform(40, 160, n), "etage": rng.integers(0, 10, n),
                       "quartier": rng.choice(["A", "B", "C"], n)})
appart["prix_k"] = (12 * appart["surface"] + 8 * appart["etage"]
                    + appart["quartier"].map({"A": 0, "B": 150, "C": -80}) + rng.normal(0, 60, n))

X = pd.get_dummies(appart[["surface", "etage", "quartier"]], columns=["quartier"], drop_first=True, dtype=int)
modele = LinearRegression().fit(X, appart["prix_k"])
print(pd.Series(modele.coef_, index=X.columns).round(1))
print("Constante :", round(modele.intercept_, 1))
```

- `surface` ≈ 12 : chaque m² supplémentaire ajoute environ 12 000 MAD, à étage et quartier égaux.
- `quartier_B` ≈ 150 : un appartement du quartier B vaut environ 150 000 MAD de plus que le même appartement du quartier A (la référence).

## Les résidus révèlent une relation non linéaire

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(1)
age = rng.uniform(18, 75, 400)
depense = 50 + 0.08 * (age - 45) ** 2 + rng.normal(0, 8, 400)

fig, axes = plt.subplots(1, 2, figsize=(11, 3.8))
for ax, (titre, X) in zip(axes, [("âge seul", age[:, None]), ("âge et âge²", np.column_stack([age, age ** 2]))]):
    m = LinearRegression().fit(X, depense)
    residus = depense - m.predict(X)
    ax.scatter(m.predict(X), residus, s=8)
    ax.axhline(0, color="black", linewidth=1)
    ax.set_title(f"{titre} : R² = {m.score(X, depense):.2f}")
    ax.set_xlabel("prédiction")
axes[0].set_ylabel("résidu")
plt.tight_layout()
plt.show()
```

Avec l'âge seul, les résidus dessinent une structure : le modèle se trompe systématiquement. Ajouter l'âge au carré la fait disparaître.

## La sigmoïde et les rapports de cotes

```python-run
import numpy as np
from sklearn.linear_model import LogisticRegression

rng = np.random.default_rng(2)
retard_paiement = rng.integers(0, 6, 3000)                       # nombre de retards passés
p_vrai = 1 / (1 + np.exp(-(-3 + 0.7 * retard_paiement)))
defaut = (rng.random(3000) < p_vrai).astype(int)

modele = LogisticRegression(C=1e12).fit(retard_paiement[:, None], defaut)   # C très grand : sans régularisation
beta = modele.coef_[0, 0]
print(f"Coefficient : {beta:.2f} ; rapport de cotes : {np.exp(beta):.2f}")
for k in [0, 2, 5]:
    print(f"{k} retards -> probabilité de défaut {modele.predict_proba([[k]])[0, 1]:.1%}")
```

Chaque retard passé multiplie les **cotes** de défaut par environ 2. Ce n'est pas la probabilité qui double : elle passe de 5 % à 15 % puis à 60 %.

## Le choix du seuil

```python-run
import numpy as np

rng = np.random.default_rng(3)
probas = rng.beta(1, 6, 1000)
vrais = (rng.random(1000) < probas).astype(int)
for seuil in [0.5, 0.3, 0.15]:
    alerte = probas >= seuil
    detectes = (alerte & (vrais == 1)).sum()
    print(f"Seuil {seuil:.2f} : {alerte.sum():>3} alertes, {detectes} vrais cas détectés sur {vrais.sum()}")
```

Baisser le seuil détecte plus de vrais cas, au prix de plus d'alertes à traiter. Le seuil se choisit selon le **coût** de chaque type d'erreur.

## Ridge et Lasso face à la colinéarité

```python-run
import numpy as np
from sklearn.linear_model import Lasso, LinearRegression, Ridge
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(4)
x1 = rng.normal(size=200)
x2 = x1 + rng.normal(0, 0.05, 200)                              # presque identique à x1
x3 = rng.normal(size=200)                                        # sans lien avec y
y = 3 * x1 + rng.normal(0, 1, 200)
X = StandardScaler().fit_transform(np.column_stack([x1, x2, x3]))

for nom, m in [("Moindres carrés", LinearRegression()), ("Ridge α=10", Ridge(alpha=10)), ("Lasso α=0.1", Lasso(alpha=0.1))]:
    print(f"{nom:<16}", np.round(m.fit(X, y).coef_, 2))
```

Les moindres carrés répartissent l'effet de façon instable entre deux variables presque identiques (coefficients parfois de signes opposés). Ridge partage l'effet ; Lasso en garde une seule et annule la variable inutile.
