---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un rapport d'évaluation complet pour un classifieur : validation croisée avec dispersion, comparaison à une référence, matrice de confusion au seuil choisi, et calibration.

```python-run
import numpy as np
from sklearn.calibration import calibration_curve
from sklearn.datasets import make_classification
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, classification_report, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split

X, y = make_classification(n_samples=6000, n_features=20, n_informative=8, weights=[0.9], flip_y=0.03, random_state=7)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)
cv = StratifiedKFold(5, shuffle=True, random_state=0)                    # 1. des plis qui gardent 10 % de positifs

modeles = {"référence (classe majoritaire)": DummyClassifier(strategy="prior"),
           "régression logistique": LogisticRegression(max_iter=2000),
           "gradient boosting": HistGradientBoostingClassifier(random_state=0)}
for nom, m in modeles.items():
    r = cross_validate(m, X_tr, y_tr, cv=cv, scoring=["roc_auc", "average_precision"])   # 2. plusieurs métriques
    print(f"{nom:<32} AUC {r['test_roc_auc'].mean():.3f} ± {r['test_roc_auc'].std():.3f} | "
          f"AUC-PR {r['test_average_precision'].mean():.3f} ± {r['test_average_precision'].std():.3f}")

final = HistGradientBoostingClassifier(random_state=0).fit(X_tr, y_tr)  # 3. le modèle retenu, sur tout l'entraînement
p = final.predict_proba(X_te)[:, 1]
print(f"\nTest : AUC {roc_auc_score(y_te, p):.3f} | AUC-PR {average_precision_score(y_te, p):.3f} | Brier {brier_score_loss(y_te, p):.4f}")

seuil = 0.3                                                             # 4. un seuil fixé à l'avance par le métier
print(classification_report(y_te, (p >= seuil).astype(int), target_names=["négatif", "positif"], digits=3))

frac_pos, prob_moy = calibration_curve(y_te, p, n_bins=5, strategy="uniform")   # 5. la calibration
for pm, fp in zip(prob_moy, frac_pos):
    print(f"probabilité prédite {pm:.2f} -> fréquence observée {fp:.2f}")
```

**Ce qu'il faut remarquer**

- La **référence** `DummyClassifier` donne une AUC de 0,5 et une AUC-PR égale au taux de positifs : tout modèle doit la battre nettement.
- Chaque score est donné avec son **écart-type** entre plis : l'écart entre deux modèles n'a de sens que s'il dépasse cette dispersion.
- `classification_report` affiche précision, rappel et F1 pour chaque classe au seuil choisi.
- La courbe de calibration compare, par tranche, la probabilité moyenne prédite à la fréquence réelle des positifs.
- Ici, dans les tranches intermédiaires, le modèle **sous-estime** la fréquence réelle des positifs : si les probabilités servent directement (calcul d'une perte attendue, par exemple), une recalibration avec `CalibratedClassifierCV` est utile.
