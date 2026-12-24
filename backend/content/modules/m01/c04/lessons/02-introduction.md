---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi NumPy ?

Une liste Python peut contenir n'importe quoi : des entiers, des textes, d'autres listes. Cette souplesse a un coût : chaque élément est un objet Python indépendant, stocké quelque part en mémoire, et chaque opération dans une boucle `for` passe par l'interpréteur.

Un **tableau NumPy** (`ndarray`) fait le choix inverse :

- tous ses éléments ont le **même type** (`int64`, `float64`, `bool`…) ;
- ils sont rangés **côte à côte** dans un bloc de mémoire continu ;
- les opérations sont exécutées par du code compilé (C), sur tout le tableau à la fois.

Résultat : un calcul sur un million de valeurs est typiquement **10 à 100 fois plus rapide** qu'avec une boucle Python. NumPy est le socle de pandas, scikit-learn, Matplotlib et, indirectement, de PyTorch et TensorFlow.

```python-run
import time
import numpy as np

n = 1_000_000
liste = list(range(n))
tableau = np.arange(n)

debut = time.perf_counter()
carres_liste = [x * x for x in liste]
t_liste = time.perf_counter() - debut

debut = time.perf_counter()
carres_tableau = tableau * tableau          # une seule opération, sans boucle
t_tableau = time.perf_counter() - debut

print(f"Liste : {t_liste * 1000:.1f} ms | NumPy : {t_tableau * 1000:.1f} ms")
```

## 2. Créer des tableaux

```python-run
import numpy as np

a = np.array([12.5, 9.0, 15.0, 18.0])         # depuis une liste
b = np.arange(0, 10, 2)                        # comme range : 0, 2, 4, 6, 8
c = np.linspace(0, 1, 5)                       # 5 valeurs régulièrement espacées de 0 à 1 inclus
z = np.zeros((2, 3))                           # 2 lignes, 3 colonnes de zéros
u = np.ones(4, dtype=int)                      # type imposé
m = np.array([[1, 2, 3], [4, 5, 6]])           # tableau à deux dimensions

for nom, t in [("a", a), ("b", b), ("c", c), ("z", z), ("m", m)]:
    print(f"{nom}: shape={t.shape} ndim={t.ndim} dtype={t.dtype} size={t.size}")
```

| Attribut | Signification |
|---|---|
| `shape` | la forme : `(4,)` pour un vecteur de 4 valeurs, `(2, 3)` pour 2 lignes × 3 colonnes |
| `ndim` | le nombre de dimensions (axes) |
| `dtype` | le type commun des éléments |
| `size` | le nombre total d'éléments |

> [!WARNING]
> Mélanger des types force une conversion : `np.array([1, 2.5])` devient un tableau de `float64`, et `np.array([1, "a"])` un tableau de **textes**. Vérifiez toujours le `dtype` après un chargement de données.

## 3. Les nombres aléatoires

La simulation et le Machine Learning ont besoin de nombres aléatoires **reproductibles**. Le générateur moderne s'obtient avec `np.random.default_rng(graine)`.

```python-run
import numpy as np

rng = np.random.default_rng(42)                 # même graine = mêmes tirages
print(rng.integers(1, 7, size=10))              # 10 lancers de dé
print(rng.normal(loc=170, scale=8, size=5).round(1))   # tailles selon une loi normale
print(rng.choice(["A", "B", "C"], size=6))      # tirage dans une liste
```

## 4. Indexation et découpage

Les règles des listes s'appliquent (indices à partir de 0, indices négatifs, tranches `début:fin:pas`), et s'étendent à plusieurs dimensions avec une virgule : `t[ligne, colonne]`.

```python-run
import numpy as np

notes = np.array([[12, 15, 9],
                  [18, 11, 14],
                  [7, 13, 16],
                  [10, 10, 19]])      # 4 étudiants × 3 matières

print(notes[1, 2])        # étudiant 1, matière 2 : 14
print(notes[0])           # toute la première ligne
print(notes[:, 1])        # toute la deuxième colonne
print(notes[1:3, :2])     # lignes 1 et 2, colonnes 0 et 1
print(notes[[0, 3]])      # indexation par liste : lignes 0 et 3
```

> [!IMPORTANT]
> Une tranche NumPy est une **vue** sur les mêmes données, pas une copie : modifier `notes[0, :]` à travers une tranche modifie `notes`. Utilisez `.copy()` pour obtenir un tableau indépendant.

