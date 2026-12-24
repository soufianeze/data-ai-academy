---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi l'algèbre linéaire ?

En data et en IA, presque tout est un **tableau de nombres** :

- un client décrit par 5 indicateurs est un **vecteur** de dimension 5 ;
- un jeu de 10 000 clients est une **matrice** de 10 000 lignes et 5 colonnes ;
- une image est une matrice de pixels, un texte est transformé en vecteur (*embedding*) ;
- un réseau de neurones enchaîne des **produits matriciels**.

L'algèbre linéaire fournit les opérations pour mesurer des ressemblances, transformer des données, résoudre des modèles et réduire des dimensions.

## 2. Vecteurs, norme et produit scalaire

```python-run
import numpy as np

u = np.array([3.0, 4.0])
v = np.array([1.0, 2.0])
print("Somme :", u + v, "| multiplication par 2 :", 2 * u)
print("Norme de u :", np.linalg.norm(u))                    # sqrt(3² + 4²) = 5
print("Produit scalaire u · v :", u @ v)                     # 3×1 + 4×2 = 11
print("Distance entre u et v :", np.linalg.norm(u - v))
```

- La **norme** $\|u\| = \sqrt{\sum u_i^2}$ est la longueur du vecteur.
- Le **produit scalaire** $u \cdot v = \sum u_i v_i = \|u\| \, \|v\| \cos\theta$ mesure à quel point deux vecteurs « vont dans la même direction ».
- La **similarité cosinus** $\cos\theta = \frac{u \cdot v}{\|u\| \, \|v\|}$, entre -1 et 1, compare des directions indépendamment des longueurs : c'est la mesure de base des moteurs de recherche sémantique et des systèmes de recommandation.

## 3. Matrices et produit matriciel

Une matrice $A$ de taille $m \times n$ a $m$ lignes et $n$ colonnes. Le produit $C = AB$ n'est défini que si le nombre de colonnes de $A$ égale le nombre de lignes de $B$ :

$$C_{ij} = \sum_k A_{ik} B_{kj}$$

```python-run
import numpy as np

quantites = np.array([[2, 0, 1],        # commandes (lignes) × produits (colonnes)
                      [1, 3, 0],
                      [0, 1, 4]])
prix_et_poids = np.array([[120, 0.5],   # produits (lignes) × (prix, poids en kg)
                          [45, 0.2],
                          [80, 1.0]])
print(quantites @ prix_et_poids)        # commandes × (montant, poids total)
print("Forme :", (quantites @ prix_et_poids).shape)
```

Le produit matriciel **n'est pas commutatif** : en général $AB \ne BA$. La **transposée** $A^T$ échange lignes et colonnes ; la matrice **identité** $I$ laisse tout inchangé ($AI = A$).

## 4. Une matrice est une transformation

Multiplier des points par une matrice les transforme : rotation, étirement, projection…

```python-run
import numpy as np

theta = np.pi / 2
rotation = np.array([[np.cos(theta), -np.sin(theta)],
                     [np.sin(theta), np.cos(theta)]])
etirement = np.array([[2.0, 0.0],
                      [0.0, 0.5]])
point = np.array([1.0, 0.0])
print("Rotation de 90° :", (rotation @ point).round(3))
print("Étirement :", etirement @ point)
print("Étirement puis rotation :", (rotation @ etirement @ point).round(3))
```

Enchaîner deux transformations revient à multiplier leurs matrices ; l'ordre compte.

## 5. Systèmes linéaires, inverse, déterminant et rang

Un système de $n$ équations à $n$ inconnues s'écrit $Ax = b$. S'il a une solution unique, $x = A^{-1} b$.

```python-run
import numpy as np

# 2 x + 3 y = 13  et  x - y = -1
A = np.array([[2.0, 3.0], [1.0, -1.0]])
b = np.array([13.0, -1.0])
print("Solution :", np.linalg.solve(A, b))
print("Déterminant :", np.linalg.det(A))
print("Rang :", np.linalg.matrix_rank(A))
```

- Le **déterminant** mesure le facteur de changement d'aire (ou de volume) de la transformation. S'il vaut 0, la matrice « écrase » l'espace : elle n'est **pas inversible**.
- Le **rang** est le nombre de colonnes réellement indépendantes. Des colonnes redondantes (une variable égale à la somme de deux autres) font chuter le rang : c'est la multicolinéarité vue au chapitre 4.
- En pratique on utilise `np.linalg.solve` plutôt que de calculer l'inverse, plus lent et moins précis.

## 6. Valeurs propres et vecteurs propres

Un **vecteur propre** $v$ d'une matrice carrée $A$ est une direction que la transformation ne fait que dilater : $Av = \lambda v$. Le nombre $\lambda$ est la **valeur propre** associée.

```python-run
import numpy as np

A = np.array([[3.0, 1.0], [1.0, 3.0]])
valeurs, vecteurs = np.linalg.eigh(A)          # eigh : pour les matrices symétriques
print("Valeurs propres :", valeurs)
print("Vecteurs propres (en colonnes) :\n", vecteurs.round(3))
v = vecteurs[:, 1]
print("A v =", (A @ v).round(3), "= λ v =", (valeurs[1] * v).round(3))
```

Pour une **matrice de covariance** (symétrique), les vecteurs propres sont les directions de plus grande variance des données, et les valeurs propres sont ces variances. C'est le cœur de l'ACP.

## 7. La décomposition en valeurs singulières (SVD)

Toute matrice $X$ ($m \times n$) se décompose en $X = U \Sigma V^T$ :

- $V^T$ tourne les données vers de nouveaux axes ;
- $\Sigma$ (diagonale, valeurs singulières décroissantes) étire selon ces axes ;
- $U$ donne les coordonnées des lignes.

Garder seulement les $k$ plus grandes valeurs singulières donne la **meilleure approximation de rang $k$** de la matrice : compression d'images, réduction de dimension, systèmes de recommandation.

## 8. L'analyse en composantes principales

L'ACP résume des données à $n$ variables par quelques **composantes** (combinaisons des variables) qui conservent le plus de variance possible :

1. centrer (et souvent réduire) les variables ;
2. calculer les vecteurs propres de la matrice de covariance (ou la SVD des données centrées) ;
3. projeter les données sur les premiers vecteurs.

La part de variance expliquée par chaque composante est sa valeur propre divisée par la somme des valeurs propres.

## À retenir

- Vecteur = individu, matrice = jeu de données ou transformation.
- Produit scalaire et similarité cosinus mesurent la ressemblance ; la norme mesure la longueur, la distance l'écart.
- Produit matriciel : (m × n) @ (n × p) = (m × p), non commutatif.
- `np.linalg.solve` résout $Ax = b$ ; déterminant nul ou rang incomplet : pas de solution unique.
- Vecteurs propres d'une covariance = directions de plus grande variance ; SVD = rotation, étirement, rotation.
- L'ACP projette les données sur ces directions principales.
