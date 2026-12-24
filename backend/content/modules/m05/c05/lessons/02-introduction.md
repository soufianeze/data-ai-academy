---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Le partitionnement

En apprentissage **non supervisé**, il n'y a pas de cible : on cherche une **structure** dans les données. Le partitionnement regroupe les observations **semblables entre elles** et **différentes des autres groupes**.

Usages typiques :

- **segmentation de clients** : adapter les offres et la communication à chaque profil ;
- regroupement de **produits** ou de **magasins** aux comportements proches ;
- **exploration** : découvrir des profils inattendus avant de construire un modèle supervisé.

Un partitionnement n'a pas de « bonne réponse » unique : sa valeur se juge à son **utilité** métier et à sa **stabilité**.

## 2. L'algorithme K-Means

On fixe le nombre de groupes $k$, puis :

1. **Initialiser** $k$ centres (par exemple $k$ observations tirées au hasard ; scikit-learn utilise *k-means++*, qui choisit des centres éloignés les uns des autres) ;
2. **Affecter** chaque observation au centre le plus proche (distance euclidienne) ;
3. **Mettre à jour** chaque centre : la moyenne des observations de son groupe ;
4. Répéter 2 et 3 jusqu'à ce que les affectations ne changent plus.

K-Means minimise l'**inertie** (somme des distances au carré entre chaque observation et le centre de son groupe) :

$$\text{Inertie} = \sum_{j=1}^{k} \sum_{x_i \in C_j} \lVert x_i - \mu_j \rVert^2$$

L'algorithme converge toujours, mais vers un **minimum local** qui dépend de l'initialisation : on le lance plusieurs fois (`n_init`) et on garde la meilleure solution.

## 3. Préparer les données

- **Standardiser** : K-Means utilise des distances ; une variable en dirhams (des milliers) écraserait une variable en nombre de visites (des unités).
- **Transformer les variables asymétriques** (montants, fréquences) par un logarithme, sinon quelques clients extrêmes forment leurs propres groupes.
- **Choisir les variables** selon l'objectif : une segmentation comportementale (fréquence, panier, catégories achetées) n'est pas une segmentation démographique.
- Les variables **catégorielles** se prêtent mal à la distance euclidienne : on les utilise plutôt pour décrire les groupes ensuite (ou on utilise K-Prototypes).

## 4. Choisir le nombre de groupes

**La méthode du coude** : l'inertie diminue toujours quand $k$ augmente (elle vaut 0 avec un groupe par observation). On cherche le $k$ au-delà duquel la baisse devient faible : le « coude » de la courbe.

**Le coefficient de silhouette** : pour chaque observation,

$$s = \frac{b - a}{\max(a, b)}$$

où $a$ est la distance moyenne aux autres membres de son groupe et $b$ la distance moyenne aux membres du groupe voisin le plus proche. $s$ varie de -1 (mal placée) à 1 (bien placée). On choisit le $k$ de silhouette moyenne élevée.

**Le critère métier** : 4 segments actionnables valent mieux que 9 segments statistiquement optimaux mais impossibles à exploiter.

## 5. Interpréter les segments

On décrit chaque groupe par :

- sa **taille** ;
- les **moyennes** (ou médianes) de ses variables, comparées à la moyenne générale ;
- des variables **descriptives** non utilisées pour le partitionnement (âge, ville, canal).

Puis on lui donne un **nom parlant** : « Familles fidèles à gros panier », « Occasionnels du week-end ».

## 6. Visualiser avec l'ACP

L'**Analyse en Composantes Principales** projette les données sur les deux ou trois directions de plus grande variance. On colore les points par groupe pour vérifier visuellement la séparation. Attention : une projection en 2D peut faire paraître mélangés des groupes bien séparés dans l'espace complet.

## 7. Limites et alternatives

K-Means suppose des groupes **sphériques**, de **tailles comparables**, et est sensible aux **valeurs extrêmes**.

| Méthode | Principe | Quand l'utiliser |
|---|---|---|
| **DBSCAN** | Groupes = zones denses ; points isolés = bruit | Formes quelconques, détection d'anomalies |
| **Classification hiérarchique** | Fusions successives, dendrogramme | Petits jeux, choisir $k$ visuellement |
| **Mélanges gaussiens** | Groupes elliptiques, appartenance probabiliste | Groupes de formes et tailles différentes |

## À retenir

- K-Means : affecter au centre le plus proche, recalculer les centres, répéter.
- Standardiser, transformer les variables asymétriques, choisir les variables selon l'objectif.
- Nombre de groupes : coude, silhouette et utilité métier.
- Décrire et nommer les segments ; visualiser avec l'ACP.
- Groupes sphériques supposés : DBSCAN ou mélanges gaussiens sinon.
