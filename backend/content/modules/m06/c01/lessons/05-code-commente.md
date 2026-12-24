---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un perceptron multicouche écrit en NumPy, sous forme de classe : initialisation des poids, propagation avant matricielle pour un lot d'exemples, et comptage des paramètres. Les poids sont ici fixés au hasard : l'apprentissage fera l'objet du chapitre 2.

```python-run
import numpy as np


def relu(z):
    return np.maximum(0, z)


def softmax(z):
    e = np.exp(z - z.max(axis=1, keepdims=True))
    return e / e.sum(axis=1, keepdims=True)


class PerceptronMulticouche:
    def __init__(self, tailles, graine=0):
        rng = np.random.default_rng(graine)
        self.poids, self.biais = [], []
        for n_in, n_out in zip(tailles[:-1], tailles[1:]):                       # 1. une matrice par paire de couches
            self.poids.append(rng.normal(0, np.sqrt(2 / n_in), (n_in, n_out)))   # 2. initialisation de He, adaptée à ReLU
            self.biais.append(np.zeros(n_out))

    def nombre_parametres(self):
        return sum(W.size + b.size for W, b in zip(self.poids, self.biais))

    def propager(self, X):
        A = X
        for i, (W, b) in enumerate(zip(self.poids, self.biais)):
            Z = A @ W + b                                                        # 3. somme pondérée de tout le lot
            derniere = i == len(self.poids) - 1
            A = softmax(Z) if derniere else relu(Z)                              # 4. ReLU cachée, softmax en sortie
            print(f"couche {i + 1} : entrée {tuple(W.shape)[0]:>3} -> sortie {A.shape}")
        return A


reseau = PerceptronMulticouche([20, 64, 32, 3])                                  # 5. 20 variables, 2 couches cachées, 3 classes
print("Nombre de paramètres :", reseau.nombre_parametres())
X = np.random.default_rng(1).normal(size=(5, 20))                                # un lot de 5 exemples
probas = reseau.propager(X)
print(probas.round(3))
print("Somme des probabilités par exemple :", probas.sum(axis=1).round(6))
```

**Ce qu'il faut remarquer**

- Le nombre de paramètres : 20 × 64 + 64 + 64 × 32 + 32 + 32 × 3 + 3 = 3 523.
- Tout le lot est traité **en une seule multiplication matricielle** par couche : c'est ce qui rend l'entraînement efficace sur GPU.
- L'**initialisation** compte : des poids trop grands font exploser les activations, trop petits les font disparaître. L'écart-type $\sqrt{2/n_{in}}$ (initialisation de He) conserve à peu près la variance d'une couche ReLU à l'autre.
- Sans entraînement, les probabilités de sortie sont quelconques.

**Le même réseau en PyTorch et en Keras** (à exécuter localement) :

```python
import torch
from torch import nn

reseau = nn.Sequential(nn.Linear(20, 64), nn.ReLU(), nn.Linear(64, 32), nn.ReLU(), nn.Linear(32, 3))
print(sum(p.numel() for p in reseau.parameters()))      # 3523
probas = torch.softmax(reseau(torch.randn(5, 20)), dim=1)
```

```python
from tensorflow import keras

reseau = keras.Sequential([keras.Input(shape=(20,)), keras.layers.Dense(64, activation="relu"),
                           keras.layers.Dense(32, activation="relu"), keras.layers.Dense(3, activation="softmax")])
reseau.summary()                                         # 3 523 paramètres
```
