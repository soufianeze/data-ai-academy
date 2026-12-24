---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Mesurer une liaison

Le chiffre d'affaires augmente-t-il avec le budget publicitaire ? Le prix d'un logement avec sa surface ? Avant de construire un modèle, on mesure la **force** et le **sens** de la liaison entre deux variables quantitatives.

La **covariance** mesure si deux variables varient ensemble :

$$\text{cov}(x, y) = \frac{1}{n-1} \sum_{i=1}^{n} (x_i - \bar{x})(y_i - \bar{y})$$

Positive : quand $x$ est au-dessus de sa moyenne, $y$ l'est aussi le plus souvent. Mais sa valeur dépend des unités (MAD, m², kg) : elle est difficile à interpréter.

## 2. Le coefficient de corrélation de Pearson

Il normalise la covariance par les écarts-types :

$$r = \frac{\text{cov}(x, y)}{s_x \, s_y} \qquad -1 \le r \le 1$$

| Valeur de $r$ | Interprétation |
|---|---|
| proche de 1 | liaison linéaire croissante forte |
| proche de -1 | liaison linéaire décroissante forte |
| proche de 0 | pas de liaison **linéaire** (il peut exister une autre relation) |

```python-run
import numpy as np

rng = np.random.default_rng(0)
budget_pub = rng.uniform(10, 100, 50)                          # milliers de MAD
ventes = 200 + 3.2 * budget_pub + rng.normal(0, 40, 50)        # milliers de MAD
print(f"Covariance : {np.cov(budget_pub, ventes)[0, 1]:.1f}")
print(f"Pearson r : {np.corrcoef(budget_pub, ventes)[0, 1]:.3f}")
```

## 3. Le coefficient de Spearman

Le coefficient de **Spearman** est le coefficient de Pearson calculé sur les **rangs** des valeurs. Il mesure une liaison **monotone** (toujours croissante ou toujours décroissante), même non linéaire, et il est robuste aux valeurs extrêmes.

```python-run
import numpy as np
from scipy import stats

x = np.arange(1, 21)
y = np.exp(x / 3)                                   # croissance exponentielle : monotone mais pas linéaire
print(f"Pearson : {stats.pearsonr(x, y)[0]:.3f} | Spearman : {stats.spearmanr(x, y)[0]:.3f}")
```

## 4. Corrélation n'est pas causalité

Une corrélation forte peut venir :

- d'un lien de cause à effet ($x$ cause $y$, ou $y$ cause $x$) ;
- d'une **variable de confusion** qui agit sur les deux : les ventes de glaces et les noyades sont corrélées parce que toutes deux augmentent en été ;
- du **hasard**, surtout quand on teste beaucoup de paires de variables ;
- d'une **tendance temporelle commune** : deux séries qui croissent avec le temps sont corrélées même sans aucun lien.

Seule une expérience contrôlée (un test A/B, par exemple) ou un raisonnement causal solide permet de conclure à une causalité.

## 5. La régression linéaire simple

On cherche la droite $\hat{y} = a x + b$ qui résume au mieux la relation. La méthode des **moindres carrés** choisit $a$ et $b$ qui minimisent la somme des carrés des **résidus** $e_i = y_i - \hat{y}_i$ :

$$a = \frac{\text{cov}(x, y)}{s_x^2} = r \frac{s_y}{s_x} \qquad b = \bar{y} - a \bar{x}$$

- La **pente** $a$ : de combien $y$ varie en moyenne quand $x$ augmente d'une unité.
- L'**ordonnée à l'origine** $b$ : la valeur prédite pour $x = 0$ (souvent sans signification concrète si $x = 0$ est hors des données).

```python-run
import numpy as np

rng = np.random.default_rng(0)
budget_pub = rng.uniform(10, 100, 50)
ventes = 200 + 3.2 * budget_pub + rng.normal(0, 40, 50)

a = np.cov(budget_pub, ventes)[0, 1] / np.var(budget_pub, ddof=1)
b = ventes.mean() - a * budget_pub.mean()
print(f"ventes ≈ {a:.2f} × budget + {b:.1f}")
print(f"np.polyfit : {np.polyfit(budget_pub, ventes, 1).round(2)}")
print(f"Prévision pour un budget de 60 : {a * 60 + b:.0f}")
```

## 6. Le coefficient de détermination R²

$$R^2 = 1 - \frac{\sum (y_i - \hat{y}_i)^2}{\sum (y_i - \bar{y})^2}$$

C'est la **part de la variance de $y$ expliquée** par le modèle : 0 pour un modèle qui ne fait pas mieux que la moyenne, 1 pour un modèle parfait. En régression linéaire simple, $R^2 = r^2$.

Un R² élevé ne garantit pas que le modèle soit bon : il faut aussi examiner les **résidus**. Ils doivent être centrés sur 0, sans structure visible (courbe, entonnoir), sans valeur aberrante qui tirerait la droite.

## 7. La régression multiple

Avec plusieurs variables explicatives :

$$\hat{y} = b + a_1 x_1 + a_2 x_2 + \dots + a_p x_p$$

Chaque coefficient $a_j$ s'interprète **toutes choses égales par ailleurs** : c'est l'effet moyen d'une augmentation d'une unité de $x_j$ quand les autres variables restent fixes.

- Une variable **catégorielle** (quartier, type de bien) est transformée en variables indicatrices 0/1 (*one-hot encoding*), en omettant une modalité de référence.
- Deux variables explicatives très corrélées entre elles (**multicolinéarité**) rendent leurs coefficients instables et difficiles à interpréter.
- La prédiction n'est fiable que dans le domaine des données d'apprentissage : **extrapoler** loin de ce domaine est risqué.

```python-run
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(1)
n = 200
logements = pd.DataFrame({"surface": rng.uniform(40, 160, n), "etage": rng.integers(0, 8, n),
                          "quartier": rng.choice(["centre", "périphérie", "front de mer"], n)})
bonus = logements["quartier"].map({"centre": 2000, "périphérie": 0, "front de mer": 3500})
logements["prix_m2"] = 9000 + bonus + 150 * logements["etage"] - 8 * logements["surface"] + rng.normal(0, 600, n)

X = pd.get_dummies(logements[["surface", "etage", "quartier"]], drop_first=True, dtype=float)
modele = LinearRegression().fit(X, logements["prix_m2"])
print(pd.Series(modele.coef_, index=X.columns).round(1))
print(f"Constante : {modele.intercept_:.0f} | R² : {modele.score(X, logements['prix_m2']):.3f}")
```

La modalité de référence est ici « centre » (la première par ordre alphabétique, supprimée par `drop_first`) : le coefficient de « périphérie » (environ -2 000) est l'écart de prix au m² par rapport au centre, à surface et étage égaux.

## À retenir

- Pearson mesure une liaison **linéaire**, Spearman une liaison **monotone** ; les deux vont de -1 à 1.
- Corrélation n'est pas causalité : pensez aux variables de confusion et aux tendances communes.
- Moindres carrés : pente $a = \text{cov}(x, y) / s_x^2$, constante $b = \bar{y} - a\bar{x}$.
- R² : part de variance expliquée ; examinez toujours les résidus.
- En régression multiple, chaque coefficient s'interprète toutes choses égales par ailleurs.
