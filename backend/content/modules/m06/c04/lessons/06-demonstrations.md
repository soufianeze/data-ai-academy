---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations exécutables : ce que « voient » les noyaux, l'effet de l'augmentation de données, et pourquoi les connexions résiduelles permettent les réseaux profonds.

## Démonstration 1 : les cartes de caractéristiques

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import load_digits

image = load_digits().images[0] / 16                             # un « 0 » de 8 × 8 pixels
image = np.kron(image, np.ones((3, 3)))                          # agrandi en 24 × 24 pour la lisibilité
noyaux = {
    "bords verticaux": np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]]),
    "bords horizontaux": np.array([[-1, -2, -1], [0, 0, 0], [1, 2, 1]]),
    "flou": np.ones((3, 3)) / 9,
}
zones = np.lib.stride_tricks.sliding_window_view(np.pad(image, 1), (3, 3))
fig, axes = plt.subplots(1, 4, figsize=(12, 3))
axes[0].imshow(image, cmap="gray")
axes[0].set_title("image")
for ax, (nom, k) in zip(axes[1:], noyaux.items()):
    carte = (zones * k).sum(axis=(2, 3))                          # la convolution sur toute l'image
    ax.imshow(carte, cmap="RdBu")
    ax.set_title(nom)
for ax in axes:
    ax.axis("off")
plt.show()
```

Le noyau des bords verticaux réagit aux côtés gauche et droit du « 0 » (positivement d'un côté, négativement de l'autre), celui des bords horizontaux au haut et au bas. Un CNN apprend des dizaines de noyaux de ce genre dans sa première couche, puis les combine dans les suivantes.

**Défi** : écrivez un noyau qui détecte les diagonales et appliquez-le à l'image d'un « 7 » (`load_digits().images[7]`).

## Démonstration 2 : l'augmentation de données

Un réseau dense est entraîné sur les chiffres 8 × 8, puis testé sur les mêmes images **décalées d'un pixel** au hasard.

```python-run
import numpy as np
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier

X, y = load_digits(return_X_y=True)
X = X / 16
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)


def decaler(X, dx, dy):
    im = np.roll(X.reshape(-1, 8, 8), (dy, dx), axis=(1, 2))
    if dy > 0:
        im[:, :dy] = 0
    if dy < 0:
        im[:, dy:] = 0
    if dx > 0:
        im[:, :, :dx] = 0
    if dx < 0:
        im[:, :, dx:] = 0
    return im.reshape(len(X), 64)


rng = np.random.default_rng(0)
X_te_decale = np.array([decaler(x[None], int(a), int(b))[0] for x, (a, b) in zip(X_te, rng.integers(-1, 2, (len(X_te), 2)))])

sans = MLPClassifier((128,), max_iter=400, random_state=0).fit(X_tr, y_tr)
decalages = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1)]
X_aug = np.vstack([decaler(X_tr, a, b) for a, b in decalages])   # chaque image sous 9 positions
y_aug = np.tile(y_tr, len(decalages))
avec = MLPClassifier((128,), max_iter=400, random_state=0).fit(X_aug, y_aug)
for nom, m in [("sans augmentation", sans), ("avec augmentation", avec)]:
    print(f"{nom} : test normal {m.score(X_te, y_te):.3f} | test décalé {m.score(X_te_decale, y_te):.3f}")
```

Sans augmentation, un décalage d'un seul pixel fait chuter l'exactitude sous 40 % : le réseau dense a appris des positions de pixels, pas des formes. Avec l'augmentation, il retrouve 98 % sur les images décalées. Un CNN est naturellement plus robuste grâce au partage des poids et au pooling, et l'augmentation renforce encore cette robustesse.

**Défi** : ajoutez des rotations légères avec `scipy.ndimage.rotate(image, angle, reshape=False)` et mesurez l'effet sur des images tournées de 10°.

## Démonstration 3 : les connexions résiduelles

Un signal traverse 50 couches ; on mesure la norme du gradient qui revient vers chaque couche, avec et sans connexion résiduelle.

```python-run
import numpy as np

for residuel in [False, True]:
    rng = np.random.default_rng(0)
    n = 64
    poids = [rng.normal(0, np.sqrt(0.5 / n), (n, n)) for _ in range(50)]
    h, zs = rng.normal(size=n), []
    for W in poids:                                                  # propagation avant
        z = h @ W
        zs.append(z)
        h = h + 0.2 * np.tanh(z) if residuel else np.tanh(z)
    g, normes = np.ones(n) / np.sqrt(n), []
    for W, z in zip(reversed(poids), reversed(zs)):                  # rétropropagation
        g_bloc = (g * (1 - np.tanh(z) ** 2)) @ W.T
        g = g + 0.2 * g_bloc if residuel else g_bloc                 # le « +1 » de la connexion résiduelle
        normes.append(np.linalg.norm(g))
    nom = "avec connexions résiduelles" if residuel else "sans connexion résiduelle  "
    print(nom, "| gradient après 1, 10, 30 et 50 couches :", " ".join(f"{normes[i]:.1e}" for i in (0, 9, 29, 49)))
```

Sans connexion résiduelle, le gradient est divisé par environ 30 millions en 50 couches : les premières couches n'apprennent plus rien. Avec les connexions résiduelles, il reste du même ordre de grandeur jusqu'à la première couche. C'est l'idée qui a rendu possibles ResNet et, plus tard, les Transformers.

**Défi** : remplacez le facteur 0,2 par 1. Que devient la norme du gradient ? Pourquoi les blocs résiduels réels contiennent-ils une normalisation ?
