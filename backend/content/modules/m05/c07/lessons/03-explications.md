---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## L'exactitude trompeuse

```python-run
import numpy as np
from sklearn.metrics import accuracy_score, confusion_matrix, precision_score, recall_score

rng = np.random.default_rng(0)
y = (rng.random(1000) < 0.03).astype(int)               # 3 % de positifs
toujours_negatif = np.zeros(1000, dtype=int)
print(f"Exactitude du modèle qui ne détecte rien : {accuracy_score(y, toujours_negatif):.1%}")
print(f"Rappel : {recall_score(y, toujours_negatif):.0%}")
print(confusion_matrix(y, toujours_negatif))
```

97 % d'exactitude… et aucun positif détecté. Sur des classes déséquilibrées, regardez le rappel, la précision et la matrice de confusion.

## Précision et rappel selon le seuil

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import precision_score, recall_score
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=4000, weights=[0.9], flip_y=0.02, random_state=1)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)
p = LogisticRegression(max_iter=1000).fit(X_tr, y_tr).predict_proba(X_te)[:, 1]
for seuil in [0.1, 0.3, 0.5, 0.7, 0.9]:
    pred = (p >= seuil).astype(int)
    print(f"seuil {seuil:.1f} : précision {precision_score(y_te, pred, zero_division=0):.2f} | rappel {recall_score(y_te, pred):.2f} | alertes {pred.sum()}")
```

Baisser le seuil augmente le rappel et diminue la précision : c'est un **arbitrage** que le métier doit trancher.

## ROC et précision-rappel

```python-run
import matplotlib.pyplot as plt
from sklearn.datasets import make_classification
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import PrecisionRecallDisplay, RocCurveDisplay
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=6000, weights=[0.98], class_sep=0.8, random_state=2)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.4, random_state=0, stratify=y)
modele = LogisticRegression(max_iter=1000).fit(X_tr, y_tr)

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 4))
RocCurveDisplay.from_estimator(modele, X_te, y_te, ax=ax1)
ax1.plot([0, 1], [0, 1], "k--", lw=1)
ax1.set_title("Courbe ROC")
PrecisionRecallDisplay.from_estimator(modele, X_te, y_te, ax=ax2)
ax2.axhline(y_te.mean(), color="k", linestyle="--", lw=1)
ax2.set_title("Courbe précision-rappel")
plt.tight_layout()
plt.show()
```

Avec 2 % de positifs, l'AUC ROC paraît très bonne, mais la courbe précision-rappel montre qu'à rappel élevé la précision chute fortement : beaucoup de fausses alertes.

## Le seuil qui minimise le coût

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=5000, weights=[0.85], flip_y=0.03, random_state=3)
X_tr, X_val, y_tr, y_val = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)
p = LogisticRegression(max_iter=1000).fit(X_tr, y_tr).predict_proba(X_val)[:, 1]

cout_fn, cout_fp = 500, 50                        # un client perdu coûte 500 MAD, une relance inutile 50 MAD
seuils = np.linspace(0.01, 0.99, 99)
couts = []
for s in seuils:
    vn, fp, fn, vp = confusion_matrix(y_val, (p >= s).astype(int)).ravel()
    couts.append(cout_fn * fn + cout_fp * fp)
meilleur = seuils[int(np.argmin(couts))]
print(f"Coût au seuil 0,5 : {couts[49]:,} MAD")
print(f"Meilleur seuil : {meilleur:.2f}, coût {min(couts):,} MAD")
print(f"Seuil théorique c_FP / (c_FP + c_FN) = {cout_fp / (cout_fp + cout_fn):.2f}")
```

Quand un faux négatif coûte dix fois plus qu'un faux positif, le meilleur seuil est inférieur à 0,5 et le coût baisse d'environ 20 %. Il reste au-dessus de la valeur théorique : celle-ci suppose des probabilités parfaitement calibrées. Elle donne un point de départ, mais c'est la recherche sur le jeu de validation qui décide.

## La validation par groupes

```python-run
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import GroupKFold, KFold, cross_val_score

rng = np.random.default_rng(4)
n_patients, mesures = 60, 20
patient = np.repeat(np.arange(n_patients), mesures)
effet_patient = rng.normal(0, 3, n_patients)[patient]               # chaque patient a son propre niveau
identifiant = (patient % 7) * 10 + patient / 10 + rng.normal(0, 0.01, len(patient))  # une mesure propre à chaque patient (taille, âge…)
X = np.column_stack([rng.normal(size=len(patient)), identifiant])
y = 0.5 * X[:, 0] + effet_patient + rng.normal(0, 1, len(patient))

rf = RandomForestRegressor(n_estimators=100, random_state=0)
print(f"KFold      : R² {cross_val_score(rf, X, y, cv=KFold(5, shuffle=True, random_state=0)).mean():.2f}")
print(f"GroupKFold : R² {cross_val_score(rf, X, y, cv=GroupKFold(5), groups=patient).mean():.2f}")
```

La deuxième variable permet de **reconnaître** le patient. Avec un découpage aléatoire, le modèle retrouve dans la validation des patients vus à l'entraînement et paraît excellent ; avec `GroupKFold`, chaque patient de validation est nouveau, et le score honnête s'effondre : le R² devient même négatif, le modèle fait pire que la moyenne sur de nouveaux patients.