## 5. Masques booléens

Une comparaison appliquée à un tableau produit un tableau de booléens, le **masque**. Utilisé comme index, il sélectionne les éléments `True`. C'est l'équivalent vectorisé de « filtrer avec un `if` ».

```python-run
import numpy as np

temperatures = np.array([21.4, 23.1, 35.8, 26.5, 38.2, 19.7, 33.0])
masque = temperatures > 30
print(masque)
print(temperatures[masque])                    # seulement les jours chauds
print(masque.sum(), masque.mean())             # True compte pour 1 : nombre et proportion
print(temperatures[(temperatures > 20) & (temperatures < 30)])   # & et |, avec parenthèses
print(np.where(temperatures > 30, "canicule", "normal"))          # un « if » vectorisé
```

Combinez les conditions avec `&` (et), `|` (ou) et `~` (non), **jamais** avec `and`/`or`, et entourez chaque condition de parenthèses.

## 6. Opérations vectorisées et fonctions universelles

Les opérateurs `+ - * / ** // %` et les comparaisons s'appliquent **élément par élément**. Les fonctions universelles (*ufuncs*) font de même : `np.sqrt`, `np.exp`, `np.log`, `np.abs`, `np.round`…

```python-run
import numpy as np

prix_ht = np.array([100.0, 45.0, 85.0, 19.99])
quantites = np.array([2, 10, 3, 5])
print(prix_ht * 1.2)                  # un scalaire appliqué à chaque élément
print(prix_ht * quantites)            # deux tableaux de même forme : élément par élément
print(np.round(np.sqrt(prix_ht), 2))
print((prix_ht * quantites).sum())
```

## 7. Le broadcasting

Quand deux tableaux n'ont pas la même forme, NumPy « étire » virtuellement le plus petit, à condition que, dimension par dimension en partant de la droite, les tailles soient **égales ou valent 1**.

```python-run
import numpy as np

ventes = np.array([[120, 80, 50],
                   [100, 90, 70]])          # forme (2, 3) : 2 magasins × 3 produits
prix = np.array([45.0, 85.0, 25.0])         # forme (3,) : un prix par produit
print(ventes * prix)                        # (2, 3) × (3,) -> le prix est répété pour chaque magasin

objectifs = np.array([[200], [180]])        # forme (2, 1) : un objectif par magasin
print(ventes - objectifs)                   # (2, 3) - (2, 1) -> l'objectif est répété sur chaque produit
```

## 8. Agréger selon un axe

Les fonctions d'agrégation (`sum`, `mean`, `min`, `max`, `std`, `argmax`…) travaillent sur tout le tableau, ou le long d'un **axe** :

- `axis=0` : on agrège **en descendant les lignes**, on obtient une valeur **par colonne** ;
- `axis=1` : on agrège **en parcourant les colonnes**, on obtient une valeur **par ligne**.

```python-run
import numpy as np

ventes = np.array([[120, 80, 50],
                   [100, 90, 70],
                   [140, 60, 40]])          # 3 magasins × 3 produits
print(ventes.sum())                         # total général
print(ventes.sum(axis=0))                   # total par produit (colonne)
print(ventes.sum(axis=1))                   # total par magasin (ligne)
print(ventes.argmax(axis=0))                # pour chaque produit, le magasin qui vend le plus
print(ventes.mean(axis=1).round(1))
```

## 9. Restructurer

```python-run
import numpy as np

t = np.arange(12)
m = t.reshape(3, 4)                 # 12 valeurs -> 3 lignes × 4 colonnes (le total doit correspondre)
print(m)
print(m.T.shape)                    # transposée : (4, 3)
print(t.reshape(-1, 6).shape)       # -1 : NumPy calcule la dimension manquante
print(np.concatenate([t[:3], t[-3:]]))
print(np.vstack([m[0], m[2]]))      # empilement vertical
print(m @ np.ones(4))               # produit matrice × vecteur : somme de chaque ligne
```

## À retenir

- Un `ndarray` est homogène, compact et rapide ; vérifiez `shape` et `dtype`.
- On remplace les boucles par des opérations sur tout le tableau : c'est la **vectorisation**.
- Les masques booléens filtrent ; `np.where` choisit entre deux valeurs selon une condition.
- Le broadcasting combine des formes compatibles (tailles égales ou égales à 1, en partant de la droite).
- `axis=0` donne un résultat par colonne, `axis=1` un résultat par ligne.
