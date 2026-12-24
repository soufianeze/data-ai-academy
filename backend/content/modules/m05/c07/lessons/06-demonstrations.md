---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : MAE ou RMSE ?

```python-run
import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error

y = np.array([100, 120, 90, 110, 105, 95, 115, 100, 108, 102])
prudent = y + np.array([5, -5, 5, -5, 5, -5, 5, -5, 5, -5])            # petites erreurs partout
audacieux = y.copy().astype(float)
audacieux[3] += 30                                                     # parfait sauf une grosse erreur
for nom, pred in [("prudent", prudent), ("audacieux", audacieux)]:
    print(f"{nom:<10} MAE {mean_absolute_error(y, pred):.1f} | RMSE {np.sqrt(mean_squared_error(y, pred)):.1f}")
```

Le modèle « audacieux » gagne en MAE, le « prudent » en RMSE. Si une grosse erreur coûte très cher (une rupture de stock d'un médicament), la RMSE est plus pertinente ; si chaque unité d'erreur coûte pareil, la MAE.

**Défi** : quelle erreur unique faut-il au modèle audacieux pour égaler le prudent en RMSE ?

## Démonstration 2 : la validation temporelle

```python-run
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import KFold, TimeSeriesSplit, cross_val_score

rng = np.random.default_rng(0)
t = np.arange(1000)
y = 0.05 * t + 10 * np.sin(t / 30) + rng.normal(0, 2, 1000)           # une tendance et une saisonnalité
X = np.column_stack([t, np.sin(t / 30)])

rf = RandomForestRegressor(n_estimators=100, random_state=0)
print(f"KFold mélangé   : MAE {-cross_val_score(rf, X, y, cv=KFold(5, shuffle=True, random_state=0), scoring='neg_mean_absolute_error').mean():.1f}")
print(f"TimeSeriesSplit : MAE {-cross_val_score(rf, X, y, cv=TimeSeriesSplit(5), scoring='neg_mean_absolute_error').mean():.1f}")
```

Mélangées, les dates de validation sont entourées de dates d'entraînement : le modèle **interpole**. En production, il devra **extrapoler** vers le futur, ce que `TimeSeriesSplit` simule : l'erreur honnête est bien plus élevée (la forêt ne prolonge pas la tendance).

**Défi** : retirez `t` des variables et gardez seulement la saisonnalité. Les deux scores se rapprochent-ils ?

## Démonstration 3 : une différence significative ?

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import RepeatedStratifiedKFold, cross_val_score

X, y = make_classification(n_samples=600, n_features=15, n_informative=6, random_state=4)
cv = RepeatedStratifiedKFold(n_splits=5, n_repeats=5, random_state=0)
a = cross_val_score(LogisticRegression(max_iter=1000), X, y, cv=cv, scoring="roc_auc")
b = cross_val_score(RandomForestClassifier(n_estimators=200, random_state=0), X, y, cv=cv, scoring="roc_auc")
diff = b - a                                                          # différence pli par pli, sur les mêmes plis
print(f"Logistique : {a.mean():.3f} ± {a.std():.3f}")
print(f"Forêt      : {b.mean():.3f} ± {b.std():.3f}")
print(f"Différence moyenne : {diff.mean():+.3f}, forêt meilleure dans {np.mean(diff > 0):.0%} des 25 plis")
```

Comparer les deux modèles **sur les mêmes plis** élimine la variabilité due au découpage. Si l'un gagne dans presque tous les plis, la différence est solide ; s'il gagne une fois sur deux, elle ne l'est pas.

**Défi** : refaites la comparaison avec 150 observations seulement. Que devient la proportion de plis gagnés ?
