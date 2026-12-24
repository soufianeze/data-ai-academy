---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Qu'est-ce que le feature engineering ?

Un modèle ne voit que les colonnes qu'on lui donne. Le **feature engineering** consiste à transformer les données brutes en **variables** (*features*) qui rendent le problème plus facile à apprendre : encoder du texte en nombres, mettre des variables à la même échelle, extraire le jour de la semaine d'une date, calculer un ratio qui a un sens métier.

> Une date d'achat brute n'apprend presque rien à un modèle. « Nombre de jours depuis le dernier achat » ou « achat pendant le week-end » apprennent beaucoup.

Sur des données tabulaires, de bonnes variables améliorent souvent davantage les performances qu'un algorithme plus sophistiqué.

## 2. Encoder les variables catégorielles

| Encodage | Principe | Quand l'utiliser |
|---|---|---|
| **One-hot** | une colonne 0/1 par modalité | modalités sans ordre, peu nombreuses |
| **Ordinal** | un entier par modalité, dans l'ordre | modalités ordonnées (petit < moyen < grand) |
| **Fréquence** | la part de la modalité dans les données | beaucoup de modalités |
| **Par la cible** (*target encoding*) | la moyenne de la cible pour la modalité | beaucoup de modalités ; **risque de fuite** à maîtriser |

```python-run
import pandas as pd

clients = pd.DataFrame({
    "ville": ["Rabat", "Fès", "Rabat", "Tanger", "Fès", "Rabat"],
    "taille_entreprise": ["petite", "grande", "moyenne", "petite", "grande", "moyenne"],
})
print(pd.get_dummies(clients["ville"], prefix="ville", dtype=int))
ordre = {"petite": 0, "moyenne": 1, "grande": 2}
print(clients["taille_entreprise"].map(ordre).tolist())
print(clients["ville"].map(clients["ville"].value_counts(normalize=True)).round(2).tolist())
```

> [!WARNING]
> Coder des villes par 0, 1, 2 introduit un **ordre artificiel** (Tanger « plus grand » que Rabat) que les modèles linéaires prendront au sérieux. L'encodage ordinal est réservé aux modalités réellement ordonnées.

L'**encodage par la cible** est puissant mais dangereux : si l'on calcule la moyenne de la cible sur les mêmes lignes que celles qu'on prédit, la ligne « voit » sa propre réponse. On le calcule sur les données d'entraînement uniquement, idéalement **hors échantillon** (validation croisée) et avec un **lissage** vers la moyenne globale pour les modalités rares.

## 3. Transformer les variables numériques

- **Standardisation** : $z = \frac{x - \bar{x}}{s}$, moyenne 0 et écart-type 1. Indispensable pour les méthodes fondées sur des distances ou des gradients (k plus proches voisins, régression régularisée, réseaux de neurones).
- **Normalisation min-max** : $\frac{x - \min}{\max - \min}$, valeurs entre 0 et 1.
- **Logarithme** : réduit l'asymétrie des montants, durées et comptages (`np.log1p` gère les zéros).
- **Discrétisation** : découper en tranches (âge en classes) pour capter une relation non linéaire ou rendre un résultat lisible.

Les arbres de décision et leurs dérivés (forêts aléatoires, boosting) sont insensibles aux transformations monotones : la standardisation ne leur sert à rien, mais elle ne leur nuit pas.

## 4. Les variables temporelles

À partir d'une date, on extrait :

- des **composantes** : année, mois, jour de la semaine, heure, jour férié, week-end ;
- des **durées** : ancienneté du client, jours depuis le dernier achat, délai entre commande et livraison ;
- des variables **cycliques** : l'heure 23 est proche de l'heure 0, ce qu'un entier ne traduit pas. On les encode par $\sin(2\pi h/24)$ et $\cos(2\pi h/24)$ ;
- pour les séries temporelles, des **décalages** (*lags* : la valeur d'hier, de la semaine dernière) et des **moyennes glissantes**, en veillant à n'utiliser que le **passé**.

```python-run
import numpy as np
import pandas as pd

commandes = pd.DataFrame({"date": pd.to_datetime(["2025-03-07 23:40", "2025-03-08 00:15", "2025-03-10 12:05"])})
commandes["jour_semaine"] = commandes["date"].dt.day_of_week
commandes["week_end"] = commandes["jour_semaine"] >= 5
commandes["heure"] = commandes["date"].dt.hour
commandes["heure_sin"] = np.sin(2 * np.pi * commandes["heure"] / 24).round(3)
commandes["heure_cos"] = np.cos(2 * np.pi * commandes["heure"] / 24).round(3)
print(commandes)
```

## 5. Les variables métier et les agrégations

Les variables les plus utiles viennent souvent de la **connaissance du métier** :

- **ratios** : taux d'endettement (dette / revenu), prix au m², panier moyen (montant / nombre de commandes) ;
- **interactions** : surface × quartier, âge × type de contrat ;
- **agrégations** par entité : à partir de transactions, on construit une ligne par client avec le nombre d'achats, le montant total, la récence. Le modèle **RFM** (Récence, Fréquence, Montant) en est l'exemple classique.

## 6. Éviter les fuites de données

Toute transformation qui **apprend** quelque chose des données (moyenne, écart-type, modalités, encodage par la cible) doit être apprise sur les **données d'entraînement uniquement**, puis appliquée telle quelle aux données de test. scikit-learn le garantit avec `ColumnTransformer` (une transformation par groupe de colonnes) et `Pipeline` (enchaînement préparation → modèle).

## À retenir

- De bonnes variables comptent souvent plus que l'algorithme.
- One-hot pour les catégories sans ordre, ordinal pour les catégories ordonnées, encodage par la cible avec précautions.
- Standardiser pour les modèles fondés sur des distances ou des gradients ; logarithme pour les variables asymétriques.
- Dates : composantes, durées, encodage cyclique, décalages issus du seul passé.
- Ratios, interactions et agrégations traduisent la connaissance métier.
- Apprendre les transformations sur l'entraînement seulement, avec des pipelines.
