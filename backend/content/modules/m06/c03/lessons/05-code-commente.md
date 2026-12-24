---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

La boucle d'entraînement PyTorch complète, commentée, à exécuter localement. Elle est précédée de sa **réplique NumPy exécutable** : mêmes étapes, mêmes noms, pour voir chaque calcul.

## La réplique exécutable

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=3000, n_features=20, n_informative=10, n_classes=3, random_state=0)
X_tr, X_val, y_tr, y_val = train_test_split(X, y, test_size=0.2, random_state=0, stratify=y)
moy, ec = X_tr.mean(axis=0), X_tr.std(axis=0)
X_tr, X_val = (X_tr - moy) / ec, (X_val - moy) / ec              # 1. normalisation (statistiques d'entraînement)


class Lineaire:                                                  # nn.Linear
    def __init__(self, n_in, n_out, rng):
        self.W = rng.normal(0, np.sqrt(2 / n_in), (n_in, n_out)); self.b = np.zeros(n_out)
    def __call__(self, x):
        self.x = x
        return x @ self.W + self.b
    def arriere(self, d):
        self.dW, self.db = self.x.T @ d, d.sum(axis=0)
        return d @ self.W.T


rng = np.random.default_rng(0)
c1, c2 = Lineaire(20, 64, rng), Lineaire(64, 3, rng)


def modele(x):                                                   # forward()
    global z1
    z1 = c1(x)
    return c2(np.maximum(0, z1))


def perte_fn(logits, cibles):                                    # nn.CrossEntropyLoss
    E = np.exp(logits - logits.max(axis=1, keepdims=True)); P = E / E.sum(axis=1, keepdims=True)
    d = P.copy(); d[np.arange(len(cibles)), cibles] -= 1
    return -np.log(P[np.arange(len(cibles)), cibles]).mean(), d / len(cibles)


historique = []
for epoque in range(15):
    ordre = rng.permutation(len(X_tr))                           # 2. DataLoader(shuffle=True)
    for debut in range(0, len(X_tr), 64):
        idx = ordre[debut:debut + 64]
        logits = modele(X_tr[idx])                               # 3. propagation avant
        perte, d = perte_fn(logits, y_tr[idx])                   # 4. perte
        c1.arriere(c2.arriere(d) * (z1 > 0))                     # 5. perte.backward()
        for c in (c1, c2):                                       # 6. optimiseur.step() (SGD)
            c.W -= 0.05 * c.dW; c.b -= 0.05 * c.db
    perte_val, _ = perte_fn(modele(X_val), y_val)                # 7. évaluation (sans mise à jour)
    exact_val = (modele(X_val).argmax(axis=1) == y_val).mean()
    historique.append((perte_val, exact_val))
    if epoque % 5 == 4:
        print(f"époque {epoque + 1:>2} : perte de validation {perte_val:.3f} | exactitude {exact_val:.3f}")
```

## La version PyTorch

```python
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

torch.manual_seed(0)                                                         # reproductibilité
appareil = "cuda" if torch.cuda.is_available() else "cpu"

jeu_tr = TensorDataset(torch.tensor(X_tr, dtype=torch.float32), torch.tensor(y_tr))
jeu_val = TensorDataset(torch.tensor(X_val, dtype=torch.float32), torch.tensor(y_val))
charge_tr = DataLoader(jeu_tr, batch_size=64, shuffle=True)                  # mélange à chaque époque
charge_val = DataLoader(jeu_val, batch_size=256)

modele = nn.Sequential(nn.Linear(20, 64), nn.ReLU(), nn.Linear(64, 3)).to(appareil)
perte_fn = nn.CrossEntropyLoss()
optimiseur = torch.optim.SGD(modele.parameters(), lr=0.05)

meilleure = float("inf")
for epoque in range(15):
    modele.train()                                                           # active dropout, batch norm…
    for X_lot, y_lot in charge_tr:
        X_lot, y_lot = X_lot.to(appareil), y_lot.to(appareil)
        optimiseur.zero_grad()                                               # 1. gradients à zéro
        perte = perte_fn(modele(X_lot), y_lot)                               # 2-3. avant et perte
        perte.backward()                                                     # 4. rétropropagation
        optimiseur.step()                                                    # 5. mise à jour

    modele.eval()                                                            # mode évaluation
    with torch.no_grad():                                                    # pas de graphe : plus rapide
        pertes, justes = [], 0
        for X_lot, y_lot in charge_val:
            logits = modele(X_lot.to(appareil))
            pertes.append(perte_fn(logits, y_lot.to(appareil)).item())
            justes += (logits.argmax(1).cpu() == y_lot).sum().item()
    perte_val = sum(pertes) / len(pertes)
    print(f"époque {epoque + 1} : perte val {perte_val:.3f} | exactitude {justes / len(jeu_val):.3f}")
    if perte_val < meilleure:                                                # point de contrôle
        meilleure = perte_val
        torch.save({"epoque": epoque, "modele": modele.state_dict(), "optimiseur": optimiseur.state_dict()}, "meilleur.pt")
```

## La version Keras

```python
from tensorflow import keras

keras.utils.set_random_seed(0)
modele = keras.Sequential([keras.Input(shape=(20,)), keras.layers.Dense(64, activation="relu"), keras.layers.Dense(3, activation="softmax")])
modele.compile(optimizer=keras.optimizers.SGD(0.05), loss="sparse_categorical_crossentropy", metrics=["accuracy"])
historique = modele.fit(X_tr, y_tr, validation_data=(X_val, y_val), epochs=15, batch_size=64, callbacks=[
    keras.callbacks.ModelCheckpoint("meilleur.keras", save_best_only=True),
    keras.callbacks.EarlyStopping(patience=5, restore_best_weights=True),
    keras.callbacks.TensorBoard(log_dir="journaux"),
])
```

**Ce qu'il faut remarquer**

- Les étapes numérotées de la réplique NumPy correspondent une à une aux lignes de la version PyTorch.
- `modele.eval()` et `torch.no_grad()` sont deux choses différentes : le premier change le comportement de certaines couches, le second désactive l'enregistrement du graphe.
- Le point de contrôle sauvegarde aussi l'optimiseur : indispensable pour reprendre un entraînement avec Adam ou du momentum.
- Keras regroupe toute la boucle dans `fit` ; les rappels remplacent le code écrit à la main pour l'arrêt anticipé et la sauvegarde.
