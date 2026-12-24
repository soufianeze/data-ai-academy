---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : comparer des méthodes d'imputation sur des trous simulés

La meilleure façon de choisir une méthode : partir de données **complètes**, y créer des trous selon un mécanisme réaliste, et mesurer l'erreur de chaque méthode sur les valeurs effacées.

```python-run
import numpy as np
import pandas as pd
from sklearn.experimental import enable_iterative_imputer  # noqa: F401  (active IterativeImputer)
from sklearn.impute import IterativeImputer, KNNImputer, SimpleImputer

rng = np.random.default_rng(7)
n = 1500
age = rng.uniform(20, 65, n)
experience = np.clip(age - 22 - rng.exponential(3, n), 0, None)
salaire = 6000 + 450 * experience + rng.normal(0, 2500, n)
complet = pd.DataFrame({"age": age, "experience": experience, "salaire": salaire})

troue = complet.copy()
masque = rng.random(n) < np.where(complet["age"] < 35, 0.35, 0.1)   # MAR : dépend de l'âge
troue.loc[masque, "salaire"] = np.nan

methodes = {
    "médiane": SimpleImputer(strategy="median"),
    "5 voisins": KNNImputer(n_neighbors=5),
    "itérative": IterativeImputer(random_state=0),
}
for nom, imputeur in methodes.items():
    rempli = pd.DataFrame(imputeur.fit_transform(troue), columns=troue.columns)   # tableau NumPy -> DataFrame
    erreur = (rempli.loc[masque, "salaire"] - complet.loc[masque, "salaire"]).abs().mean()
    biais = rempli["salaire"].mean() - complet["salaire"].mean()
    print(f"{nom:<10} erreur moyenne {erreur:6.0f} MAD | biais sur la moyenne {biais:+6.0f} MAD")
```

**Ce qu'il faut remarquer**

- La médiane globale ignore que les salaires manquants sont surtout ceux des jeunes : elle **surestime** leur salaire et biaise la moyenne.
- Les méthodes par modèle utilisent l'âge et l'expérience : erreur et biais diminuent nettement.
- `KNNImputer` est sensible aux échelles : en pratique, on standardise les variables avant de l'utiliser.
- `IterativeImputer` est encore expérimental dans scikit-learn, d'où l'import d'activation.

## Programme 2 : une imputation sans fuite de données

```python-run
import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(8)
n = 3000
X = pd.DataFrame({"revenu": rng.lognormal(9, 0.5, n), "dette": rng.lognormal(8, 0.8, n)})
y = (rng.random(n) < 1 / (1 + np.exp(-(X["dette"] / X["revenu"] - 0.5) * 3))).astype(int)
X.loc[rng.random(n) < 0.2, "revenu"] = np.nan

X_app, X_test, y_app, y_test = train_test_split(X, y, test_size=0.25, random_state=0)
modele = make_pipeline(
    SimpleImputer(strategy="median", add_indicator=True),   # médiane + colonne « était manquant »
    StandardScaler(),
    LogisticRegression(),
)
modele.fit(X_app, y_app)                                    # médianes apprises sur l'entraînement seulement
print("Médianes apprises :", modele[0].statistics_.round(0))
print(f"Exactitude sur le test : {modele.score(X_test, y_test):.3f}")
```

**Ce qu'il faut remarquer**

- Le **pipeline** enchaîne imputation, standardisation et modèle : `fit` apprend les médianes sur l'entraînement, `score` les applique au test sans les recalculer.
- `add_indicator=True` ajoute automatiquement l'indicateur de valeur manquante.
- Calculer les médianes sur toutes les données avant de séparer serait une (petite) fuite d'information du test vers le modèle.
