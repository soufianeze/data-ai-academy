---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Qu'est-ce que le Machine Learning ?

En programmation classique, on écrit des **règles** : « si le montant dépasse 10 000 MAD et que le pays est inhabituel, alors signaler la transaction ». En Machine Learning (apprentissage automatique), on fournit des **exemples** (des transactions passées, frauduleuses ou non) et un algorithme **apprend** les règles.

```
Programmation classique :  données + règles      →  réponses
Machine Learning        :  données + réponses    →  règles (le modèle)
```

Le Machine Learning est utile quand les règles sont trop nombreuses, trop subtiles ou changeantes pour être écrites à la main : reconnaître une image, estimer un prix, détecter une fraude, recommander un produit.

## 2. Les familles d'apprentissage

| Famille | Données | Objectif | Exemples |
|---|---|---|---|
| **Supervisé – régression** | X et une cible numérique | Prédire un nombre | Prix d'un logement, durée d'une livraison |
| **Supervisé – classification** | X et une cible catégorielle | Prédire une classe | Fraude ou non, client qui part ou non |
| **Non supervisé** | X seulement | Découvrir une structure | Segmentation de clients, détection d'anomalies |
| **Par renforcement** | Un environnement et des récompenses | Apprendre une stratégie | Robotique, jeux, gestion d'enchères |

Ce module couvre surtout l'apprentissage supervisé (chapitres 2 à 4) et le partitionnement (chapitre 5).

## 3. Le vocabulaire

- **Observation** (ligne, exemple) : un client, une transaction.
- **Variables explicatives** (*features*, X) : ce que l'on connaît au moment de prédire.
- **Cible** (*target*, y) : ce que l'on veut prédire.
- **Modèle** : une fonction $\hat{y} = f(X)$ dont les **paramètres** sont appris sur les données.
- **Hyperparamètres** : les réglages choisis avant l'apprentissage (profondeur d'un arbre, force de régularisation).
- **Fonction de perte** : la mesure de l'erreur que l'apprentissage minimise (erreur quadratique, log-loss).

## 4. Pourquoi séparer entraînement et test ?

Un modèle peut **mémoriser** ses exemples sans rien comprendre. Pour savoir s'il **généralise**, on l'évalue sur des données qu'il n'a **jamais vues** :

| Jeu | Rôle | Part typique |
|---|---|---|
| **Entraînement** | Apprendre les paramètres | 60 à 80 % |
| **Validation** | Choisir les hyperparamètres et comparer des modèles | 10 à 20 % |
| **Test** | Estimer la performance finale, **une seule fois** | 10 à 20 % |

Règles essentielles :

- le jeu de test est mis de côté **avant** toute exploration et n'est utilisé qu'à la fin ;
- toute transformation apprise (moyenne, encodage, sélection de variables) est apprise **sur l'entraînement uniquement** ;
- pour une classification déséquilibrée, on **stratifie** le découpage (même proportion de classes partout) ;
- pour des données **temporelles**, on entraîne sur le passé et on teste sur le futur, jamais au hasard.

## 5. Sous-apprentissage et sur-apprentissage

- **Sous-apprentissage** (*underfitting*) : le modèle est trop simple, il se trompe sur l'entraînement comme sur le test. Exemple : une droite pour une relation en U.
- **Sur-apprentissage** (*overfitting*) : le modèle est trop complexe, il colle au bruit de l'entraînement ; erreur faible en entraînement, forte en test.

C'est le **compromis biais-variance** :

$$\text{Erreur attendue} = \text{Biais}^2 + \text{Variance} + \text{Bruit irréductible}$$

- le **biais** vient d'hypothèses trop simples ;
- la **variance** vient d'une sensibilité excessive aux données d'entraînement ;
- le **bruit** ne peut être réduit par aucun modèle.

Augmenter la complexité réduit le biais mais augmente la variance. Les remèdes au sur-apprentissage : plus de données, un modèle plus simple, la **régularisation**, moins de variables.

## 6. Toujours commencer par une référence

Avant tout modèle, calculez la performance d'une **référence naïve** : prédire la moyenne (régression) ou la classe majoritaire (classification). Un modèle qui fait « 95 % d'exactitude » n'a aucune valeur si 95 % des clients ne partent pas : la référence fait déjà aussi bien.

## 7. L'API de scikit-learn

Tous les modèles de scikit-learn partagent la même interface :

```python
modele = UnModele(hyperparametre=...)    # 1. choisir et configurer
modele.fit(X_train, y_train)             # 2. apprendre
y_pred = modele.predict(X_test)          # 3. prédire
modele.score(X_test, y_test)             # 4. évaluer (R² ou exactitude)
```

Les transformations (`StandardScaler`, `OneHotEncoder`) ont `fit` et `transform`. Un `Pipeline` les enchaîne avec le modèle pour que tout soit appris sur l'entraînement seulement.

## À retenir

- Le ML apprend des règles à partir d'exemples.
- Supervisé (régression, classification), non supervisé, par renforcement.
- Entraînement, validation, test ; le test ne sert qu'une fois, à la fin.
- Stratifier pour les classes déséquilibrées, respecter le temps pour les données temporelles.
- Sous-apprentissage = biais ; sur-apprentissage = variance.
- Toujours comparer à une référence naïve.
