---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi le calcul différentiel ?

Entraîner un modèle de machine learning, c'est chercher les paramètres qui **minimisent une erreur**. Pour savoir dans quelle direction modifier les paramètres, on a besoin de savoir comment l'erreur **varie** quand on les modifie un peu : c'est exactement ce que mesure une **dérivée**. La descente de gradient, l'algorithme d'apprentissage de presque tous les modèles modernes, n'est que l'application répétée de cette idée.

## 2. La dérivée : un taux de variation

La dérivée de $f$ en $x$ est la limite du taux de variation quand l'écart $h$ tend vers 0 :

$$f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}$$

Géométriquement, c'est la **pente de la tangente** à la courbe au point $x$. Concrètement : si $f(x)$ est le chiffre d'affaires pour un budget publicitaire $x$, $f'(x)$ est le chiffre d'affaires supplémentaire apporté par un dirham de plus.

- $f'(x) > 0$ : la fonction croît ; $f'(x) < 0$ : elle décroît ;
- $f'(x) = 0$ : la tangente est horizontale ; c'est là que se trouvent les **minimums** et les **maximums**.

```python-run
def f(x):
    return x ** 2 - 4 * x + 7

for h in [1, 0.1, 0.001, 1e-6]:
    print(f"h = {h:<8} taux de variation en x = 3 : {(f(3 + h) - f(3)) / h:.6f}")
print("Dérivée exacte f'(x) = 2x - 4, en x = 3 :", 2 * 3 - 4)
```

## 3. Les dérivées usuelles

| Fonction $f(x)$ | Dérivée $f'(x)$ |
|---|---|
| constante $c$ | $0$ |
| $x^n$ | $n x^{n-1}$ |
| $e^x$ | $e^x$ |
| $\ln x$ | $1 / x$ |
| $a \, u(x) + b \, v(x)$ | $a \, u'(x) + b \, v'(x)$ |
| $u(x) \, v(x)$ | $u'(x) v(x) + u(x) v'(x)$ |

## 4. La règle de la chaîne

Pour une composition $f(g(x))$ :

$$\big(f(g(x))\big)' = f'(g(x)) \times g'(x)$$

Exemple : $(3x + 1)^2$ a pour dérivée $2(3x + 1) \times 3$. Un réseau de neurones est une longue composition de fonctions ; la **rétropropagation** applique la règle de la chaîne couche par couche, de la sortie vers l'entrée.

La fonction **sigmoïde** $\sigma(z) = \frac{1}{1 + e^{-z}}$, omniprésente en classification, a une dérivée remarquable : $\sigma'(z) = \sigma(z)\,(1 - \sigma(z))$.

## 5. Fonctions de plusieurs variables : dérivées partielles et gradient

Une erreur dépend en général de **plusieurs** paramètres. La **dérivée partielle** $\frac{\partial f}{\partial x}$ mesure la variation de $f$ quand seul $x$ bouge, les autres variables restant fixes.

Le **gradient** rassemble toutes les dérivées partielles dans un vecteur :

$$\nabla f(x, y) = \left( \frac{\partial f}{\partial x}, \frac{\partial f}{\partial y} \right)$$

Il pointe dans la direction de **plus forte augmentation** de $f$ ; son opposé, $-\nabla f$, est la direction de plus forte descente.

```python-run
import numpy as np

def f(p):
    x, y = p
    return (x - 2) ** 2 + 3 * (y + 1) ** 2

def gradient(p):
    x, y = p
    return np.array([2 * (x - 2), 6 * (y + 1)])

p = np.array([0.0, 0.0])
print("f(0, 0) =", f(p), "| gradient :", gradient(p))
pas = 0.01
print("f après un petit pas contre le gradient :", f(p - pas * gradient(p)))
```

## 6. La descente de gradient

Pour minimiser $f$, on part d'un point et on répète :

$$\theta \leftarrow \theta - \eta \, \nabla f(\theta)$$

où $\eta$ est le **taux d'apprentissage** (*learning rate*) :

- trop petit, la convergence est très lente ;
- trop grand, l'algorithme dépasse le minimum, oscille, voire diverge ;
- on arrête quand le gradient devient presque nul, ou après un nombre fixé d'itérations.

Sur une fonction **convexe** (en forme de bol, comme l'erreur quadratique d'une régression linéaire), la descente de gradient converge vers le minimum global. Sur une fonction non convexe (un réseau de neurones), elle peut s'arrêter dans un **minimum local**.

## 7. Application : la régression linéaire

L'erreur quadratique moyenne d'une droite $\hat{y} = a x + b$ est :

$$L(a, b) = \frac{1}{n} \sum (a x_i + b - y_i)^2$$

Ses dérivées partielles :

$$\frac{\partial L}{\partial a} = \frac{2}{n} \sum (a x_i + b - y_i) \, x_i \qquad \frac{\partial L}{\partial b} = \frac{2}{n} \sum (a x_i + b - y_i)$$

La descente de gradient retrouve les mêmes coefficients que la formule des moindres carrés du chapitre 4. Son intérêt : elle fonctionne aussi pour des modèles **sans formule explicite**, comme la régression logistique ou les réseaux de neurones.

## À retenir

- La dérivée est un taux de variation instantané, la pente de la tangente ; elle s'annule aux extremums.
- Règle de la chaîne : $(f \circ g)' = (f' \circ g) \times g'$ ; c'est le moteur de la rétropropagation.
- Le gradient pointe vers la plus forte hausse ; on descend dans la direction opposée.
- Descente de gradient : $\theta \leftarrow \theta - \eta \nabla f(\theta)$ ; le taux d'apprentissage est le réglage critique.
- Les différences finies permettent de vérifier un gradient calculé à la main.
