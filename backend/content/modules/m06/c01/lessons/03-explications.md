---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Un neurone, à la main

```python-run
import numpy as np

x = np.array([0.8, 0.2, 0.5])          # trois entrées : par exemple ancienneté, réclamations, usage (normalisés)
w = np.array([-1.5, 2.0, -0.7])        # les poids
b = 0.3                                # le biais

z = x @ w + b                          # la somme pondérée
a = 1 / (1 + np.exp(-z))               # l'activation sigmoïde
print(f"z = {z:.3f}, sortie = {a:.3f}")
```

Avec une sigmoïde, la sortie s'interprète comme une probabilité : ce neurone est exactement une régression logistique.

## Le perceptron apprend… et échoue sur XOR

```python-run
import numpy as np


def entrainer_perceptron(X, y, eta=0.1, epoques=50):
    w, b = np.zeros(X.shape[1]), 0.0
    for _ in range(epoques):
        erreurs = 0
        for xi, yi in zip(X, y):
            pred = int(xi @ w + b >= 0)
            w += eta * (yi - pred) * xi
            b += eta * (yi - pred)
            erreurs += int(pred != yi)
        if erreurs == 0:
            break
    return w, b, erreurs


X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
for nom, y in [("ET", np.array([0, 0, 0, 1])), ("OU", np.array([0, 1, 1, 1])), ("OU exclusif", np.array([0, 1, 1, 0]))]:
    w, b, erreurs = entrainer_perceptron(X, y)
    print(f"{nom:<12} poids {w}, biais {b:+.1f} -> erreurs restantes : {erreurs}")
```

Le ET et le OU sont linéairement séparables : le perceptron trouve une droite. Pour le OU exclusif, il reste toujours des erreurs.

## Une couche cachée résout XOR

```python-run
import numpy as np

relu = lambda z: np.maximum(0, z)
X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])

W1 = np.array([[1.0, 1.0],              # deux neurones cachés
               [1.0, 1.0]])
b1 = np.array([0.0, -1.0])
W2 = np.array([1.0, -2.0])              # un neurone de sortie
b2 = 0.0

H = relu(X @ W1 + b1)                   # couche cachée : h1 = x1 + x2, h2 = max(0, x1 + x2 - 1)
sortie = H @ W2 + b2                    # sortie : h1 - 2 h2
print("Couche cachée :\n", H)
print("Sortie :", sortie)
```

Les deux neurones cachés transforment les points : dans ce nouvel espace, un simple neurone linéaire suffit. C'est l'idée fondamentale du deep learning : les couches cachées **apprennent une représentation** où le problème devient simple.

## Les fonctions d'activation

```python-run
import matplotlib.pyplot as plt
import numpy as np

z = np.linspace(-5, 5, 200)
fonctions = {"sigmoïde": 1 / (1 + np.exp(-z)), "tanh": np.tanh(z), "ReLU": np.maximum(0, z)}
fig, axes = plt.subplots(1, 2, figsize=(11, 3.8))
for nom, f in fonctions.items():
    axes[0].plot(z, f, label=nom)
    axes[1].plot(z, np.gradient(f, z), label=nom)
axes[0].set_title("Activation")
axes[1].set_title("Dérivée")
for ax in axes:
    ax.axhline(0, color="grey", lw=0.5)
    ax.legend()
plt.tight_layout()
plt.show()
```

La dérivée de la sigmoïde ne dépasse jamais 0,25 et tend vers 0 aux extrémités : c'est la **saturation**. Celle de la ReLU vaut 1 pour toute valeur positive.

## Softmax : des scores aux probabilités

```python-run
import numpy as np


def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))      # soustraire le maximum évite les dépassements
    return e / e.sum(axis=-1, keepdims=True)


scores = np.array([[2.0, 1.0, 0.1],
                   [0.5, 0.5, 3.0]])
p = softmax(scores)
print(p.round(3))
print("Sommes par ligne :", p.sum(axis=1))
print("Classe prédite :", p.argmax(axis=1))
```

Softmax transforme les scores d'une couche de sortie en probabilités positives de somme 1. Soustraire le maximum ne change pas le résultat mais évite que $e^{z}$ dépasse la capacité des nombres flottants.
