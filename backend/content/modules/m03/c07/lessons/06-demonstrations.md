---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations visuelles. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : la tangente

```python-run
import matplotlib.pyplot as plt
import numpy as np

x = np.linspace(-1, 5, 200)
f = lambda t: t ** 3 - 6 * t ** 2 + 9 * t + 1
df = lambda t: 3 * t ** 2 - 12 * t + 9
plt.plot(x, f(x), label="f(x)")
for x0 in [0.5, 1, 2.5, 3]:
    plt.plot(x, f(x0) + df(x0) * (x - x0), "--", linewidth=1, label=f"tangente en {x0} (pente {df(x0):+.2f})")
plt.ylim(-4, 10)
plt.legend(fontsize=8)
plt.title("La dérivée est la pente de la tangente")
plt.show()
```

En $x = 1$ et $x = 3$, la tangente est horizontale : la dérivée s'annule, ce sont un maximum local et un minimum local.

**Défi** : trouvez par le calcul les points où $f'(x) = 0$ et vérifiez-les sur la figure.

## Démonstration 2 : la trajectoire de la descente de gradient

```python-run
import matplotlib.pyplot as plt
import numpy as np

def f(x, y):
    return (x - 1) ** 2 + 10 * (y - 2) ** 2

def grad(p):
    return np.array([2 * (p[0] - 1), 20 * (p[1] - 2)])

X, Y = np.meshgrid(np.linspace(-3, 4, 200), np.linspace(0, 4, 200))
plt.contour(X, Y, f(X, Y), levels=25, cmap="Greys")
for eta, couleur in [(0.02, "tab:blue"), (0.09, "tab:red")]:
    p = np.array([-2.5, 3.5])
    chemin = [p]
    for _ in range(40):
        p = p - eta * grad(p)
        chemin.append(p)
    chemin = np.array(chemin)
    plt.plot(chemin[:, 0], chemin[:, 1], "o-", markersize=3, color=couleur, label=f"η = {eta}")
plt.legend()
plt.title("Descente de gradient sur une vallée allongée")
plt.show()
```

Sur une vallée étroite, un pas trop grand fait zigzaguer d'une paroi à l'autre ; un pas petit avance lentement dans la direction la plus plate. Les optimiseurs modernes (momentum, Adam) corrigent ce défaut.

**Défi** : essayez η = 0,11. Que se passe-t-il ?

## Démonstration 3 : les minimums locaux

```python-run
import numpy as np

def f(x):
    return x ** 4 - 3 * x ** 3 + 2 * x ** 2 + x

def df(x):
    return 4 * x ** 3 - 9 * x ** 2 + 4 * x + 1

for depart in [-1.0, 0.5, 1.0, 3.0]:
    x = depart
    for _ in range(500):
        x -= 0.01 * df(x)
    print(f"départ {depart:+.1f} -> arrivée x = {x:.4f}, f(x) = {f(x):.4f}")
```

Selon le point de départ, la descente aboutit à des minimums différents. Pour les réseaux de neurones, l'initialisation aléatoire des poids joue donc un rôle, même si, en très grande dimension, la plupart des minimums atteints sont de qualité comparable.

**Défi** : tracez la fonction entre -1 et 3 pour visualiser les deux minimums.

## Démonstration 4 : la descente de gradient stochastique

```python-run
import numpy as np

rng = np.random.default_rng(2)
n = 100_000
x = rng.normal(size=n)
y = 3 * x + 2 + rng.normal(0, 1, n)

a, b = 0.0, 0.0
for etape in range(1, 2001):
    lot = rng.integers(0, n, 64)                   # un mini-lot de 64 exemples
    erreur = a * x[lot] + b - y[lot]
    a -= 0.05 * 2 * np.mean(erreur * x[lot])
    b -= 0.05 * 2 * np.mean(erreur)
    if etape in (10, 100, 500, 2000):
        print(f"étape {etape:>4} : a = {a:.3f}, b = {b:.3f}")
```

Calculer le gradient sur toutes les données à chaque pas coûte cher. La **descente de gradient stochastique** l'estime sur un petit lot tiré au hasard : chaque pas est bruité, mais bien moins coûteux. C'est ainsi qu'on entraîne les réseaux de neurones sur des millions d'exemples.

**Défi** : comparez avec des lots de 8 et de 1 024 exemples.
