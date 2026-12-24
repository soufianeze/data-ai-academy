---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Bagging et boosting

Le chapitre 3 a présenté le **bagging** : des arbres profonds entraînés **en parallèle** et moyennés pour réduire la **variance**. Le **boosting** suit la logique inverse :

| | Bagging (forêt aléatoire) | Boosting |
|---|---|---|
| Arbres | Profonds, indépendants | Peu profonds (2 à 8 niveaux), **séquentiels** |
| Chaque arbre | Voit un échantillon bootstrap | Corrige les erreurs des précédents |
| Réduit surtout | La variance | Le **biais** |
| Réglages | Peu sensibles | Plus sensibles (taux d'apprentissage, nombre d'arbres) |
| Risque | Faible sur-apprentissage | Sur-apprend si trop d'arbres sans arrêt anticipé |

## 2. Le gradient boosting pas à pas

Pour une régression avec une perte quadratique :

1. partir d'une prédiction constante $F_0(x) = \bar{y}$ ;
2. calculer les **résidus** $r_i = y_i - F_{m-1}(x_i)$ ;
3. entraîner un petit arbre $h_m$ pour prédire ces résidus ;
4. mettre à jour : $F_m(x) = F_{m-1}(x) + \eta \, h_m(x)$, où $\eta$ est le **taux d'apprentissage** (par exemple 0,1) ;
5. recommencer $M$ fois.

Chaque arbre apprend **ce que les précédents n'ont pas encore compris**. Le taux d'apprentissage $\eta$ fait de petits pas prudents : plus il est petit, plus il faut d'arbres, mais meilleure est généralement la généralisation.

**Pourquoi « gradient » ?** Pour la perte quadratique $\frac{1}{2}(y - F)^2$, le résidu $y - F$ est exactement le **gradient négatif** de la perte par rapport à la prédiction. Le gradient boosting généralise l'idée à n'importe quelle perte dérivable : log-loss pour la classification, perte absolue, perte de Poisson… Chaque arbre fait un pas de **descente de gradient** dans l'espace des fonctions.

## 3. Les hyperparamètres essentiels

| Hyperparamètre | scikit-learn (`HistGradientBoosting`) | XGBoost | Effet |
|---|---|---|---|
| Taux d'apprentissage | `learning_rate` | `learning_rate` (`eta`) | Petit = plus d'arbres, plus robuste |
| Nombre d'arbres | `max_iter` | `n_estimators` | Trop = sur-apprentissage, à régler par arrêt anticipé |
| Complexité d'un arbre | `max_depth`, `max_leaf_nodes` | `max_depth` | 3 à 8 en général |
| Taille minimale des feuilles | `min_samples_leaf` | `min_child_weight` | Plus grand = plus régulier |
| Sous-échantillonnage | — | `subsample`, `colsample_bytree` | Ajoute du hasard, réduit la variance |
| Régularisation | `l2_regularization` | `reg_lambda`, `reg_alpha`, `gamma` | Pénalise la complexité |

**Stratégie simple** : fixer un taux d'apprentissage (0,05 à 0,1), une profondeur modérée, et laisser l'**arrêt anticipé** choisir le nombre d'arbres.

## 4. L'arrêt anticipé

On surveille l'erreur sur un **jeu de validation** à chaque nouvel arbre et on s'arrête quand elle ne s'améliore plus pendant $k$ itérations (la **patience**) :

```python
from xgboost import XGBClassifier

modele = XGBClassifier(n_estimators=2000, learning_rate=0.05, max_depth=4,
                       subsample=0.8, colsample_bytree=0.8, early_stopping_rounds=50,
                       eval_metric="auc")
modele.fit(X_tr, y_tr, eval_set=[(X_val, y_val)], verbose=False)
print(modele.best_iteration)
```

Avec scikit-learn : `HistGradientBoostingClassifier(early_stopping=True, validation_fraction=0.1, n_iter_no_change=20)`.

## 5. XGBoost, LightGBM, CatBoost

Ces trois bibliothèques implémentent le gradient boosting avec de nombreuses optimisations : histogrammes de valeurs, parallélisme, gestion native des valeurs manquantes, régularisation intégrée. Elles dominent les compétitions et la pratique industrielle sur les **données tabulaires**.

- **XGBoost** : la référence historique, très complète.
- **LightGBM** : très rapide sur de gros volumes (croissance des arbres feuille par feuille).
- **CatBoost** : gère nativement et finement les variables catégorielles.
- `HistGradientBoosting` de scikit-learn s'inspire de LightGBM et suffit dans beaucoup de cas.

## 6. Le déséquilibre de classes

Pour une classe rare (fraude), XGBoost propose `scale_pos_weight` (≈ nombre de négatifs / nombre de positifs) et scikit-learn `class_weight="balanced"`. Ces poids changent les probabilités prédites : si l'on a besoin de probabilités fiables, on préfère souvent ne pas pondérer et ajuster le **seuil**.

## À retenir

- Boosting : des arbres peu profonds ajoutés en séquence, chacun ajusté sur les erreurs (gradients) des précédents.
- Le taux d'apprentissage et le nombre d'arbres vont ensemble ; l'arrêt anticipé règle le second.
- Le boosting réduit le biais ; il peut sur-apprendre, contrairement à l'ajout d'arbres dans une forêt.
- XGBoost, LightGBM, CatBoost et `HistGradientBoosting` sont les modèles de référence pour les données tabulaires.
