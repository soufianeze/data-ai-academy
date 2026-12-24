---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. La régression linéaire

Le modèle prédit la cible comme une **combinaison linéaire** des variables :

$$\hat{y} = \beta_0 + \beta_1 x_1 + \beta_2 x_2 + \dots + \beta_p x_p$$

Les coefficients minimisent la **somme des carrés des résidus** (moindres carrés ordinaires) :

$$\min_\beta \sum_i (y_i - \hat{y}_i)^2$$

**Interprétation** : $\beta_j$ est la variation de $\hat{y}$ quand $x_j$ augmente d'une unité, **toutes les autres variables restant égales**. Pour une variable encodée en one-hot, c'est l'écart par rapport à la modalité de référence.

Pour comparer l'importance des variables, on standardise d'abord : un coefficient mesure alors l'effet d'une hausse d'**un écart-type**.

## 2. Les hypothèses

| Hypothèse | Ce qui se passe si elle est violée | Diagnostic |
|---|---|---|
| Relation linéaire | Biais, prédictions systématiquement fausses par endroits | Résidus en fonction des prédictions : forme en U |
| Résidus indépendants | Incertitudes sous-estimées | Résidus dans l'ordre du temps |
| Variance constante | Intervalles faux | Résidus « en entonnoir » |
| Pas de colinéarité forte | Coefficients instables, signes absurdes | Corrélations, VIF |

Les prédictions restent souvent utiles même si les hypothèses sont imparfaites ; ce sont surtout l'**interprétation** et les **intervalles** qui en souffrent. Une transformation (logarithme de la cible, termes au carré) corrige souvent la non-linéarité.

## 3. La régression logistique

Pour une cible binaire (0 ou 1), on modélise la **probabilité** que $y = 1$ :

$$P(y=1 \mid x) = \sigma(\beta_0 + \beta_1 x_1 + \dots) \quad \text{avec} \quad \sigma(z) = \frac{1}{1 + e^{-z}}$$

La sigmoïde $\sigma$ transforme un score réel en probabilité entre 0 et 1. Les coefficients sont appris en minimisant la **log-loss** (entropie croisée).

**Interprétation** : le modèle est linéaire sur le **logarithme des cotes** :

$$\log\frac{p}{1-p} = \beta_0 + \beta_1 x_1 + \dots$$

Quand $x_j$ augmente d'une unité, les cotes sont multipliées par $e^{\beta_j}$ : c'est le **rapport de cotes** (*odds ratio*). Un coefficient de 0,7 multiplie les cotes par 2.

**Décision** : on classe en 1 si $p \geq$ seuil. Le seuil par défaut de 0,5 n'est pas toujours le bon : pour une détection de fraude, on abaisse le seuil pour en rater moins, au prix de plus de fausses alertes.

## 4. La régularisation

Avec beaucoup de variables ou des variables corrélées, les moindres carrés **sur-apprennent** : coefficients énormes, instables. La régularisation ajoute une **pénalité** sur la taille des coefficients :

| Méthode | Pénalité | Effet |
|---|---|---|
| **Ridge** (L2) | $\alpha \sum \beta_j^2$ | Rétrécit tous les coefficients, stabilise en cas de colinéarité |
| **Lasso** (L1) | $\alpha \sum \lvert\beta_j\rvert$ | Met certains coefficients **exactement à zéro** : sélection de variables |
| **Elastic Net** | mélange des deux | Sélection et stabilité |

- $\alpha$ (ou `C = 1/α` pour la régression logistique de scikit-learn) règle la force : grand $\alpha$ → modèle simple (biais), petit $\alpha$ → modèle complexe (variance).
- On choisit $\alpha$ par **validation croisée** (`RidgeCV`, `LassoCV`, `LogisticRegressionCV`).
- Les variables doivent être **standardisées** : la pénalité dépend de l'échelle des coefficients.
- La régression logistique de scikit-learn est **régularisée par défaut** (L2, `C=1`).

## À retenir

- Régression linéaire : moindres carrés, coefficients « toutes choses égales par ailleurs ».
- Vérifier les résidus ; transformer si la relation n'est pas linéaire.
- Régression logistique : probabilité par la sigmoïde ; $e^{\beta}$ est un rapport de cotes ; le seuil est un choix métier.
- Ridge stabilise, Lasso sélectionne ; standardiser avant de régulariser ; choisir $\alpha$ par validation croisée.
