---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Une différentiation automatique miniature

Pour comprendre ce que fait `backward()`, construisons un minuscule moteur de différentiation automatique sur des nombres. Chaque opération mémorise ses entrées et la règle de dérivation locale ; `retropropager` parcourt le graphe à l'envers.

```python-run
import math


class Valeur:
    def __init__(self, donnee, parents=(), derivees_locales=()):
        self.donnee, self.grad = donnee, 0.0
        self.parents, self.derivees_locales = parents, derivees_locales

    def __add__(self, autre):
        autre = autre if isinstance(autre, Valeur) else Valeur(autre)
        return Valeur(self.donnee + autre.donnee, (self, autre), (1.0, 1.0))

    def __mul__(self, autre):
        autre = autre if isinstance(autre, Valeur) else Valeur(autre)
        return Valeur(self.donnee * autre.donnee, (self, autre), (autre.donnee, self.donnee))

    def exp(self):
        e = math.exp(self.donnee)
        return Valeur(e, (self,), (e,))

    def retropropager(self):
        ordre, vus = [], set()
        def visiter(v):                                      # tri topologique du graphe
            if id(v) not in vus:
                vus.add(id(v))
                for p in v.parents:
                    visiter(p)
                ordre.append(v)
        visiter(self)
        self.grad = 1.0
        for v in reversed(ordre):                            # de la sortie vers les entrées
            for parent, locale in zip(v.parents, v.derivees_locales):
                parent.grad += locale * v.grad               # dérivation en chaîne, accumulée


w, x, b = Valeur(2.0), Valeur(3.0), Valeur(-1.0)
z = w * x + b                                                # z = 5
y = (z * -1.0).exp()                                         # y = e^(-z)
y.retropropager()
print(f"y = {y.donnee:.5f}")
print(f"dy/dw = {w.grad:.5f} (attendu -x e^(-z) = {-3 * math.exp(-5):.5f})")
print(f"dy/db = {b.grad:.5f} (attendu -e^(-z) = {-math.exp(-5):.5f})")
```

PyTorch fait exactement cela, mais sur des tenseurs et pour des centaines d'opérations différentes. Remarquez le `+=` : les gradients **s'accumulent**, d'où le `zero_grad()` obligatoire avant chaque pas.

## Dataset et DataLoader

```python-run
import numpy as np


class JeuDeDonnees:                                          # l'équivalent d'un torch.utils.data.Dataset
    def __init__(self, X, y):
        self.X, self.y = X, y

    def __len__(self):
        return len(self.X)

    def __getitem__(self, i):
        return self.X[i], self.y[i]


def chargeur(jeu, taille_lot, melanger, rng):              # l'équivalent d'un DataLoader
    indices = rng.permutation(len(jeu)) if melanger else np.arange(len(jeu))
    for debut in range(0, len(jeu), taille_lot):
        idx = indices[debut:debut + taille_lot]
        yield jeu.X[idx], jeu.y[idx]


rng = np.random.default_rng(0)
jeu = JeuDeDonnees(np.arange(10).reshape(10, 1), np.arange(10) % 2)
print("Nombre d'exemples :", len(jeu), "| exemple 3 :", jeu[3])
for X_lot, y_lot in chargeur(jeu, 4, True, rng):
    print("lot :", X_lot.ravel(), "cibles :", y_lot)
```

Le dernier lot est plus petit (2 exemples sur 10 avec des lots de 4). En PyTorch, `DataLoader(jeu, batch_size=4, shuffle=True, drop_last=False)` se comporte de même.

## Le même modèle dans les deux frameworks

Les deux définitions suivantes décrivent le même réseau ; elles sont à exécuter localement.

```python
import torch
from torch import nn


class Classifieur(nn.Module):
    def __init__(self, n_entrees, n_classes):
        super().__init__()
        self.reseau = nn.Sequential(nn.Linear(n_entrees, 128), nn.ReLU(), nn.Dropout(0.2),
                                    nn.Linear(128, 64), nn.ReLU(), nn.Linear(64, n_classes))

    def forward(self, x):
        return self.reseau(x)            # des scores (logits) : CrossEntropyLoss applique softmax


modele = Classifieur(20, 3)
```

```python
from tensorflow import keras

modele = keras.Sequential([
    keras.Input(shape=(20,)),
    keras.layers.Dense(128, activation="relu"),
    keras.layers.Dropout(0.2),
    keras.layers.Dense(64, activation="relu"),
    keras.layers.Dense(3, activation="softmax"),
])
```

Différence importante : en PyTorch, la sortie est généralement composée de **scores bruts** (*logits*) et `nn.CrossEntropyLoss` applique le softmax ; en Keras, on met souvent le softmax dans la dernière couche avec la perte `sparse_categorical_crossentropy`.

## Sauvegarder et recharger des poids

```python-run
import io

import numpy as np

rng = np.random.default_rng(0)
etat = {"couche1.W": rng.normal(size=(4, 3)), "couche1.b": np.zeros(3), "couche2.W": rng.normal(size=(3, 2))}

tampon = io.BytesIO()                                        # un fichier en mémoire
np.savez(tampon, **etat)                                     # l'équivalent de torch.save(modele.state_dict(), ...)
tampon.seek(0)
recharge = dict(np.load(tampon))
print("Clés :", sorted(recharge))
print("Identiques :", all(np.array_equal(etat[k], recharge[k]) for k in etat))
```

Un dictionnaire d'état associe un **nom** à chaque tableau de paramètres. Pour recharger, on recrée l'architecture puis on y copie les tableaux : `modele.load_state_dict(torch.load("modele.pt"))`.
