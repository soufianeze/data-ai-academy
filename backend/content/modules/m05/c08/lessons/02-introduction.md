---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Paramètres et hyperparamètres

- Les **paramètres** sont appris par `fit` : les coefficients d'une régression, les seuils d'un arbre.
- Les **hyperparamètres** sont fixés **avant** l'entraînement : la profondeur maximale, le taux d'apprentissage, la force de régularisation, le nombre de voisins.

Les hyperparamètres contrôlent la **complexité** du modèle et donc l'équilibre entre sous- et sur-apprentissage. On les choisit par **validation croisée**, jamais sur le test.

| Modèle | Hyperparamètres les plus influents |
|---|---|
| Régression Ridge / Lasso / logistique | `alpha` ou `C` (force de régularisation, échelle logarithmique) |
| k plus proches voisins | `n_neighbors`, `weights` |
| Arbre de décision | `max_depth`, `min_samples_leaf` |
| Forêt aléatoire | `max_features`, `min_samples_leaf` (`n_estimators` : plus est mieux, jusqu'au coût) |
| Gradient boosting | `learning_rate` et nombre d'arbres (arrêt anticipé), `max_depth`, `min_samples_leaf`, sous-échantillonnage, `l2_regularization` |

## 2. La recherche par grille

On définit une liste de valeurs pour chaque hyperparamètre ; `GridSearchCV` évalue **toutes les combinaisons** par validation croisée, puis réentraîne la meilleure sur tout le jeu (`refit=True`).

- **Avantage** : exhaustive et simple.
- **Limite** : le nombre de combinaisons explose. 5 hyperparamètres × 5 valeurs = 3 125 combinaisons, × 5 plis = 15 625 entraînements.

On règle un **pipeline complet** pour que la préparation soit refaite dans chaque pli : les noms s'écrivent `etape__parametre`.

## 3. La recherche aléatoire

`RandomizedSearchCV` tire `n_iter` combinaisons au hasard dans des **distributions**. Pourquoi est-ce souvent meilleur qu'une grille à budget égal ? Parce que tous les hyperparamètres n'ont pas la même importance : avec 9 essais, une grille 3 × 3 n'essaie que 3 valeurs de l'hyperparamètre important, la recherche aléatoire en essaie 9.

Pour les hyperparamètres d'échelle (taux d'apprentissage, régularisation), on tire sur une échelle **logarithmique** : `loguniform(1e-4, 1e1)` explore autant entre 0,001 et 0,01 qu'entre 1 et 10.

## 4. L'optimisation bayésienne

Les recherches par grille et aléatoire n'apprennent rien des essais précédents. L'optimisation bayésienne construit un **modèle de substitution** du score en fonction des hyperparamètres et choisit le prochain essai là où le gain espéré est le plus grand, en arbitrant entre **exploitation** (près des meilleurs essais) et **exploration** (zones peu connues).

**Optuna** est la bibliothèque la plus utilisée :

```python
import optuna
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import cross_val_score


def objectif(essai):
    modele = HistGradientBoostingClassifier(
        learning_rate=essai.suggest_float("learning_rate", 0.01, 0.3, log=True),
        max_depth=essai.suggest_int("max_depth", 2, 10),
        min_samples_leaf=essai.suggest_int("min_samples_leaf", 5, 100, log=True),
        l2_regularization=essai.suggest_float("l2_regularization", 1e-3, 10, log=True),
        random_state=0)
    return cross_val_score(modele, X_tr, y_tr, cv=5, scoring="roc_auc").mean()


etude = optuna.create_study(direction="maximize", sampler=optuna.samplers.TPESampler(seed=0))
etude.optimize(objectif, n_trials=60)
print(etude.best_params, etude.best_value)
```

Optuna sait aussi **élaguer** (*pruning*) les essais peu prometteurs avant la fin, et propose des graphiques d'importance des hyperparamètres.

## 5. La validation croisée imbriquée

Le meilleur score d'une recherche est **optimiste** : on a choisi, parmi de nombreux essais, celui qui a eu de la chance sur ces plis. Pour estimer honnêtement la performance de **toute la procédure** (réglage compris) :

- une boucle **externe** découpe les données en plis d'évaluation ;
- dans chaque pli externe, une boucle **interne** fait la recherche sur la partie entraînement ;
- le modèle réglé est évalué sur le pli externe, jamais vu.

```python
recherche = GridSearchCV(pipeline, grille, cv=3)
scores = cross_val_score(recherche, X, y, cv=5)       # chaque pli externe relance la recherche
```

Plus simplement, avec un jeu de **test** mis de côté dès le départ, le score sur le test du modèle réglé est honnête.

## 6. Gérer le budget

- **Commencer large et grossier**, puis affiner autour des meilleures zones.
- Régler d'abord les hyperparamètres **les plus influents** ; pour le boosting, utiliser l'arrêt anticipé plutôt que de régler le nombre d'arbres.
- La **recherche par halving** (`HalvingGridSearchCV`, `HalvingRandomSearchCV`) évalue beaucoup de candidats avec peu de données, puis garde les meilleurs et augmente les ressources.
- S'arrêter quand le gain devient **inférieur à la dispersion** de la validation croisée : au-delà, on optimise le bruit.

## À retenir

- Les hyperparamètres se choisissent par validation croisée, sur un pipeline complet.
- Grille : exhaustive mais explosive ; aléatoire : meilleure à budget égal ; bayésienne (Optuna) : apprend des essais.
- Échelles logarithmiques pour les taux et régularisations.
- Le meilleur score d'une recherche est optimiste : validation imbriquée ou test intact.
- Un gain inférieur à la dispersion des plis n'est pas un gain.
