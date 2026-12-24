---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. La logique d'un test statistique

La nouvelle version d'une page a un taux de conversion de 4,3 % contre 4,0 % pour l'ancienne. Est-ce une vraie amélioration, ou le simple fruit du hasard ? Un **test statistique** répond à cette question en quatre étapes :

1. **Formuler les hypothèses.**
   - $H_0$, l'hypothèse **nulle** : il n'y a pas d'effet (les deux pages convertissent autant).
   - $H_1$, l'hypothèse **alternative** : il y a un effet (elles convertissent différemment).
2. **Choisir une statistique de test** qui mesure l'écart aux données attendues sous $H_0$.
3. **Calculer la p-valeur** : la probabilité, **si $H_0$ était vraie**, d'observer un écart au moins aussi grand que celui observé.
4. **Décider** : si la p-valeur est inférieure au seuil $\alpha$ fixé **à l'avance** (souvent 5 %), on rejette $H_0$ ; l'effet est dit **statistiquement significatif**.

> [!WARNING]
> La p-valeur n'est **pas** la probabilité que $H_0$ soit vraie. Une p-valeur de 0,03 signifie : « si les deux pages étaient équivalentes, on observerait un écart aussi grand dans seulement 3 % des cas ».

## 2. Les deux types d'erreur

| | $H_0$ vraie (pas d'effet) | $H_0$ fausse (effet réel) |
|---|---|---|
| On rejette $H_0$ | **erreur de type I** (faux positif), probabilité $\alpha$ | bonne décision : probabilité = **puissance** $1 - \beta$ |
| On ne rejette pas $H_0$ | bonne décision | **erreur de type II** (faux négatif), probabilité $\beta$ |

La **puissance** est la capacité du test à détecter un effet qui existe. Elle augmente avec la taille de l'effet et la taille de l'échantillon. Un test peu puissant « ne trouve rien » même quand l'effet est réel : **ne pas rejeter $H_0$ ne prouve pas qu'il n'y a pas d'effet**.

## 3. Le test de Student

Le test $t$ compare des **moyennes**. Il suppose des observations indépendantes et des moyennes approximativement normales (vrai pour des échantillons assez grands grâce au théorème central limite).

| Situation | Exemple | Fonction SciPy |
|---|---|---|
| Une moyenne contre une valeur de référence | le temps moyen de livraison dépasse-t-il 30 min ? | `stats.ttest_1samp` |
| Deux groupes indépendants | panier moyen du groupe A contre le groupe B | `stats.ttest_ind(..., equal_var=False)` (Welch) |
| Mesures **appariées** sur les mêmes individus | score avant et après une formation | `stats.ttest_rel` |

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(1)
livraisons = rng.normal(32, 6, 40)                            # temps de livraison en minutes
t, p = stats.ttest_1samp(livraisons, popmean=30)
print(f"Moyenne {livraisons.mean():.1f} min | t = {t:.2f}, p = {p:.4f}")
t, p = stats.ttest_1samp(livraisons, popmean=30, alternative="greater")   # test unilatéral
print(f"H1 : moyenne > 30 | p = {p:.4f}")
```

La statistique $t = \frac{\bar{x} - \mu_0}{s / \sqrt{n}}$ mesure l'écart en nombre d'**erreurs standard**. Le test de **Welch** (`equal_var=False`) ne suppose pas des variances égales dans les deux groupes : c'est le choix par défaut recommandé.

## 4. Le test du khi-deux

Il compare des **effectifs observés** à des **effectifs attendus** :

$$\chi^2 = \sum \frac{(O - A)^2}{A}$$

- **Test d'indépendance** : deux variables qualitatives sont-elles liées ? (type d'abonnement et résiliation) ;
- **Test d'ajustement** : des données suivent-elles une loi donnée ? (un dé est-il équilibré ?).

```python-run
import numpy as np
from scipy import stats

table = np.array([[30, 270],      # premium : résiliés, restés
                  [140, 560]])    # standard
chi2, p, ddl, attendus = stats.chi2_contingency(table)
print(f"χ² = {chi2:.2f}, ddl = {ddl}, p = {p:.4f}")
print("Effectifs attendus sous H0 :\n", attendus.round(1))
```

Le test suppose des effectifs attendus suffisants (au moins 5 par case, en pratique).

## 5. L'ANOVA

L'**analyse de la variance** compare les moyennes de **plus de deux groupes** en une seule fois. Elle compare la variabilité **entre** les groupes à la variabilité **à l'intérieur** des groupes (statistique $F$). Si elle est significative, au moins un groupe diffère ; des comparaisons deux à deux disent lesquels.

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(2)
casa, rabat, fes = rng.normal(250, 40, 60), rng.normal(240, 40, 60), rng.normal(215, 40, 60)
f, p = stats.f_oneway(casa, rabat, fes)
print(f"F = {f:.2f}, p = {p:.5f}")
```

## 6. Les tests non paramétriques

Quand les données sont très asymétriques, ordinales ou avec des valeurs extrêmes, on utilise des tests sur les **rangs**, qui ne supposent pas de loi normale :

| Test paramétrique | Équivalent non paramétrique |
|---|---|
| Student deux échantillons | **Mann-Whitney** (`stats.mannwhitneyu`) |
| Student apparié | **Wilcoxon** (`stats.wilcoxon`) |
| ANOVA | **Kruskal-Wallis** (`stats.kruskal`) |

## 7. Significatif ne veut pas dire important

Avec un très grand échantillon, un effet minuscule devient significatif. Il faut toujours rapporter la **taille de l'effet** (l'écart observé, avec son intervalle de confiance) en plus de la p-valeur, et se demander s'il a une **importance pratique**.

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(0)
a = rng.normal(100.0, 15, 500_000)
b = rng.normal(100.2, 15, 500_000)                       # différence de 0,2 point
t, p = stats.ttest_ind(a, b, equal_var=False)
print(f"Différence {b.mean() - a.mean():.2f} | p = {p:.2e}")
```

Une différence de 0,2 point sur une échelle de 100 est hautement significative ici… et probablement sans intérêt.

## À retenir

- $H_0$ : pas d'effet ; la p-valeur est la probabilité d'un écart au moins aussi grand **si $H_0$ est vraie**.
- On fixe $\alpha$ avant de regarder les données ; p < α : on rejette $H_0$.
- Type I : faux positif ($\alpha$) ; type II : faux négatif ($\beta$) ; puissance = $1 - \beta$.
- Student pour des moyennes (Welch par défaut), khi-deux pour des effectifs, ANOVA pour plusieurs groupes, tests de rangs sans hypothèse de normalité.
- Toujours accompagner la p-valeur de la taille de l'effet.
