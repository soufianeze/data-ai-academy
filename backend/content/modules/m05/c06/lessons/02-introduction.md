---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Pourquoi sélectionner des variables ?

Ajouter des variables n'améliore pas toujours un modèle :

- les variables **inutiles** ajoutent du bruit et favorisent le **sur-apprentissage**, surtout quand les observations sont peu nombreuses ;
- chaque variable a un **coût** : collecte, stockage, qualité à surveiller, latence en production ;
- un modèle à 10 variables s'**explique** mieux qu'un modèle à 300 ;
- moins de variables, c'est moins de risques de **rupture** quand une source de données change.

On distingue trois familles de méthodes.

## 2. Les méthodes filtres

Elles évaluent chaque variable **indépendamment du modèle final**, par une statistique :

| Méthode | Principe | Outil scikit-learn |
|---|---|---|
| Variance quasi nulle | Une variable presque constante n'apporte rien | `VarianceThreshold` |
| Corrélation entre variables | Retirer l'une de deux variables très corrélées | `df.corr()` |
| Test statistique | Lien entre chaque variable et la cible (ANOVA F, χ²) | `SelectKBest(f_classif)` |
| Information mutuelle | Dépendance quelconque, y compris non linéaire | `mutual_info_classif` |

**Avantages** : rapides, simples. **Limites** : ignorent les **interactions** (deux variables inutiles seules mais utiles ensemble) et les **redondances** (dix copies d'une bonne variable sont toutes bien classées).

## 3. Les méthodes wrappers

Elles **entraînent le modèle** sur différents sous-ensembles de variables et gardent le meilleur :

- **sélection avant** : partir de zéro variable et ajouter, à chaque étape, celle qui améliore le plus le score de validation croisée ;
- **sélection arrière** : partir de toutes les variables et retirer la moins utile ;
- **RFE** (*Recursive Feature Elimination*) : entraîner, retirer la variable de plus faible coefficient ou importance, recommencer.

**Avantages** : tiennent compte du modèle et des interactions. **Limites** : coûteuses (beaucoup d'entraînements) et risque de sur-ajuster la sélection au jeu de validation.

## 4. Les méthodes embarquées

La sélection se fait **pendant l'apprentissage** :

- le **Lasso** (chapitre 2) annule les coefficients des variables inutiles ;
- les **arbres** et forêts fournissent une importance ; `SelectFromModel` garde les variables au-dessus d'un seuil.

**Avantages** : un bon compromis entre coût et qualité.

## 5. La règle d'or : sélectionner dans la validation croisée

Si l'on choisit les variables en regardant **toutes** les données, puis que l'on évalue le modèle par validation croisée, les données de validation ont servi à la sélection : le score est **trop optimiste**. Avec beaucoup de variables et peu d'observations, on peut obtenir un score excellent sur une cible purement aléatoire (chapitre 1, démonstration 2).

La solution : mettre la sélection **dans un `Pipeline`**. Elle est alors refaite dans chaque pli, sur les seules données d'entraînement du pli :

```python
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline

modele = make_pipeline(SelectKBest(f_classif, k=20), LogisticRegression(max_iter=1000))
score = cross_val_score(modele, X, y, cv=5).mean()     # honnête
```

Le nombre de variables `k` est lui-même un **hyperparamètre** : on le choisit par validation croisée (`GridSearchCV`), puis on évalue sur un test intact.

## 6. Mesurer l'effet de la sélection

- comparer le score de validation croisée **avec** et **sans** sélection ;
- tracer le score en fonction du **nombre de variables** : souvent, une petite partie des variables donne presque toute la performance ;
- vérifier la **stabilité** : les mêmes variables sont-elles retenues d'un pli à l'autre ? Des variables qui changent sans cesse ne doivent pas être sur-interprétées.

## À retenir

- Sélectionner pour la performance, la simplicité, le coût et la robustesse.
- Filtres : rapides mais univariés ; wrappers : précis mais coûteux ; embarqués : bon compromis.
- Toujours sélectionner **à l'intérieur** de la validation croisée (Pipeline).
- Le nombre de variables est un hyperparamètre ; vérifier la stabilité des variables retenues.
