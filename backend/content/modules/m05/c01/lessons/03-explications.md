---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Règles écrites contre règles apprises

```python-run
import numpy as np
from sklearn.tree import DecisionTreeClassifier

rng = np.random.default_rng(0)
montant = rng.gamma(2, 1500, 2000)
heure = rng.integers(0, 24, 2000)
fraude = ((montant > 6000) & ((heure < 6) | (heure > 22))) | (rng.random(2000) < 0.01)
X = np.column_stack([montant, heure])

regle_manuelle = montant > 8000                                  # une règle écrite à la main
print(f"Règle manuelle : {np.mean(regle_manuelle == fraude):.1%} de décisions correctes")

arbre = DecisionTreeClassifier(max_depth=3, random_state=0).fit(X, fraude)   # une règle apprise
print(f"Règle apprise : {arbre.score(X, fraude):.1%} de décisions correctes")
```

L'arbre découvre seul que l'**heure** compte autant que le montant. (Nous l'avons évalué sur ses propres données d'entraînement : la suite montre pourquoi il ne faut pas le faire.)

## Le découpage entraînement / test

```python-run
import numpy as np
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(1)
X = rng.normal(size=(1000, 3))
y = (rng.random(1000) < 0.08).astype(int)                         # 8 % de classe positive

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=0)
print(f"Sans stratification : {y_tr.mean():.1%} en entraînement, {y_te.mean():.1%} en test")
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=0, stratify=y)
print(f"Avec stratification : {y_tr.mean():.1%} en entraînement, {y_te.mean():.1%} en test")
```

Avec une classe rare, un découpage au hasard peut déséquilibrer les jeux ; `stratify=y` garantit les mêmes proportions.

## Sous-apprentissage et sur-apprentissage

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures

rng = np.random.default_rng(2)
x = np.sort(rng.uniform(0, 1, 25))
y = np.sin(2 * np.pi * x) + rng.normal(0, 0.25, 25)
x_test = rng.uniform(0, 1, 200)
y_test = np.sin(2 * np.pi * x_test) + rng.normal(0, 0.25, 200)
grille = np.linspace(0, 1, 300)

fig, axes = plt.subplots(1, 3, figsize=(14, 3.8), sharey=True)
for ax, degre, nom in zip(axes, [1, 4, 15], ["sous-apprentissage", "bon compromis", "sur-apprentissage"]):
    modele = make_pipeline(PolynomialFeatures(degre), LinearRegression()).fit(x[:, None], y)
    err_tr = np.mean((modele.predict(x[:, None]) - y) ** 2)
    err_te = np.mean((modele.predict(x_test[:, None]) - y_test) ** 2)
    ax.scatter(x, y, s=15, color="#1f5fa8")
    ax.plot(grille, modele.predict(grille[:, None]), color="#d95f02")
    ax.set_ylim(-2, 2)
    ax.set_title(f"degré {degre} ({nom})\nerreur entraînement {err_tr:.3f} | test {err_te:.3f}", fontsize=9)
plt.tight_layout()
plt.show()
```

- Degré 1 : erreurs élevées partout (biais).
- Degré 4 : erreurs faibles et proches.
- Degré 15 : erreur d'entraînement minuscule, erreur de test qui explose (variance).

## Une référence avant tout

```python-run
import numpy as np
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(3)
X = rng.normal(size=(2000, 4))
y = (X[:, 0] + rng.normal(0, 2, 2000) > 3.2).astype(int)          # environ 5 % de départs
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)

reference = DummyClassifier(strategy="most_frequent").fit(X_tr, y_tr)
modele = LogisticRegression().fit(X_tr, y_tr)
print(f"Part de la classe positive : {y.mean():.1%}")
print(f"Exactitude de la référence : {reference.score(X_te, y_te):.1%}")
print(f"Exactitude du modèle       : {modele.score(X_te, y_te):.1%}")
```

Le modèle bat à peine la référence qui prédit toujours « ne part pas ». L'exactitude est trompeuse pour des classes déséquilibrées ; le chapitre 7 présente des métriques plus adaptées.
