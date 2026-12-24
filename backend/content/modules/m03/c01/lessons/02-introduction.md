---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi les statistiques descriptives ?

Avant tout modèle de Machine Learning, un data scientist **résume** ses données : quelles valeurs typiques, quelle variabilité, quelles anomalies ? Les statistiques descriptives répondent à ces questions avec quelques nombres et quelques graphiques. Elles servent aussi à **communiquer** : « le panier médian est de 240 MAD » parle à tout le monde.

## 2. Les types de variables

| Type | Exemples | Indicateurs adaptés |
|---|---|---|
| Quantitative **continue** | salaire, température, durée | moyenne, médiane, écart-type, quantiles |
| Quantitative **discrète** | nombre d'enfants, d'articles | idem, plus le mode |
| Qualitative **nominale** | ville, couleur, catégorie | effectifs, fréquences, mode |
| Qualitative **ordinale** | niveau de satisfaction, diplôme | médiane, quantiles, mode |

Calculer la moyenne d'un code postal n'a aucun sens : le type de la variable dicte les calculs possibles.

## 3. La tendance centrale

Pour des valeurs $x_1, \dots, x_n$ :

- la **moyenne** $\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i$ ;
- la **médiane** : la valeur du milieu une fois les données triées (moyenne des deux valeurs centrales si $n$ est pair) ;
- le **mode** : la valeur la plus fréquente.

```python-run
import numpy as np

salaires = np.array([6500, 7200, 7800, 8100, 8400, 9000, 9500, 10200, 11000, 85000])   # un dirigeant
print(f"Moyenne : {salaires.mean():,.0f} MAD")
print(f"Médiane : {np.median(salaires):,.0f} MAD")
print(f"Moyenne sans le dirigeant : {salaires[:-1].mean():,.0f} MAD")
```

La moyenne est **sensible aux valeurs extrêmes** : un seul salaire élevé la fait passer de 8 600 à plus de 16 000 MAD, alors que la médiane ne bouge presque pas. On dit que la médiane est **robuste**. Pour des revenus, des prix immobiliers ou des durées, la médiane décrit mieux la « valeur typique ».

La **moyenne pondérée** donne à chaque valeur un poids $w_i$ : $\bar{x}_w = \frac{\sum w_i x_i}{\sum w_i}$. Exemple : la note finale d'un module avec des coefficients, ou le prix moyen payé quand les quantités diffèrent.

## 4. La dispersion

Deux classes peuvent avoir la même moyenne et des profils très différents. La dispersion mesure l'**étalement** des valeurs.

- **Étendue** : $\max - \min$, très sensible aux extrêmes.
- **Variance** : la moyenne des carrés des écarts à la moyenne. Sur un échantillon, on divise par $n - 1$ (correction de Bessel) :
  $s^2 = \frac{1}{n-1} \sum_{i=1}^{n} (x_i - \bar{x})^2$
- **Écart-type** : $s = \sqrt{s^2}$, dans la même unité que les données.
- **Écart interquartile** (IQR) : $Q_3 - Q_1$, l'étendue de la moitié centrale des données, robuste.
- **Coefficient de variation** : $CV = s / \bar{x}$, sans unité ; il compare la dispersion de grandeurs d'échelles différentes.

```python-run
import numpy as np

classe_a = np.array([10, 11, 12, 12, 13, 14])
classe_b = np.array([4, 8, 12, 12, 16, 20])
for nom, notes in [("A", classe_a), ("B", classe_b)]:
    print(f"Classe {nom} : moyenne {notes.mean():.1f}, écart-type {notes.std(ddof=1):.2f}, "
          f"étendue {np.ptp(notes)}")
```

> [!WARNING]
> NumPy calcule par défaut la variance **de population** (`ddof=0`, division par $n$), pandas la variance **d'échantillon** (`ddof=1`). Sur de petits jeux de données, la différence est visible : précisez toujours `ddof`.

## 5. Les quantiles

Le quantile d'ordre $p$ est la valeur sous laquelle se trouve une proportion $p$ des données :

- $Q_1$ (25 %), la **médiane** $Q_2$ (50 %), $Q_3$ (75 %) : les **quartiles** ;
- les **déciles** (10 %, 20 %…) et les **centiles** (1 %, 99 %…).

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(1)
paniers = pd.Series(rng.lognormal(mean=5.4, sigma=0.6, size=2000).round(2), name="panier")
print(paniers.describe().round(1))
print(paniers.quantile([0.1, 0.9, 0.99]).round(1))
```

`describe()` donne en une ligne l'effectif, la moyenne, l'écart-type, le minimum, les quartiles et le maximum. Ici, la moyenne est supérieure à la médiane : la distribution est **étirée vers la droite**.

## 6. La forme d'une distribution

- **Asymétrie** (*skewness*) : positive si la queue est à droite (revenus, prix, durées), négative si elle est à gauche (âge au décès, notes d'un examen facile), nulle pour une distribution symétrique.
- **Aplatissement** (*kurtosis*) : mesure le poids des queues ; un excès de kurtosis positif signale des valeurs extrêmes plus fréquentes que pour une loi normale.

| Situation | Position des indicateurs |
|---|---|
| Distribution symétrique | moyenne ≈ médiane |
| Asymétrie positive (queue à droite) | moyenne > médiane |
| Asymétrie négative (queue à gauche) | moyenne < médiane |

## 7. Les valeurs extrêmes

Deux règles courantes :

- **Règle de Tukey** (celle des boîtes à moustaches) : une valeur est atypique si elle est en dehors de $[Q_1 - 1{,}5 \times IQR \,;\, Q_3 + 1{,}5 \times IQR]$.
- **Score z** : $z = (x - \bar{x}) / s$ ; on signale souvent $|z| > 3$. Cette règle suppose une distribution proche de la normale, et la moyenne et l'écart-type sont eux-mêmes influencés par les extrêmes.

Une valeur atypique n'est pas forcément une erreur : c'est parfois l'information la plus intéressante (une fraude, une panne, un client très important). On l'**examine** avant de décider de la garder, la corriger ou l'exclure.

## À retenir

- Le type de variable détermine les indicateurs possibles.
- La médiane et l'IQR sont robustes ; la moyenne et l'écart-type sont sensibles aux extrêmes.
- Sur un échantillon, la variance se divise par $n - 1$ (`ddof=1`).
- Moyenne > médiane signale une asymétrie positive.
- Règle de Tukey et score z repèrent les valeurs extrêmes, qu'il faut ensuite examiner.
