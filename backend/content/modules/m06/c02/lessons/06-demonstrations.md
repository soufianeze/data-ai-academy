---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : SGD, Momentum et Adam

```python-run
import matplotlib.pyplot as plt
import numpy as np

# une vallée allongée : très raide selon y, très plate selon x
perte = lambda w: 0.05 * w[0] ** 2 + 5 * w[1] ** 2
grad = lambda w: np.array([0.1 * w[0], 10 * w[1]])

def optimiser(nom, pas=60):
    w, v, m, s, chemin = np.array([-9.0, 1.5]), np.zeros(2), np.zeros(2), np.zeros(2), []
    for t in range(1, pas + 1):
        chemin.append(w.copy())
        g = grad(w)
        if nom == "SGD":
            w = w - 0.18 * g
        elif nom == "Momentum":
            v = 0.8 * v + g
            w = w - 0.1 * v
        else:
            m = 0.9 * m + 0.1 * g
            s = 0.999 * s + 0.001 * g ** 2
            w = w - 0.5 * (m / (1 - 0.9 ** t)) / (np.sqrt(s / (1 - 0.999 ** t)) + 1e-8)
    return np.array(chemin), perte(w)

xx, yy = np.meshgrid(np.linspace(-10, 2, 200), np.linspace(-2, 2, 200))
plt.figure(figsize=(10, 4))
plt.contour(xx, yy, 0.05 * xx ** 2 + 5 * yy ** 2, levels=20, colors="lightgrey")
for nom in ["SGD", "Momentum", "Adam"]:
    chemin, finale = optimiser(nom)
    plt.plot(chemin[:, 0], chemin[:, 1], marker=".", label=f"{nom} : perte finale {finale:.4f}")
plt.legend()
plt.title("60 pas dans une vallée allongée")
plt.show()
```

SGD, limité par la direction raide (un pas plus grand le ferait diverger), avance très lentement dans la direction plate. Le momentum accumule de la vitesse le long de la vallée ; Adam adapte le pas à chaque direction. Tous deux finissent avec une perte bien plus faible.

**Défi** : augmentez le taux d'apprentissage de SGD à 0,21. Que se passe-t-il ?

## Démonstration 2 : la disparition des gradients

```python-run
import numpy as np

rng = np.random.default_rng(0)
for activation in ["sigmoïde", "ReLU"]:
    A = rng.normal(size=(256, 100))
    caches = []
    for couche in range(10):                                        # dix couches de 100 neurones
        W = rng.normal(0, np.sqrt(2 / 100) if activation == "ReLU" else np.sqrt(1 / 100), (100, 100))
        Z = A @ W
        A = 1 / (1 + np.exp(-Z)) if activation == "sigmoïde" else np.maximum(0, Z)
        caches.append((W, Z, A))
    dA = np.ones_like(A) / A.size                                   # un gradient arbitraire en sortie
    normes = []
    for W, Z, A_couche in reversed(caches):
        dZ = dA * (A_couche * (1 - A_couche) if activation == "sigmoïde" else (Z > 0))
        normes.append(np.abs(dZ).mean())
        dA = dZ @ W.T
    print(f"{activation:<9} gradient moyen couche 10 : {normes[0]:.2e} -> couche 1 : {normes[-1]:.2e}")
```

Avec des sigmoïdes, le gradient est divisé par plusieurs ordres de grandeur en remontant les dix couches : les premières couches n'apprennent presque plus. Avec ReLU et l'initialisation de He, il se maintient.

**Défi** : passez à 20 couches. Que devient le gradient de la première couche avec des sigmoïdes ?

## Démonstration 3 : le dropout

```python-run
import numpy as np


def dropout(A, p, rng, entrainement=True):
    if not entrainement:
        return A                                                     # rien à l'inférence
    masque = rng.random(A.shape) >= p
    return A * masque / (1 - p)                                      # « inverted dropout »


rng = np.random.default_rng(0)
A = np.ones((4, 8))
print("Entraînement :\n", dropout(A, 0.5, rng))
print("Moyenne sur 10 000 tirages :", np.mean([dropout(np.ones((1, 8)), 0.5, rng).mean() for _ in range(10000)]).round(3))
print("Inférence :", dropout(A, 0.5, rng, entrainement=False)[0])
```

À l'entraînement, chaque neurone est éteint avec la probabilité $p$, et les autres sont multipliés par $\frac{1}{1-p}$ pour que la moyenne reste la même. À l'inférence, le dropout est désactivé. En PyTorch, `model.train()` et `model.eval()` basculent entre les deux comportements.

**Défi** : vérifiez que la moyenne reste 1 avec $p = 0{,}2$ et $p = 0{,}8$.
