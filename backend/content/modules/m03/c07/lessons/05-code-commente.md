---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : une régression linéaire par descente de gradient

```python-run
import numpy as np

rng = np.random.default_rng(0)
surface = rng.uniform(30, 150, 200)
loyer = 45 * surface + 1500 + rng.normal(0, 600, 200)

x = (surface - surface.mean()) / surface.std()          # 1. standardiser accélère la convergence
a, b = 0.0, 0.0                                         # 2. paramètres de départ
eta = 0.1                                               # 3. taux d'apprentissage
historique = []
for iteration in range(200):
    erreur = a * x + b - loyer                          # 4. écart entre prédiction et réalité
    grad_a = 2 * np.mean(erreur * x)                    # 5. dérivée partielle par rapport à a
    grad_b = 2 * np.mean(erreur)                        #    dérivée partielle par rapport à b
    a, b = a - eta * grad_a, b - eta * grad_b           # 6. un pas contre le gradient
    historique.append(np.mean(erreur ** 2))

pente = a / surface.std()                               # 7. retour à l'échelle d'origine
constante = b - pente * surface.mean()
print(f"Descente de gradient : loyer ≈ {pente:.2f} × surface + {constante:.0f}")
print("Moindres carrés      :", np.polyfit(surface, loyer, 1).round(2))
print("Erreur quadratique aux itérations 1, 10, 50, 200 :",
      [round(historique[i]) for i in (0, 9, 49, 199)])
```

**Ce qu'il faut remarquer**

- Sans standardisation, la surface (30 à 150) et la constante ont des échelles de gradient très différentes : il faudrait un taux minuscule et des milliers d'itérations.
- La mise à jour `a, b = ...` calcule les deux nouvelles valeurs **avant** de les affecter : les deux gradients sont évalués au même point.
- L'erreur diminue rapidement puis se stabilise : on peut arrêter quand elle ne baisse plus.

## Programme 2 : une régression logistique

La régression logistique prédit une **probabilité** $p = \sigma(w \cdot x + b)$. On minimise l'**entropie croisée** :

$$L = -\frac{1}{n} \sum \big[ y_i \ln p_i + (1 - y_i) \ln(1 - p_i) \big]$$

dont le gradient a une forme très simple : $\nabla_w L = \frac{1}{n} X^T (p - y)$.

```python-run
import numpy as np
from sklearn.linear_model import LogisticRegression

rng = np.random.default_rng(1)
n = 500
X = rng.normal(size=(n, 2))                              # deux indicateurs standardisés
vrai_w, vrai_b = np.array([2.0, -1.0]), 0.5
y = (rng.random(n) < 1 / (1 + np.exp(-(X @ vrai_w + vrai_b)))).astype(float)


def sigmoide(z):
    return 1 / (1 + np.exp(-z))


w, b = np.zeros(2), 0.0
for _ in range(2000):
    p = sigmoide(X @ w + b)                              # probabilités prédites
    w -= 0.5 * X.T @ (p - y) / n                         # gradient de l'entropie croisée
    b -= 0.5 * np.mean(p - y)

p = np.clip(sigmoide(X @ w + b), 1e-12, 1 - 1e-12)
perte = -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))
ref = LogisticRegression(C=1e12).fit(X, y)
print("Descente de gradient :", w.round(3), round(b, 3), "| perte", round(perte, 4))
print("scikit-learn         :", ref.coef_[0].round(3), round(ref.intercept_[0], 3))
print(f"Exactitude : {np.mean((p > 0.5) == y):.1%}")
```

**Ce qu'il faut remarquer**

- Il n'existe pas de formule fermée pour les coefficients d'une régression logistique : la descente de gradient (ou une méthode voisine) est indispensable.
- Le gradient $X^T(p - y)/n$ ressemble à celui de la régression linéaire : seule la prédiction passe par la sigmoïde.
- `np.clip` évite de calculer $\ln(0)$.
