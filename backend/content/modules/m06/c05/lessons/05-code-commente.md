---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un RNN de prévision entraîné par **rétropropagation dans le temps**, programmé en NumPy pour voir chaque calcul, puis la version LSTM en PyTorch et en Keras.

## Le RNN et la BPTT (exécutable)

```python-run
import numpy as np

rng = np.random.default_rng(0)
t = np.arange(3000)
serie = np.sin(2 * np.pi * t / 50) + 0.5 * np.sin(2 * np.pi * t / 7) + rng.normal(0, 0.1, len(t))

L = 30                                                               # longueur des fenêtres
X = np.lib.stride_tricks.sliding_window_view(serie[:-1], L)[..., None]   # (exemples, 30 pas, 1 variable)
y = serie[L:]                                                        # la valeur qui suit chaque fenêtre
n_tr = 2000
X_tr, y_tr, X_te, y_te = X[:n_tr], y[:n_tr], X[n_tr:], y[n_tr:]     # découpe temporelle

H = 16                                                               # taille de l'état caché
W_x, W_h = rng.normal(0, 0.5, (1, H)), rng.normal(0, 1 / np.sqrt(H), (H, H))
b, W_s, b_s = np.zeros(H), rng.normal(0, 1 / np.sqrt(H), (H, 1)), np.zeros(1)
params = [W_x, W_h, b, W_s, b_s]


def avant(X):
    h = np.zeros((len(X), H))
    etats = [h]
    for k in range(X.shape[1]):                                      # un pas de temps à la fois
        h = np.tanh(X[:, k] @ W_x + h @ W_h + b)                     # mêmes poids à chaque pas
        etats.append(h)
    return etats, (h @ W_s + b_s).ravel()                            # prévision depuis le dernier état


m_adam, v_adam, pas = [np.zeros_like(p) for p in params], [np.zeros_like(p) for p in params], 0
for epoque in range(20):
    for idx in np.array_split(rng.permutation(n_tr), n_tr // 32):
        etats, pred = avant(X_tr[idx])
        d = (2 * (pred - y_tr[idx]) / len(idx))[:, None]             # dérivée de l'erreur quadratique
        g_Ws, g_bs = etats[-1].T @ d, d.sum(axis=0)
        dh = d @ W_s.T                                               # gradient vers le dernier état
        g_Wx, g_Wh, g_b = np.zeros_like(W_x), np.zeros_like(W_h), np.zeros_like(b)
        for k in reversed(range(L)):                                 # BPTT : on remonte le temps
            dz = dh * (1 - etats[k + 1] ** 2)                        # à travers tanh
            g_Wx += X_tr[idx, k].T @ dz                              # les gradients s'additionnent
            g_Wh += etats[k].T @ dz                                  # sur tous les pas (poids partagés)
            g_b += dz.sum(axis=0)
            dh = dz @ W_h.T                                          # vers l'état précédent
        grads = [g_Wx, g_Wh, g_b, g_Ws, g_bs]
        norme = np.sqrt(sum((g ** 2).sum() for g in grads))
        if norme > 1:                                                # écrêtage du gradient
            grads = [g / norme for g in grads]
        pas += 1
        for p, g, m, v in zip(params, grads, m_adam, v_adam):         # Adam
            m[...] = 0.9 * m + 0.1 * g
            v[...] = 0.999 * v + 0.001 * g ** 2
            p -= 0.005 * (m / (1 - 0.9 ** pas)) / (np.sqrt(v / (1 - 0.999 ** pas)) + 1e-8)
    if epoque % 5 == 4:
        print(f"époque {epoque + 1:>2} : erreur quadratique de test {np.mean((avant(X_te)[1] - y_te) ** 2):.4f}")

print(f"Référence naïve (dernière valeur) : {np.mean((X_te[:, -1, 0] - y_te) ** 2):.4f}")
print("Variance du bruit, plancher atteignable : 0.0100")
```

## La version PyTorch (LSTM)

```python
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

torch.manual_seed(0)


class Prevision(nn.Module):
    def __init__(self, n_variables, taille_etat=32):
        super().__init__()
        self.lstm = nn.LSTM(n_variables, taille_etat, num_layers=2, batch_first=True, dropout=0.1)
        self.sortie = nn.Linear(taille_etat, 1)

    def forward(self, x):                        # x : (lot, pas de temps, variables)
        sorties, _ = self.lstm(x)
        return self.sortie(sorties[:, -1]).squeeze(-1)     # plusieurs-vers-un


modele = Prevision(1)
charge = DataLoader(TensorDataset(torch.tensor(X_tr, dtype=torch.float32), torch.tensor(y_tr, dtype=torch.float32)),
                    batch_size=32, shuffle=True)                         # mélanger les fenêtres est permis
optimiseur = torch.optim.Adam(modele.parameters(), lr=5e-3)
for epoque in range(20):
    modele.train()
    for xb, yb in charge:
        optimiseur.zero_grad()
        perte = nn.functional.mse_loss(modele(xb), yb)
        perte.backward()                                                   # BPTT automatique
        nn.utils.clip_grad_norm_(modele.parameters(), 1.0)                  # écrêtage
        optimiseur.step()
```

## La version Keras

```python
from tensorflow import keras

modele = keras.Sequential([
    keras.Input(shape=(30, 1)),
    keras.layers.LSTM(32, return_sequences=True),
    keras.layers.LSTM(32),
    keras.layers.Dense(1),
])
modele.compile(optimizer=keras.optimizers.Adam(5e-3, clipnorm=1.0), loss="mse")
modele.fit(X_tr, y_tr, validation_split=0.1, epochs=20, batch_size=32,
           callbacks=[keras.callbacks.EarlyStopping(patience=3, restore_best_weights=True)])
```

**Ce qu'il faut remarquer**

- La BPTT est une boucle **à l'envers dans le temps** : les gradients des poids s'additionnent sur tous les pas, puisque les mêmes poids servent partout.
- `dh = dz @ W_h.T` multiplie le gradient par `W_h` à chaque pas : c'est l'origine de l'évanouissement ou de l'explosion (démonstration 1).
- Les **fenêtres** peuvent être mélangées pendant l'entraînement, mais le découpage entraînement / test doit rester **temporel**.
- Ici, le RNN divise l'erreur de la référence naïve par huit environ et approche le plancher du bruit. Une série aussi régulière serait aussi bien prévue par une simple régression linéaire sur la fenêtre : testez toujours une référence simple avant un réseau récurrent.
