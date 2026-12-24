---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi explorer avant de modéliser ?

L'**analyse exploratoire des données** (EDA, *Exploratory Data Analysis*) consiste à examiner un jeu de données sous tous ses angles **avant** de construire un tableau de bord ou un modèle. Elle répond à trois besoins :

1. **Comprendre** ce que contiennent réellement les données : que représente une ligne, sur quelle période, avec quelles unités ?
2. **Détecter les problèmes** : valeurs manquantes, doublons, erreurs de saisie, changements de définition en cours de route.
3. **Faire émerger des hypothèses** : quelles variables semblent liées à ce qui nous intéresse, quels segments se comportent différemment ?

Un modèle entraîné sans exploration apprend aussi les erreurs : des ventes négatives, une date par défaut en 1900, un identifiant qui « prédit » parfaitement la cible. L'exploration prend du temps, mais elle en fait gagner beaucoup.

## 2. Une démarche en six étapes

| Étape | Question | Outils pandas |
|---|---|---|
| 1. Prise en main | Que représente une ligne ? Combien de lignes, de colonnes ? | `shape`, `head`, `sample`, `dtypes` |
| 2. Qualité | Valeurs manquantes, doublons, valeurs impossibles ? | `isna().mean()`, `duplicated()`, `describe()` |
| 3. Univariée | Comment se distribue chaque variable ? | `describe`, `value_counts`, histogrammes |
| 4. Bivariée | Quelles variables sont liées à la cible ? | `groupby`, `crosstab`, `corr`, nuages de points |
| 5. Temps et segments | Évolution, saisonnalité, comportements par groupe ? | `resample`, `groupby`, petits multiples |
| 6. Synthèse | Quelles hypothèses, quelles actions de nettoyage ? | un rapport écrit |

On revient souvent en arrière : une anomalie découverte à l'étape 4 renvoie à l'étape 2.

## 3. Prise en main et qualité

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(0)
commandes = pd.DataFrame({
    "id_commande": np.arange(1000, 1010),
    "date": pd.to_datetime(["2025-03-01", "2025-03-01", "2025-03-02", "1900-01-01", "2025-03-03",
                            "2025-03-03", "2025-03-04", "2025-03-04", "2025-03-05", "2025-03-05"]),
    "montant": [250.0, 89.9, np.nan, 120.0, -45.0, 310.5, 99.0, 99.0, 1_250_000.0, 75.0],
    "ville": ["Casa", "Casablanca", "Rabat", "Fès", "rabat", "Tanger", "Agadir", "Agadir", None, "Fès"],
})
print(commandes.dtypes, "\n")
print("Valeurs manquantes :\n", commandes.isna().sum(), "\n")
print(commandes["montant"].describe())
print("\nVilles :", commandes["ville"].value_counts(dropna=False).to_dict())
```

En dix lignes, on repère déjà une date par défaut (1900), un montant négatif, un montant aberrant, une valeur manquante et des libellés incohérents (« Casa », « Casablanca », « rabat »). Aucune de ces erreurs n'empêche pandas de calculer une moyenne… fausse.

## 4. L'analyse univariée

Pour chaque variable :

- **numérique** : centre (moyenne, médiane), dispersion (écart-type, IQR), forme (asymétrie, plusieurs pics), valeurs extrêmes. Un écart important entre moyenne et médiane signale une distribution asymétrique ;
- **catégorielle** : nombre de modalités, fréquences, modalités rares, libellés à harmoniser ;
- **date** : période couverte, trous, pics suspects.

## 5. L'analyse bivariée

On croise les variables, en priorité avec la **variable d'intérêt** (la cible) :

| Types croisés | Résumé chiffré | Graphique |
|---|---|---|
| numérique / numérique | corrélation (Pearson, Spearman) | nuage de points |
| numérique / catégorielle | `groupby` : moyenne, médiane par groupe | boîtes à moustaches |
| catégorielle / catégorielle | tableau croisé, proportions par ligne | barres empilées à 100 % |

> [!WARNING]
> Un lien observé en exploration est une **hypothèse**, pas une conclusion : il peut venir d'une variable de confusion (chapitre 4 du module 3) ou du hasard, surtout quand on multiplie les croisements.

## 6. Le temps et les segments

Les moyennes globales cachent souvent l'essentiel. Deux réflexes :

- **découper dans le temps** : évolution, saisonnalité, rupture (changement de tarif, de logiciel, de définition) ;
- **découper par segment** : un indicateur peut monter dans chaque segment et baisser au total si la composition change (**paradoxe de Simpson**).

## 7. De l'exploration aux hypothèses

L'exploration se termine par un **rapport** court : ce que contient le jeu de données, les problèmes de qualité et leur traitement, les constats principaux (chiffrés), les **hypothèses** à tester et les questions à poser aux métiers. Une bonne hypothèse est **précise et vérifiable** : « Les commandes livrées en plus de 3 jours ont un taux de retour deux fois plus élevé » plutôt que « la livraison joue sur les retours ».

## À retenir

- Explorer avant de modéliser : comprendre, détecter les problèmes, formuler des hypothèses.
- Six étapes : prise en main, qualité, univariée, bivariée, temps et segments, synthèse.
- Moyenne ≠ médiane : asymétrie ; libellés multiples : harmonisation ; dates par défaut et valeurs impossibles : erreurs.
- Chaque croisement a son résumé et son graphique ; un lien observé reste une hypothèse.
- Toujours découper par période et par segment.
