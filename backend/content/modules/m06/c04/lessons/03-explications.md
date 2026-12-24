---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Une convolution à la main

Programmons la convolution en NumPy et appliquons deux noyaux classiques à une petite image : un détecteur de bords verticaux et un détecteur de bords horizontaux.

```python-run
import numpy as np


def convolution(image, noyau, pas=1, remplissage=0):
    if remplissage:
        image = np.pad(image, remplissage)
    k = noyau.shape[0]
    h = (image.shape[0] - k) // pas + 1
    l = (image.shape[1] - k) // pas + 1
    sortie = np.zeros((h, l))
    for i in range(h):
        for j in range(l):
            zone = image[i * pas:i * pas + k, j * pas:j * pas + k]
            sortie[i, j] = np.sum(zone * noyau)                  # somme des produits
    return sortie


image = np.zeros((6, 6))
image[:, 3:] = 1                                                 # moitié droite blanche : un bord vertical
image[4:, :] = 1                                                 # deux lignes du bas blanches : un bord horizontal
bord_vertical = np.array([[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]])
bord_horizontal = bord_vertical.T

print("Image :\n", image.astype(int))
print("Bords verticaux :\n", convolution(image, bord_vertical).astype(int))
print("Bords horizontaux :\n", convolution(image, bord_horizontal).astype(int))
print("Taille avec remplissage 1 :", convolution(image, bord_vertical, remplissage=1).shape)
print("Taille avec pas 2 et remplissage 1 :", convolution(image, bord_vertical, pas=2, remplissage=1).shape)
```

La carte des bords verticaux s'allume (valeur 3) là où le noyau chevauche la frontière verticale et reste nulle ailleurs. Avec un remplissage de 1, la sortie garde la taille 6 × 6 ; avec un pas de 2, elle tombe à 3 × 3, conformément à $\lfloor (6 + 2 - 3)/2 \rfloor + 1 = 3$.

Dans un CNN, ces noyaux ne sont pas choisis à la main : ils sont **appris** par rétropropagation. Les premières couches des réseaux entraînés ressemblent d'ailleurs souvent à ces détecteurs de bords.

## Le max pooling

```python-run
import numpy as np


def max_pooling(carte, taille=2):
    h, l = carte.shape[0] // taille, carte.shape[1] // taille
    return carte[:h * taille, :l * taille].reshape(h, taille, l, taille).max(axis=(1, 3))


carte = np.array([[1, 3, 2, 0],
                  [4, 2, 1, 1],
                  [0, 1, 5, 2],
                  [2, 2, 3, 6]])
print(max_pooling(carte))
decalee = np.roll(carte, 1, axis=1)
decalee[:, 0] = 0
print("Après un décalage d'un pixel :\n", max_pooling(decalee))
```

Chaque bloc 2 × 2 est résumé par son maximum. Après un décalage d'un pixel, deux des quatre valeurs restent identiques : le pooling rend le réseau moins sensible aux petites translations, sans l'en protéger totalement.

## Compter les paramètres

```python-run
def parametres_conv(k, canaux_entree, canaux_sortie):
    return (k * k * canaux_entree + 1) * canaux_sortie


def taille_sortie(n, k, p, s):
    return (n + 2 * p - k) // s + 1


cnn = parametres_conv(3, 3, 32) + parametres_conv(3, 32, 64)
dense = (224 * 224 * 3 + 1) * 1000
print(f"Deux couches convolutives (3→32→64 canaux) : {cnn:,} paramètres")
print(f"Une couche dense de 1 000 neurones sur une image 224×224×3 : {dense:,} paramètres")
n = 224
for couche in ["conv 3×3 same", "pool 2", "conv 3×3 same", "pool 2", "conv 3×3 pas 2"]:
    if couche.startswith("pool"):
        n //= 2
    elif "pas 2" in couche:
        n = taille_sortie(n, 3, 1, 2)
    else:
        n = taille_sortie(n, 3, 1, 1)
    print(f"{couche:<16} → {n} × {n}")
```

Les convolutions ont environ huit mille fois moins de paramètres que la couche dense, tout en pouvant traiter des images de n'importe quelle taille.

## Une connexion résiduelle

Un bloc résiduel ajoute son entrée à sa sortie : $y = F(x) + x$. Si le bloc n'a rien d'utile à apprendre, il lui suffit de produire $F(x) = 0$ pour laisser passer l'information. Surtout, lors de la rétropropagation, le gradient traverse l'addition **sans être atténué** :

$$\frac{\partial y}{\partial x} = \frac{\partial F}{\partial x} + 1$$

C'est ce « +1 » qui a permis d'entraîner des réseaux de plus de cent couches, là où les gradients s'évanouissaient auparavant.

```python
import torch
from torch import nn


class BlocResiduel(nn.Module):
    def __init__(self, canaux):
        super().__init__()
        self.f = nn.Sequential(nn.Conv2d(canaux, canaux, 3, padding=1), nn.BatchNorm2d(canaux), nn.ReLU(),
                               nn.Conv2d(canaux, canaux, 3, padding=1), nn.BatchNorm2d(canaux))

    def forward(self, x):
        return torch.relu(self.f(x) + x)          # la connexion résiduelle
```
