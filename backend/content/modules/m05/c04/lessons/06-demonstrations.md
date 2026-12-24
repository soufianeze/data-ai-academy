---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : trop d'arbres sans arrêt anticipé

```python-run
import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import make_classification
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import log_loss
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=1200, n_features=20, n_informative=5, flip_y=0.15, random_state=4)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0)
gb = GradientBoostingClassifier(n_estimators=600, learning_rate=0.2, max_depth=4, random_state=0).fit(X_tr, y_tr)

perte_tr = [log_loss(y_tr, p) for p in gb.staged_predict_proba(X_tr)]
perte_te = [log_loss(y_te, p) for p in gb.staged_predict_proba(X_te)]
plt.plot(perte_tr, label="entraînement")
plt.plot(perte_te, label="test")
plt.axvline(int(np.argmin(perte_te)), color="grey", linestyle="--")
plt.xlabel("nombre d'arbres")
plt.ylabel("log-loss")
plt.title(f"Le meilleur modèle compte {int(np.argmin(perte_te)) + 1} arbres ; au-delà, il sur-apprend")
plt.legend()
plt.show()
```

Contrairement à une forêt, ajouter des arbres au boosting finit par **dégrader** la performance sur le test. D'où l'arrêt anticipé.

**Défi** : relancez avec `learning_rate=0.05`. Le minimum est-il plus bas ? Atteint après combien d'arbres ?

## Démonstration 2 : la profondeur des arbres capte les interactions

```python-run
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import cross_val_score

rng = np.random.default_rng(5)
X = rng.uniform(-1, 1, (3000, 4))
y = X[:, 0] * X[:, 1] * 4 + X[:, 2] + rng.normal(0, 0.2, 3000)     # une interaction entre x0 et x1

for profondeur in [1, 2, 4]:
    m = HistGradientBoostingRegressor(max_depth=profondeur, max_iter=300, learning_rate=0.1, random_state=0)
    print(f"profondeur {profondeur} : R² en validation croisée {cross_val_score(m, X, y, cv=5).mean():.3f}")
```

Avec des arbres de profondeur 1 (des « souches »), le modèle est **additif** : chaque arbre n'utilise qu'une variable, aucune interaction ne peut être apprise. Dès la profondeur 2, l'interaction est captée.

**Défi** : ajoutez une interaction à trois variables et trouvez la profondeur minimale nécessaire.

## Démonstration 3 : les poids de classe changent les probabilités

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=20000, n_features=10, n_informative=5, weights=[0.98], flip_y=0.01, random_state=6)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)
for poids in [None, "balanced"]:
    m = HistGradientBoostingClassifier(class_weight=poids, random_state=0).fit(X_tr, y_tr)
    p = m.predict_proba(X_te)[:, 1]
    print(f"class_weight={str(poids):<9} AUC {roc_auc_score(y_te, p):.3f} | probabilité moyenne prédite {p.mean():.3f} "
          f"(taux réel {y_te.mean():.3f})")
```

La pondération modifie peu le **classement** (AUC) mais gonfle fortement les **probabilités** : elles ne sont plus interprétables comme des fréquences. Pour une décision, on peut aussi garder le modèle non pondéré et abaisser le seuil.

**Défi** : comptez le nombre d'alertes au seuil 0,5 dans les deux cas.
