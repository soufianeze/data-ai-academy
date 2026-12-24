---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations, exécutables dans le navigateur grâce à des répliques NumPy, chacune suivie de l'équivalent PyTorch.

## Démonstration 1 : l'oubli de zero_grad

```python-run
import numpy as np

X = np.array([[1.0], [2.0], [3.0]])
y = np.array([2.0, 4.0, 6.0])                     # y = 2x
for remise_a_zero in [True, False]:
    w, grad = 0.0, 0.0
    trajectoire = []
    for pas in range(8):
        if remise_a_zero:
            grad = 0.0                            # optimiseur.zero_grad()
        grad += float(2 * np.mean((X[:, 0] * w - y) * X[:, 0]))   # perte.backward() accumule
        w -= 0.05 * grad                          # optimiseur.step()
        trajectoire.append(round(w, 2))
    print(f"zero_grad {'oui' if remise_a_zero else 'non'} : {trajectoire}")
```

Sans remise à zéro, les gradients des pas précédents s'additionnent : les pas grossissent, w dépasse la cible et oscille. C'est l'un des bogues les plus fréquents en PyTorch.

```python
for X_lot, y_lot in charge:
    optimiseur.zero_grad()        # ne jamais l'oublier
    perte_fn(modele(X_lot), y_lot).backward()
    optimiseur.step()
```

**Défi** : avec l'accumulation, combien de pas faut-il pour que w s'éloigne de plus de 2 de la cible ?

## Démonstration 2 : les courbes d'entraînement et de validation

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier

X, y = make_classification(n_samples=600, n_features=40, n_informative=5, flip_y=0.1, random_state=1)
X_tr, X_val, y_tr, y_val = train_test_split(X, y, test_size=0.3, random_state=0)
mlp = MLPClassifier(hidden_layer_sizes=(256, 256), learning_rate_init=0.001, random_state=0)
entr, val = [], []
for epoque in range(150):
    mlp.partial_fit(X_tr, y_tr, classes=[0, 1])                  # une époque à la fois
    entr.append(mlp.score(X_tr, y_tr))
    val.append(mlp.score(X_val, y_val))
plt.plot(entr, label="entraînement")
plt.plot(val, label="validation")
plt.axvline(int(np.argmax(val)), color="grey", linestyle="--", label=f"meilleure époque : {int(np.argmax(val))}")
plt.xlabel("époque")
plt.ylabel("exactitude")
plt.legend()
plt.show()
```

L'exactitude d'entraînement atteint 100 % tandis que celle de validation plafonne puis baisse : le réseau sur-apprend. Le point de contrôle « meilleur modèle » ou l'arrêt anticipé garde les poids de la meilleure époque de validation. TensorBoard affiche ces mêmes courbes en direct.

**Défi** : ajoutez une régularisation (`alpha=0.01` dans `MLPClassifier`). L'écart entre les deux courbes diminue-t-il ?

## Démonstration 3 : train() et eval()

```python-run
import numpy as np


class ReseauAvecDropout:
    def __init__(self, p):
        self.p, self.entrainement = p, True
        self.rng = np.random.default_rng(0)

    def train(self):
        self.entrainement = True

    def eval(self):
        self.entrainement = False

    def __call__(self, x):
        if self.entrainement:
            return x * (self.rng.random(x.shape) >= self.p) / (1 - self.p)
        return x


reseau = ReseauAvecDropout(0.5)
x = np.ones(6)
print("train() :", reseau(x), reseau(x))
reseau.eval()
print("eval()  :", reseau(x), reseau(x))
```

En mode entraînement, deux appels sur la même entrée donnent des sorties différentes ; en mode évaluation, la prédiction est déterministe. Oublier `modele.eval()` avant de prédire donne des résultats bruités et légèrement faux.

**Défi** : quelle autre couche courante se comporte différemment en `train()` et `eval()` ? (indice : elle normalise les lots)
