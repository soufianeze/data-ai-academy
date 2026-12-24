---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## L'entropie croisée punit la confiance mal placée

```python-run
import numpy as np

for p in [0.99, 0.9, 0.6, 0.4, 0.1, 0.01]:
    print(f"probabilité donnée à la vraie classe {p:>4} -> perte {-np.log(p):.2f}")
```

Une prédiction juste et confiante coûte presque rien ; une prédiction fausse et confiante coûte très cher.

## La descente de gradient et le taux d'apprentissage

```python-run
import matplotlib.pyplot as plt
import numpy as np

perte = lambda w: (w - 3) ** 2 + 1          # une perte simple, minimale en w = 3
gradient = lambda w: 2 * (w - 3)

fig, ax = plt.subplots(figsize=(9, 4))
ws = np.linspace(-2, 8, 200)
ax.plot(ws, perte(ws), color="grey")
for eta, couleur in [(0.05, "#1b9e77"), (0.4, "#7570b3"), (1.05, "#d95f02")]:
    w, chemin = -1.0, []
    for _ in range(12):
        chemin.append(w)
        w = w - eta * gradient(w)
    ax.plot(chemin, [perte(c) for c in chemin], marker="o", color=couleur, label=f"η = {eta} : w final {w:.2f}")
ax.set_ylim(0, 40)
ax.legend()
ax.set_title("Trop petit : lent ; bien choisi : rapide ; trop grand : diverge")
plt.show()
```

## La rétropropagation sur un tout petit réseau

```python-run
import numpy as np

x = np.array([[1.0, 2.0]])                  # un exemple
y = np.array([[1.0]])                       # sa cible
W1 = np.array([[0.1, -0.2], [-0.3, 0.4]]); b1 = np.zeros(2)
W2 = np.array([[0.5], [-0.6]]); b2 = np.zeros(1)

# propagation avant (en mémorisant les valeurs intermédiaires)
Z1 = x @ W1 + b1
A1 = np.maximum(0, Z1)
Z2 = A1 @ W2 + b2
p = 1 / (1 + np.exp(-Z2))
perte = -(y * np.log(p) + (1 - y) * np.log(1 - p)).mean()

# propagation arrière
dZ2 = (p - y) / len(x)                      # sigmoïde + entropie croisée binaire
dW2 = A1.T @ dZ2
dA1 = dZ2 @ W2.T
dZ1 = dA1 * (Z1 > 0)                        # dérivée de ReLU
dW1 = x.T @ dZ1
print(f"perte {perte:.4f}\ndW2 =\n{dW2.round(4)}\ndW1 =\n{dW1.round(4)}")

# vérification numérique d'un poids
eps = 1e-6
def perte_avec(w):
    W = W1.copy(); W[1, 1] = w
    a = np.maximum(0, x @ W + b1); q = 1 / (1 + np.exp(-(a @ W2 + b2)))
    return float(-(y * np.log(q) + (1 - y) * np.log(1 - q)).mean())
numerique = (perte_avec(W1[1, 1] + eps) - perte_avec(W1[1, 1] - eps)) / (2 * eps)
print(f"dW1[1,1] : rétropropagation {dW1[1, 1]:.8f} | différences finies {numerique:.8f}")
```

Le premier neurone caché est inactif (sa valeur de $Z_1$ est négative) : la ReLU bloque son gradient, et la première colonne de `dW1` est nulle. Ses poids entrants ne bougent pas pour cet exemple. Le gradient calculé par rétropropagation coïncide avec l'approximation numérique.

## Mini-lots : un compromis

```python-run
import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(1000, 3))
y = X @ np.array([2.0, -1.0, 0.5]) + rng.normal(0, 0.1, 1000)

for taille in [1000, 32, 1]:
    w = np.zeros(3)
    pas = 0
    for epoque in range(5):
        ordre = rng.permutation(1000)                       # mélanger à chaque époque
        for debut in range(0, 1000, taille):
            idx = ordre[debut:debut + taille]
            g = 2 * X[idx].T @ (X[idx] @ w - y[idx]) / len(idx)
            w -= 0.01 * g
            pas += 1
    print(f"lots de {taille:>4} : {pas:>5} pas en 5 époques -> w = {w.round(3)}")
```

À nombre d'époques égal, les petits lots font beaucoup plus de pas et convergent plus vite ; la descente complète, avec 5 pas seulement, est encore loin de la solution (2 ; −1 ; 0,5).
