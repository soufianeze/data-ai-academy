---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : frontière linéaire contre réseau

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import make_moons
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier

X, y = make_moons(n_samples=400, noise=0.2, random_state=0)
xx, yy = np.meshgrid(np.linspace(-1.5, 2.5, 200), np.linspace(-1, 1.5, 200))
grille = np.c_[xx.ravel(), yy.ravel()]
modeles = {"Régression logistique (1 neurone)": LogisticRegression(),
           "MLP (2 couches cachées de 16 neurones)": MLPClassifier(hidden_layer_sizes=(16, 16), max_iter=2000, random_state=0)}
fig, axes = plt.subplots(1, 2, figsize=(12, 4))
for ax, (nom, m) in zip(axes, modeles.items()):
    m.fit(X, y)
    ax.contourf(xx, yy, m.predict_proba(grille)[:, 1].reshape(xx.shape), levels=20, cmap="RdBu", alpha=0.6)
    ax.scatter(X[:, 0], X[:, 1], c=y, cmap="RdBu", edgecolor="k", s=15)
    ax.set_title(f"{nom}\nexactitude {m.score(X, y):.0%}")
plt.tight_layout()
plt.show()
```

Un seul neurone trace une droite ; le réseau à couches cachées épouse la forme des deux lunes.

**Défi** : essayez `hidden_layer_sizes=(2,)`, `(4,)` et `(64, 64)`. Comment évolue la frontière ?

## Démonstration 2 : empiler des couches linéaires ne sert à rien

```python-run
import numpy as np

rng = np.random.default_rng(0)
W1, W2, W3 = rng.normal(size=(4, 8)), rng.normal(size=(8, 8)), rng.normal(size=(8, 2))
X = rng.normal(size=(5, 4))

trois_couches = X @ W1 @ W2 @ W3                 # trois couches sans activation
une_couche = X @ (W1 @ W2 @ W3)                  # une seule couche équivalente
print("Identiques :", np.allclose(trois_couches, une_couche))
relu = lambda z: np.maximum(0, z)
avec_relu = relu(relu(X @ W1) @ W2) @ W3
print("Avec ReLU, identiques :", np.allclose(avec_relu, une_couche))
```

Sans activation, trois couches se réduisent à une seule matrice : le réseau reste linéaire. Les activations non linéaires sont ce qui donne de la profondeur au réseau.

**Défi** : vérifiez qu'avec une activation identité ($f(z) = z$) le résultat est le même que sans activation.

## Démonstration 3 : la courbe d'apprentissage d'un MLP

```python-run
import matplotlib.pyplot as plt
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

X, y = load_digits(return_X_y=True)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)
scaler = StandardScaler().fit(X_tr)
mlp = MLPClassifier(hidden_layer_sizes=(64,), max_iter=200, early_stopping=True, validation_fraction=0.15,
                    n_iter_no_change=15, random_state=0).fit(scaler.transform(X_tr), y_tr)
fig, ax1 = plt.subplots(figsize=(8, 4))
ax1.plot(mlp.loss_curve_, label="perte d'entraînement")
ax2 = ax1.twinx()
ax2.plot(mlp.validation_scores_, color="#d95f02", label="exactitude de validation")
ax1.set_xlabel("époque")
ax1.set_ylabel("perte")
ax2.set_ylabel("exactitude")
fig.legend(loc="center right")
plt.title(f"Arrêt après {mlp.n_iter_} époques, exactitude de test {mlp.score(scaler.transform(X_te), y_te):.1%}")
plt.show()
```

Une **époque** est un passage complet sur les données d'entraînement. La perte diminue au fil des époques ; l'arrêt anticipé stoppe l'entraînement quand l'exactitude de validation ne progresse plus.

**Défi** : retirez la standardisation. Combien d'époques faut-il, et quelle exactitude obtient-on ?
