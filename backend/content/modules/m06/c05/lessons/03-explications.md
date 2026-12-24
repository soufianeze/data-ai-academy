---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Un RNN pas à pas

Faisons lire une séquence de 5 valeurs à un RNN de 3 neurones et observons son état caché.

```python-run
import numpy as np

rng = np.random.default_rng(0)
W_x = rng.normal(0, 0.8, (1, 3))                    # entrée (1 variable) → état (3 neurones)
W_h = rng.normal(0, 0.5, (3, 3))                    # état précédent → état
b = np.zeros(3)

sequence = np.array([0.5, -1.0, 0.8, 0.0, 0.3])
h = np.zeros(3)                                     # état initial
for t, x in enumerate(sequence):
    h = np.tanh(np.array([x]) @ W_x + h @ W_h + b)  # les mêmes poids à chaque pas
    print(f"pas {t} : x = {x:+.1f} → h = {np.round(h, 3)}")

h2 = np.zeros(3)
for x in sequence[::-1]:                            # la même séquence, à l'envers
    h2 = np.tanh(np.array([x]) @ W_x + h2 @ W_h + b)
print("État final à l'envers :", np.round(h2, 3))
```

L'état final dépend de **l'ordre** des valeurs : à l'envers, la même séquence donne un autre résumé. Le réseau n'a que 1 × 3 + 3 × 3 + 3 = 15 paramètres, quelle que soit la longueur de la séquence.

## Des fenêtres glissantes

```python-run
import numpy as np


def fenetres(serie, longueur, horizon=1):
    X, y = [], []
    for debut in range(len(serie) - longueur - horizon + 1):
        X.append(serie[debut:debut + longueur])
        y.append(serie[debut + longueur + horizon - 1])
    return np.array(X), np.array(y)


serie = np.arange(10) * 10
X, y = fenetres(serie, longueur=3)
for entree, cible in list(zip(X, y))[:3]:
    print(entree, "→", cible)
print("Nombre d'exemples :", len(X), "| forme pour un RNN :", X[..., None].shape)
X2, y2 = fenetres(serie, longueur=3, horizon=2)
print("Horizon 2 :", X2[0], "→", y2[0])
```

Une série de 10 points donne 7 fenêtres de longueur 3. Pour un RNN, on ajoute l'axe des variables : `(exemples, pas de temps, variables)`. Avec un horizon de 2, on prévoit la valeur deux pas plus loin.

## Une cellule LSTM

```python-run
import numpy as np


def sigmoide(z):
    return 1 / (1 + np.exp(-z))


def pas_lstm(x, h, c, W, b):
    z = np.concatenate([h, x]) @ W + b                 # les 4 blocs calculés en une fois
    n = len(h)
    f, i, o = sigmoide(z[:n]), sigmoide(z[n:2 * n]), sigmoide(z[2 * n:3 * n])
    candidat = np.tanh(z[3 * n:])
    c = f * c + i * candidat                           # mise à jour additive de la mémoire
    h = o * np.tanh(c)
    return h, c, f, i


n, d = 2, 1
W = np.zeros((n + d, 4 * n))
b = np.zeros(4 * n)
b[:n] = 5.0                                            # porte d'oubli ≈ 1 : on garde la mémoire
W[n:, n:2 * n] = 10.0                                  # porte d'entrée ouverte seulement si x > 0
b[n:2 * n] = -5.0
W[n:, 3 * n:] = 1.0                                    # le candidat recopie x
b[2 * n:3 * n] = 5.0                                   # porte de sortie ouverte

h, c = np.zeros(n), np.zeros(n)
for t, x in enumerate([0.9, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]):
    h, c, f, i = pas_lstm(np.array([x]), h, c, W, b)
    print(f"pas {t} : x = {x:.1f} | entrée {i[0]:.3f} | oubli {f[0]:.3f} | mémoire c = {c[0]:.3f}")
```

Au pas 0, la porte d'entrée s'ouvre et la cellule écrit 0,98 × tanh(0,9) ≈ 0,70. Ensuite, la porte d'entrée reste presque fermée et la porte d'oubli vaut 0,993 : la mémoire ne perd qu'environ 0,7 % par pas. Un RNN simple, lui, réécrit tout son état à chaque pas. Dans un vrai LSTM, ces poids sont appris.

## Les formes en PyTorch et Keras

```python
import torch
from torch import nn

lstm = nn.LSTM(input_size=3, hidden_size=32, num_layers=2, batch_first=True, dropout=0.2)
x = torch.randn(64, 48, 3)                  # 64 séquences de 48 pas, 3 variables
sorties, (h_n, c_n) = lstm(x)
print(sorties.shape)                        # (64, 48, 32) : l'état à chaque pas (dernière couche)
print(h_n.shape)                            # (2, 64, 32) : l'état final de chaque couche
prevision = nn.Linear(32, 1)(sorties[:, -1])   # plusieurs-vers-un : le dernier état
```

```python
from tensorflow import keras

modele = keras.Sequential([
    keras.Input(shape=(48, 3)),
    keras.layers.LSTM(32, return_sequences=True),   # renvoie toute la séquence pour la couche suivante
    keras.layers.LSTM(32),                          # ne renvoie que le dernier état
    keras.layers.Dense(1),
])
```
