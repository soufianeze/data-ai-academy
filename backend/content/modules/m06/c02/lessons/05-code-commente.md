---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un réseau à une couche cachée entraîné **entièrement en NumPy** : propagation avant, entropie croisée, rétropropagation, mini-lots et optimiseur Adam. C'est, en miniature, ce que fait PyTorch.

```python-run
import numpy as np
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split

X, y = load_digits(return_X_y=True)
X = X / 16                                                            # pixels entre 0 et 1
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)
Y_tr = np.eye(10)[y_tr]                                               # 1. encodage one-hot des classes

rng = np.random.default_rng(0)
params = {"W1": rng.normal(0, np.sqrt(2 / 64), (64, 64)), "b1": np.zeros(64),
          "W2": rng.normal(0, np.sqrt(2 / 64), (64, 10)), "b2": np.zeros(10)}
m_adam = {k: np.zeros_like(v) for k, v in params.items()}            # 2. moyennes mobiles d'Adam
v_adam = {k: np.zeros_like(v) for k, v in params.items()}


def propager(X, p):
    Z1 = X @ p["W1"] + p["b1"]
    A1 = np.maximum(0, Z1)
    Z2 = A1 @ p["W2"] + p["b2"]
    E = np.exp(Z2 - Z2.max(axis=1, keepdims=True))
    return Z1, A1, E / E.sum(axis=1, keepdims=True)


def gradients(X, Y, p):
    Z1, A1, P = propager(X, p)
    dZ2 = (P - Y) / len(X)                                            # 3. softmax + entropie croisée
    dA1 = dZ2 @ p["W2"].T
    dZ1 = dA1 * (Z1 > 0)                                              # 4. à travers la ReLU
    return {"W2": A1.T @ dZ2, "b2": dZ2.sum(axis=0), "W1": X.T @ dZ1, "b1": dZ1.sum(axis=0)}


eta, b1_, b2_, t = 0.002, 0.9, 0.999, 0
for epoque in range(1, 31):
    ordre = rng.permutation(len(X_tr))
    for debut in range(0, len(X_tr), 64):                             # 5. mini-lots de 64 exemples
        idx = ordre[debut:debut + 64]
        g = gradients(X_tr[idx], Y_tr[idx], params)
        t += 1
        for k in params:                                              # 6. mise à jour Adam
            m_adam[k] = b1_ * m_adam[k] + (1 - b1_) * g[k]
            v_adam[k] = b2_ * v_adam[k] + (1 - b2_) * g[k] ** 2
            m_hat, v_hat = m_adam[k] / (1 - b1_ ** t), v_adam[k] / (1 - b2_ ** t)
            params[k] -= eta * m_hat / (np.sqrt(v_hat) + 1e-8)
    if epoque % 10 == 0:
        P = propager(X_tr, params)[2]
        perte = -np.log(P[np.arange(len(y_tr)), y_tr]).mean()
        exactitude = (propager(X_te, params)[2].argmax(axis=1) == y_te).mean()
        print(f"époque {epoque:>2} : perte d'entraînement {perte:.4f} | exactitude de test {exactitude:.3f}")
```

**Ce qu'il faut remarquer**

- Le gradient de sortie `(P - Y) / m` combine softmax et entropie croisée en une seule expression simple.
- `Z1 > 0` est la dérivée de ReLU : un masque de 0 et de 1.
- Adam corrige le biais de ses moyennes mobiles au début (`1 - b1_ ** t`) puis adapte le pas de chaque paramètre.
- En trente époques, ce réseau de 4 810 paramètres reconnaît la très grande majorité des chiffres du test.

**Le même entraînement en PyTorch** (à exécuter localement) :

```python
import torch
from torch import nn

modele = nn.Sequential(nn.Linear(64, 64), nn.ReLU(), nn.Linear(64, 10))
optimiseur = torch.optim.Adam(modele.parameters(), lr=0.002)
perte_fn = nn.CrossEntropyLoss()                    # softmax + entropie croisée
Xt, yt = torch.tensor(X_tr, dtype=torch.float32), torch.tensor(y_tr)
for epoque in range(30):
    for idx in torch.randperm(len(Xt)).split(64):
        optimiseur.zero_grad()
        perte = perte_fn(modele(Xt[idx]), yt[idx])
        perte.backward()                            # rétropropagation automatique
        optimiseur.step()
```
