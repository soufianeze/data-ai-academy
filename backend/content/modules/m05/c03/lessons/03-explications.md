---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Calculer l'impureté de Gini et le gain

```python-run
import numpy as np


def gini(y):
    _, effectifs = np.unique(y, return_counts=True)
    p = effectifs / effectifs.sum()
    return 1 - np.sum(p ** 2)


parent = np.array([1] * 40 + [0] * 60)
gauche = np.array([1] * 30 + [0] * 10)                 # la division envoie 40 observations à gauche…
droite = np.array([1] * 10 + [0] * 50)                 # … et 60 à droite
pondere = len(gauche) / len(parent) * gini(gauche) + len(droite) / len(parent) * gini(droite)
print(f"Gini parent : {gini(parent):.3f}")
print(f"Gini gauche : {gini(gauche):.3f} | droite : {gini(droite):.3f} | pondéré : {pondere:.3f}")
print(f"Gain : {gini(parent) - pondere:.3f}")
```

La division sépare bien les classes : les deux groupes sont plus purs que le parent.

## Lire un arbre sous forme de règles

```python-run
import numpy as np
import pandas as pd
from sklearn.tree import DecisionTreeClassifier, export_text

rng = np.random.default_rng(0)
n = 2000
clients = pd.DataFrame({"retards": rng.poisson(0.8, n), "taux_effort": rng.uniform(0.05, 0.6, n).round(2),
                        "anciennete": rng.integers(0, 20, n)})
p = 0.05 + 0.5 * (clients["retards"] >= 2) + 0.25 * (clients["taux_effort"] > 0.4)
clients["defaut"] = (rng.random(n) < p.clip(0, 0.95)).astype(int)

arbre = DecisionTreeClassifier(max_depth=2, random_state=0).fit(clients.drop(columns="defaut"), clients["defaut"])
print(export_text(arbre, feature_names=list(clients.columns[:-1]), show_weights=True))
```

Un arbre peu profond se lit comme une politique de crédit : l'arbre a retrouvé les deux règles qui ont servi à générer les données (deux retards ou plus, taux d'effort supérieur à 0,4), et ignore l'ancienneté.

## L'arbre profond sur-apprend

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

X, y = make_classification(n_samples=1500, n_features=10, n_informative=4, flip_y=0.1, random_state=1)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0)
for profondeur in [2, 5, None]:
    a = DecisionTreeClassifier(max_depth=profondeur, random_state=0).fit(X_tr, y_tr)
    print(f"profondeur {str(profondeur):>4} : {a.get_n_leaves():>3} feuilles | entraînement {a.score(X_tr, y_tr):.2f} | test {a.score(X_te, y_te):.2f}")
```

Sans limite, l'arbre crée une feuille presque par observation et atteint 100 % sur l'entraînement : il a mémorisé le bruit.

## Le bootstrap et l'out-of-bag

```python-run
import numpy as np

rng = np.random.default_rng(2)
n = 1000
echantillon = rng.integers(0, n, n)                     # tirage avec remise
hors_sac = n - len(np.unique(echantillon))
print(f"Observations jamais tirées : {hors_sac / n:.1%} (théorie : {(1 - 1 / n) ** n:.1%})")
```

Environ 37 % des observations ne sont pas vues par chaque arbre : elles fournissent une évaluation gratuite.

## De l'arbre à la forêt

```python-run
from sklearn.datasets import make_classification
from sklearn.ensemble import BaggingClassifier, RandomForestClassifier
from sklearn.model_selection import cross_val_score
from sklearn.tree import DecisionTreeClassifier

X, y = make_classification(n_samples=1500, n_features=20, n_informative=6, flip_y=0.08, random_state=3)
modeles = {
    "Un arbre profond": DecisionTreeClassifier(random_state=0),
    "Bagging de 200 arbres": BaggingClassifier(DecisionTreeClassifier(), n_estimators=200, random_state=0),
    "Forêt aléatoire de 200 arbres": RandomForestClassifier(n_estimators=200, random_state=0),
}
for nom, m in modeles.items():
    print(f"{nom:<30} exactitude en validation croisée : {cross_val_score(m, X, y, cv=5).mean():.3f}")
```

Le bagging améliore nettement l'arbre seul ; la forêt aléatoire, en décorrélant les arbres, fait généralement encore un peu mieux.
