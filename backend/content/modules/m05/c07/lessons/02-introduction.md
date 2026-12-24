---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Une métrique traduit un objectif

Un modèle n'est ni « bon » ni « mauvais » dans l'absolu : il l'est **pour un usage**. La métrique doit refléter ce que coûte une erreur dans ce contexte, et l'on compare toujours à une **référence** (moyenne, classe majoritaire, règle métier).

## 2. Les métriques de régression

| Métrique | Formule | Lecture |
|---|---|---|
| MAE | $\frac{1}{n}\sum \lvert y - \hat{y} \rvert$ | Erreur moyenne, dans l'unité de la cible ; robuste aux valeurs extrêmes |
| RMSE | $\sqrt{\frac{1}{n}\sum (y - \hat{y})^2}$ | Pénalise fortement les grosses erreurs |
| R² | $1 - \frac{\sum (y - \hat{y})^2}{\sum (y - \bar{y})^2}$ | Part de la variance expliquée ; 0 = la moyenne, négatif = pire que la moyenne |
| MAPE | $\frac{1}{n}\sum \frac{\lvert y - \hat{y} \rvert}{\lvert y \rvert}$ | Erreur relative ; instable quand $y$ est proche de 0 |

La MAE et la RMSE se comparent entre modèles sur les **mêmes données** ; le R² et la MAPE permettent de comparer des problèmes d'échelles différentes, avec prudence.

## 3. La matrice de confusion

Pour une classification binaire, au seuil choisi :

| | Prédit négatif | Prédit positif |
|---|---|---|
| **Réel négatif** | Vrais négatifs (VN) | Faux positifs (FP) |
| **Réel positif** | Faux négatifs (FN) | Vrais positifs (VP) |

D'où les métriques :

- **exactitude** $= \frac{VP + VN}{n}$ : trompeuse quand les classes sont déséquilibrées ;
- **précision** $= \frac{VP}{VP + FP}$ : parmi les alertes, la part de vraies ;
- **rappel** (sensibilité) $= \frac{VP}{VP + FN}$ : parmi les vrais positifs, la part détectée ;
- **spécificité** $= \frac{VN}{VN + FP}$ ;
- **F1** $= 2 \cdot \frac{\text{précision} \cdot \text{rappel}}{\text{précision} + \text{rappel}}$ : la moyenne harmonique des deux.

## 4. Les courbes ROC et précision-rappel

Un classifieur produit un **score** ; chaque seuil donne une matrice de confusion différente.

- La **courbe ROC** trace le rappel (taux de vrais positifs) en fonction du taux de faux positifs pour tous les seuils. L'**AUC** est la probabilité qu'un positif tiré au hasard ait un score supérieur à celui d'un négatif tiré au hasard : 0,5 = hasard, 1 = parfait.
- La **courbe précision-rappel** est plus informative quand les positifs sont **rares** : une AUC ROC élevée peut cacher une précision faible. Sa référence est le taux de positifs, pas 0,5.

## 5. Choisir le seuil

Le seuil de 0,5 n'a rien de spécial. Si un faux négatif coûte $c_{FN}$ et un faux positif $c_{FP}$, on choisit le seuil qui **minimise le coût total** $c_{FN} \cdot FN + c_{FP} \cdot FP$, mesuré sur un jeu de **validation** (pas sur le test). Pour des probabilités bien calibrées, le seuil optimal théorique vaut $\frac{c_{FP}}{c_{FP} + c_{FN}}$.

## 6. La calibration

Un modèle est **calibré** si, parmi les cas auxquels il attribue 30 %, environ 30 % sont positifs. On le vérifie avec une **courbe de calibration** (`calibration_curve`) et le **score de Brier** (erreur quadratique moyenne des probabilités). Les forêts et le boosting avec pondération sont souvent mal calibrés ; `CalibratedClassifierCV` les corrige.

## 7. La validation croisée adaptée aux données

| Situation | Découpage | Outil |
|---|---|---|
| Observations indépendantes | K plis | `KFold` |
| Classification, surtout déséquilibrée | K plis en gardant la proportion de chaque classe | `StratifiedKFold` |
| Plusieurs lignes par client, patient ou magasin | Un groupe entier dans le même pli | `GroupKFold` |
| Données temporelles | Entraîner sur le passé, valider sur le futur | `TimeSeriesSplit` |

Un mauvais découpage crée une **fuite** : si les lignes d'un même client sont à la fois en entraînement et en validation, le modèle reconnaît le client au lieu de généraliser.

Un score de validation croisée se donne avec sa **dispersion** (écart-type entre plis) : une différence de 0,003 d'AUC entre deux modèles dont l'écart-type est de 0,02 ne prouve rien.

## À retenir

- La métrique traduit le coût des erreurs ; toujours comparer à une référence.
- Régression : MAE (robuste), RMSE (grosses erreurs), R² (variance expliquée).
- Classification : matrice de confusion, précision, rappel, F1, AUC ROC et AUC-PR pour les classes rares.
- Seuil choisi selon les coûts, sur la validation ; vérifier la calibration.
- Validation croisée stratifiée, par groupes ou temporelle selon les données, avec sa dispersion.
