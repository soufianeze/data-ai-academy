---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un CNN complet de classification d'images, en PyTorch puis en Keras, à exécuter localement (de préférence sur GPU). Il est précédé d'une **propagation avant exécutable** en NumPy, qui montre les formes à chaque étape.

## Les formes à travers le réseau (exécutable)

```python-run
import numpy as np


def im2col(x, k, p):                                             # découpe toutes les zones k×k d'un lot
    x = np.pad(x, ((0, 0), (0, 0), (p, p), (p, p)))
    n, c, h, l = x.shape
    ho, lo = h - k + 1, l - k + 1
    zones = np.lib.stride_tricks.sliding_window_view(x, (k, k), axis=(2, 3))   # (n, c, ho, lo, k, k)
    return zones.transpose(0, 2, 3, 1, 4, 5).reshape(n, ho, lo, c * k * k)


def conv2d(x, W, b):                                             # W : (sortie, entrée, k, k)
    k = W.shape[2]
    colonnes = im2col(x, k, k // 2)                              # remplissage "same"
    y = colonnes @ W.reshape(W.shape[0], -1).T + b               # un produit matriciel pour toutes les positions
    return y.transpose(0, 3, 1, 2)                               # retour au format (lot, canaux, h, l)


def max_pool(x):
    n, c, h, l = x.shape
    return x.reshape(n, c, h // 2, 2, l // 2, 2).max(axis=(3, 5))


rng = np.random.default_rng(0)
x = rng.random((8, 1, 28, 28))                                   # 8 images 28×28 en niveaux de gris
W1, b1 = rng.normal(0, 0.3, (16, 1, 3, 3)), np.zeros(16)
W2, b2 = rng.normal(0, 0.1, (32, 16, 3, 3)), np.zeros(32)
W3, b3 = rng.normal(0, 0.05, (32 * 7 * 7, 10)), np.zeros(10)

h = max_pool(np.maximum(0, conv2d(x, W1, b1)))
print("après bloc 1 :", h.shape)
h = max_pool(np.maximum(0, conv2d(h, W2, b2)))
print("après bloc 2 :", h.shape)
logits = h.reshape(len(h), -1) @ W3 + b3                         # aplatissement puis couche dense
print("logits       :", logits.shape)
n_param = sum(a.size for a in (W1, b1, W2, b2, W3, b3))
print(f"paramètres   : {n_param:,}")
```

## La version PyTorch

```python
import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms

appareil = "cuda" if torch.cuda.is_available() else "cpu"
torch.manual_seed(0)

augmentation = transforms.Compose([
    transforms.RandomRotation(10),                                  # petites rotations
    transforms.RandomAffine(0, translate=(0.1, 0.1)),               # petits décalages
    transforms.ToTensor(),                                          # (1, 28, 28) dans [0, 1]
    transforms.Normalize((0.2860,), (0.3530,)),                     # moyenne et écart type du jeu
])
sans_augmentation = transforms.Compose([transforms.ToTensor(), transforms.Normalize((0.2860,), (0.3530,))])
entr = datasets.FashionMNIST("donnees", train=True, download=True, transform=augmentation)
test = datasets.FashionMNIST("donnees", train=False, download=True, transform=sans_augmentation)
charge_entr = DataLoader(entr, batch_size=128, shuffle=True, num_workers=2)
charge_test = DataLoader(test, batch_size=512)


class PetitCNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.corps = nn.Sequential(
            nn.Conv2d(1, 32, 3, padding=1), nn.BatchNorm2d(32), nn.ReLU(),       # 32 × 28 × 28
            nn.Conv2d(32, 32, 3, padding=1), nn.BatchNorm2d(32), nn.ReLU(),
            nn.MaxPool2d(2),                                                    # 32 × 14 × 14
            nn.Conv2d(32, 64, 3, padding=1), nn.BatchNorm2d(64), nn.ReLU(),
            nn.MaxPool2d(2),                                                    # 64 × 7 × 7
        )
        self.tete = nn.Sequential(nn.Flatten(), nn.Dropout(0.3), nn.Linear(64 * 7 * 7, 10))

    def forward(self, x):
        return self.tete(self.corps(x))


modele = PetitCNN().to(appareil)
optimiseur = torch.optim.AdamW(modele.parameters(), lr=1e-3, weight_decay=1e-4)
planning = torch.optim.lr_scheduler.OneCycleLR(optimiseur, max_lr=3e-3, total_steps=10 * len(charge_entr))
perte_fn = nn.CrossEntropyLoss()

for epoque in range(10):
    modele.train()
    for X, y in charge_entr:
        X, y = X.to(appareil), y.to(appareil)
        optimiseur.zero_grad()
        perte_fn(modele(X), y).backward()
        optimiseur.step()
        planning.step()                                                      # le taux varie à chaque lot
    modele.eval()
    justes = 0
    with torch.no_grad():
        for X, y in charge_test:
            justes += (modele(X.to(appareil)).argmax(1).cpu() == y).sum().item()
    print(f"époque {epoque + 1} : exactitude test {justes / len(test):.3f}")    # environ 0,92-0,93
```

## La version Keras

```python
from tensorflow import keras

(x_tr, y_tr), (x_te, y_te) = keras.datasets.fashion_mnist.load_data()
x_tr, x_te = x_tr[..., None] / 255.0, x_te[..., None] / 255.0             # (lot, 28, 28, 1) : canaux en dernier

modele = keras.Sequential([
    keras.Input(shape=(28, 28, 1)),
    keras.layers.RandomRotation(0.03),                                     # augmentation, active seulement en entraînement
    keras.layers.RandomTranslation(0.1, 0.1),
    keras.layers.Conv2D(32, 3, padding="same", activation="relu"),
    keras.layers.Conv2D(32, 3, padding="same", activation="relu"),
    keras.layers.MaxPooling2D(),
    keras.layers.Conv2D(64, 3, padding="same", activation="relu"),
    keras.layers.MaxPooling2D(),
    keras.layers.Flatten(),
    keras.layers.Dropout(0.3),
    keras.layers.Dense(10, activation="softmax"),
])
modele.compile(optimizer="adam", loss="sparse_categorical_crossentropy", metrics=["accuracy"])
modele.fit(x_tr, y_tr, validation_split=0.1, epochs=10, batch_size=128,
           callbacks=[keras.callbacks.EarlyStopping(patience=3, restore_best_weights=True)])
print(modele.evaluate(x_te, y_te))
```

**Ce qu'il faut remarquer**

- `im2col` transforme la convolution en **un seul produit matriciel** : c'est ainsi (ou par des algorithmes voisins) que les bibliothèques la rendent rapide sur GPU.
- Chaque bloc divise la résolution par deux et augmente le nombre de canaux ; la tête dense ne voit que 64 × 7 × 7 valeurs.
- L'augmentation ne s'applique qu'au jeu d'entraînement ; en Keras, les couches `Random…` sont automatiquement inactives en prédiction.
- La normalisation par lots (`BatchNorm2d`) stabilise et accélère l'entraînement : c'est une raison de plus d'utiliser `modele.eval()`.
