---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Chaque notion est illustrée sur un cas concret. Exécutez les blocs, puis modifiez les paramètres.

## Le coût marginal : une dérivée en économie

```python-run
def cout_total(q):
    return 5000 + 30 * q + 0.02 * q ** 2          # coût de production de q unités (MAD)

def cout_marginal(q):
    return 30 + 0.04 * q                           # dérivée du coût total

for q in [100, 500, 1000]:
    print(f"q = {q:>4} : coût marginal {cout_marginal(q):.1f} MAD | "
          f"coût réel de l'unité suivante {cout_total(q + 1) - cout_total(q):.2f} MAD")
```

La dérivée donne, à très peu près, le coût de l'unité supplémentaire. Elle augmente ici avec la quantité : chaque unité coûte un peu plus cher que la précédente.

## Trouver un optimum en annulant la dérivée

```python-run
import numpy as np

# Profit d'une campagne selon le budget b (milliers de MAD) : rendements décroissants.
def profit(b):
    return 120 * np.log(1 + b) - 8 * b

def derivee_profit(b):
    return 120 / (1 + b) - 8

budget_optimal = 120 / 8 - 1                       # dérivée nulle : 120 / (1 + b) = 8
print(f"Budget optimal : {budget_optimal:.0f} k MAD | profit : {profit(budget_optimal):.1f} k MAD")
print("Dérivée au budget optimal :", derivee_profit(budget_optimal))
for b in [5, 14, 25]:
    print(f"b = {b:>2} : dérivée {derivee_profit(b):+.2f}")
```

Avant l'optimum la dérivée est positive (augmenter le budget est rentable), après elle est négative.

## Vérifier une dérivée numériquement

```python-run
import math

def sigmoide(z):
    return 1 / (1 + math.exp(-z))

def derivee_formule(z):
    s = sigmoide(z)
    return s * (1 - s)

def derivee_numerique(f, x, h=1e-5):
    return (f(x + h) - f(x - h)) / (2 * h)          # différence centrée : plus précise

for z in [-3, 0, 2]:
    print(f"z = {z:>2} : formule {derivee_formule(z):.8f} | numérique {derivee_numerique(sigmoide, z):.8f}")
```

La **différence centrée** $\frac{f(x+h) - f(x-h)}{2h}$ est bien plus précise que la différence simple. Les praticiens l'utilisent pour **tester** leurs gradients (*gradient checking*).

## La règle de la chaîne pas à pas

```python-run
import math

# Perte d'un neurone : L = (σ(w x + b) - y)²
x, y = 2.0, 1.0
w, b = 0.5, -0.3

z = w * x + b                                     # étape 1
a = 1 / (1 + math.exp(-z))                        # étape 2 : sigmoïde
L = (a - y) ** 2                                  # étape 3 : erreur

dL_da = 2 * (a - y)                               # dérivée de l'étape 3
da_dz = a * (1 - a)                               # dérivée de l'étape 2
dz_dw = x                                         # dérivée de l'étape 1 par rapport à w
dL_dw = dL_da * da_dz * dz_dw                     # règle de la chaîne
print(f"L = {L:.5f} | dL/dw = {dL_dw:.5f}")

h = 1e-6
L2 = (1 / (1 + math.exp(-((w + h) * x + b))) - y) ** 2
print(f"Vérification numérique : {(L2 - L) / h:.5f}")
```

C'est exactement ce que fait la rétropropagation : on multiplie les dérivées locales de chaque étape, en remontant de la sortie vers les paramètres.

## La descente de gradient sur une fonction à deux variables

```python-run
import numpy as np

def gradient(p):
    x, y = p
    return np.array([2 * (x - 3), 8 * (y + 1)])   # f(x, y) = (x - 3)² + 4 (y + 1)²

p = np.array([-2.0, 2.0])
for etape in range(1, 31):
    p = p - 0.1 * gradient(p)
    if etape in (1, 2, 5, 10, 30):
        print(f"étape {etape:>2} : ({p[0]:.4f}, {p[1]:.4f})")
```

Le point converge vers le minimum (3, -1). La coordonnée $y$, dont la pente est plus raide, converge plus vite… et oscille si le pas augmente.

## Le choix du taux d'apprentissage

```python-run
def descente(eta, etapes=25):
    x = 10.0
    for _ in range(etapes):
        x = x - eta * 2 * x                        # f(x) = x², f'(x) = 2x
    return x

for eta in [0.01, 0.1, 0.5, 0.9, 1.1]:
    print(f"η = {eta:<4} : x après 25 étapes = {descente(eta):.6g}")
```

- $\eta = 0{,}01$ : trop lent ;
- $\eta = 0{,}5$ : convergence immédiate sur cette fonction ;
- $\eta = 0{,}9$ : oscillations de part et d'autre du minimum ;
- $\eta = 1{,}1$ : divergence.
