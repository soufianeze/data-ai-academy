---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. L'arbre de décision

Un arbre de décision pose une suite de **questions binaires** sur les variables :

```
                 retards_anterieurs <= 1 ?
                 /                      \
               oui                      non
        taux_effort <= 0,35 ?        défaut probable (62 %)
          /          \
     faible (6 %)   moyen (21 %)
```

Chaque **feuille** donne une prédiction : la classe majoritaire (classification) ou la moyenne (régression) des observations d'entraînement qui y aboutissent.

## 2. Comment l'arbre choisit ses questions

À chaque nœud, l'algorithme essaie **toutes les variables** et **tous les seuils** possibles, et retient la division qui rend les deux groupes les plus **purs**.

**Impureté de Gini** d'un groupe dont les classes ont les proportions $p_k$ :

$$G = 1 - \sum_k p_k^2$$

- un groupe pur (une seule classe) : $G = 0$ ;
- deux classes à 50/50 : $G = 0{,}5$.

Le **gain** d'une division est la baisse de l'impureté pondérée :

$$\text{Gain} = G_{\text{parent}} - \left(\frac{n_g}{n} G_g + \frac{n_d}{n} G_d\right)$$

D'autres critères existent : l'**entropie** $-\sum p_k \log_2 p_k$ (classification) et la **variance** ou erreur quadratique (régression).

L'algorithme est **glouton** : il choisit la meilleure division à chaque étape, sans revenir en arrière.

## 3. Forces et faiblesses de l'arbre

| Forces | Faiblesses |
|---|---|
| Lisible : se traduit en règles | Instable : un petit changement de données change l'arbre |
| Pas besoin de standardiser | Sur-apprend facilement s'il est profond |
| Capte non-linéarités et interactions | Frontières en escalier, ne sait pas extrapoler |
| Gère variables numériques et catégorielles | Peu performant seul |

**Contrôler la complexité** : `max_depth` (profondeur), `min_samples_leaf` (taille minimale d'une feuille), `min_samples_split`, `ccp_alpha` (élagage par coût-complexité).

## 4. Le bagging

Un arbre profond a une **variance** élevée. Idée : entraîner **beaucoup d'arbres** sur des versions légèrement différentes des données et **moyenner** leurs prédictions. La moyenne de modèles indépendants a une variance plus faible.

**Bagging** (*bootstrap aggregating*) :

1. tirer $B$ échantillons **bootstrap** (tirage avec remise de $n$ observations parmi $n$) ;
2. entraîner un arbre sur chacun ;
3. agréger : vote majoritaire ou moyenne.

Chaque échantillon bootstrap laisse de côté environ **37 %** des observations ($(1 - 1/n)^n \approx e^{-1}$). Elles servent à estimer l'erreur sans jeu de validation : c'est l'erreur **out-of-bag** (OOB).

## 5. La forêt aléatoire

La forêt aléatoire (*Random Forest*) ajoute une seconde source de hasard : à chaque division, l'arbre ne considère qu'un **sous-ensemble aléatoire de variables** (`max_features`). Les arbres sont ainsi moins corrélés entre eux, et leur moyenne plus stable.

| Hyperparamètre | Rôle | Valeur typique |
|---|---|---|
| `n_estimators` | Nombre d'arbres | 200 à 1 000 (plus = plus stable, jamais de sur-apprentissage dû au nombre) |
| `max_features` | Variables considérées par division | √p (classification), p/3 à p (régression) |
| `max_depth`, `min_samples_leaf` | Complexité de chaque arbre | Arbres profonds par défaut |
| `oob_score=True` | Calculer l'erreur out-of-bag | Pratique pour régler sans validation croisée |

La forêt aléatoire est un excellent **modèle de référence** pour les données tabulaires : robuste, peu de réglages, rarement mauvaise.

## 6. L'importance des variables

- **Importance par impureté** (`feature_importances_`) : la baisse d'impureté totale apportée par chaque variable. Rapide, mais **biaisée** en faveur des variables continues ou à nombreuses modalités, et calculée sur l'entraînement.
- **Importance par permutation** (`permutation_importance`) : la baisse de performance quand on mélange une variable sur des données de validation. Plus fiable, mais partagée entre variables corrélées.

L'importance dit **ce que le modèle utilise**, pas ce qui **cause** la cible.

## À retenir

- Un arbre divise les données pour réduire l'impureté (Gini, entropie, variance).
- Un arbre profond sur-apprend ; on limite sa profondeur ou la taille de ses feuilles.
- Bagging : moyenner des arbres entraînés sur des échantillons bootstrap réduit la variance.
- Forêt aléatoire : bagging + sous-ensembles de variables ; l'erreur OOB évalue sans validation.
- Préférer l'importance par permutation, et ne pas la confondre avec la causalité.
