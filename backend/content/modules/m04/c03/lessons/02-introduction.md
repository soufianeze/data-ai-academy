---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Qu'est-ce qu'une anomalie ?

Une **anomalie** (ou valeur atypique, *outlier*) est une observation qui s'écarte nettement du comportement des autres. Derrière ce mot se cachent trois réalités très différentes :

| Type | Exemple | Que faire ? |
|---|---|---|
| **Erreur** de saisie ou de mesure | un âge de 230 ans, une température de -999 | corriger si possible, sinon passer en valeur manquante |
| **Valeur extrême légitime** | un client qui achète pour 80 000 MAD | **conserver** : c'est un vrai client, souvent important |
| **Anomalie informative** | une fraude, une fuite d'eau, une panne | **signaler** : c'est souvent ce que l'on cherche |

Supprimer automatiquement toutes les valeurs atypiques est une erreur fréquente : on efface les meilleurs clients, les fraudes et les incidents.

## 2. Les méthodes univariées

### Le z-score

$$z = \frac{x - \bar{x}}{s}$$

Une valeur est jugée atypique si $|z| > 3$ (pour une loi normale, cela concerne 0,3 % des valeurs). Problème : la moyenne et l'écart-type sont eux-mêmes **déformés** par les valeurs extrêmes, qui peuvent ainsi se « masquer ».

### Le z-score robuste

On remplace la moyenne par la **médiane** et l'écart-type par la **MAD** (*median absolute deviation*, médiane des écarts absolus à la médiane) :

$$z_{robuste} = \frac{x - \text{médiane}}{1{,}4826 \times \text{MAD}}$$

Le facteur 1,4826 rend la MAD comparable à un écart-type pour une loi normale. Seuil usuel : 3 ou 3,5.

### La règle de l'IQR

Est atypique toute valeur hors de $[Q_1 - 1{,}5 \times IQR \, ; \, Q_3 + 1{,}5 \times IQR]$, avec $IQR = Q_3 - Q_1$. C'est la règle des moustaches des boîtes à moustaches. Elle ne suppose aucune loi, mais sur des données très asymétriques (montants, durées) elle signale beaucoup de valeurs légitimes : on l'applique alors souvent au **logarithme**.

```python-run
import numpy as np

rng = np.random.default_rng(0)
x = np.append(rng.normal(50, 5, 200), [95, 110, 130])
z = (x - x.mean()) / x.std(ddof=1)
mad = np.median(np.abs(x - np.median(x)))
z_rob = (x - np.median(x)) / (1.4826 * mad)
q1, q3 = np.percentile(x, [25, 75])
iqr = q3 - q1
print("z-score > 3       :", np.sort(x[np.abs(z) > 3]))
print("z robuste > 3,5   :", np.sort(x[np.abs(z_rob) > 3.5]))
print("règle de l'IQR    :", np.sort(x[(x < q1 - 1.5 * iqr) | (x > q3 + 1.5 * iqr)]).round(1))
```

## 3. Les anomalies multivariées

Une observation peut être normale sur chaque variable prise séparément, mais anormale **en combinaison** : 1,90 m et 45 kg, un enfant de 8 ans titulaire d'un permis, un montant habituel envoyé vers un pays jamais utilisé.

La **distance de Mahalanobis** mesure l'éloignement d'un point au centre du nuage en tenant compte des **corrélations** :

$$d_M(x) = \sqrt{(x - \mu)^T \Sigma^{-1} (x - \mu)}$$

où $\Sigma$ est la matrice de covariance. Pour des données gaussiennes à $p$ variables, $d_M^2$ suit une loi du khi-deux à $p$ degrés de liberté, ce qui fournit un seuil.

## 4. Les méthodes algorithmiques

- **Isolation Forest** : construit des arbres qui découpent l'espace au hasard. Un point isolé se retrouve seul après **peu de découpes** ; sa profondeur moyenne donne un score d'anomalie. Rapide, efficace en grande dimension, sans hypothèse de loi.
- **LOF** (*Local Outlier Factor*) : compare la densité autour d'un point à celle de ses voisins. Il détecte les points isolés **localement**, même au voisinage d'un groupe dense.

Ces méthodes demandent un paramètre de **contamination** (la part attendue d'anomalies) ou un seuil sur le score.

## 5. Les séries temporelles

Dans une série, une valeur n'est anormale que par rapport à son **contexte** : 30 °C est normal en juillet, pas en janvier ; 5 000 connexions sont normales à 10 h, pas à 3 h du matin. On compare donc chaque point à une **référence locale** : moyenne mobile, même heure des semaines précédentes, ou prévision d'un modèle.

## 6. Évaluer et décider

Quand on dispose d'anomalies **connues** (fraudes confirmées), on évalue un détecteur comme un classifieur : **précision** (parmi les alertes, combien sont de vraies anomalies ?) et **rappel** (parmi les vraies anomalies, combien sont détectées ?). Le seuil se choisit selon le coût d'une fausse alerte et celui d'une anomalie manquée.

## À retenir

- Erreur, valeur extrême légitime et anomalie informative appellent des traitements différents.
- z-score sensible aux extrêmes ; z-score robuste (médiane, MAD) et IQR plus fiables.
- Mahalanobis repère les combinaisons anormales en tenant compte des corrélations.
- Isolation Forest isole les points en peu de découpes ; LOF compare les densités locales.
- Dans une série, une anomalie se juge par rapport à son contexte.
- Évaluer par précision et rappel ; ne jamais supprimer sans comprendre.
