---
title: Explications et exemples concrets
kind: explications
duration: 50
---

Chaque notion est illustrée par un cas de la vie d'un data analyst. Exécutez les blocs, puis modifiez-les.

## Standardiser une colonne (score z)

Avant d'entraîner beaucoup de modèles de Machine Learning, on ramène chaque variable à une moyenne de 0 et un écart-type de 1.

```python-run
import numpy as np

revenus = np.array([4200, 5100, 3900, 12000, 6100, 4800], dtype=float)
z = (revenus - revenus.mean()) / revenus.std()
print(z.round(2))
print(round(z.mean(), 10), round(z.std(), 10))   # 0 et 1 (aux arrondis près)
print(revenus[np.abs(z) > 2])                    # valeurs atypiques : plus de 2 écarts-types
```

Une seule ligne, sans boucle, applique la même formule aux six valeurs grâce au broadcasting du scalaire.

## Remplacer des valeurs manquantes

En calcul numérique, une valeur manquante se note `np.nan` (*Not a Number*). Toute opération qui la touche renvoie `nan` ; les fonctions `np.nan...` l'ignorent.

```python-run
import numpy as np

mesures = np.array([21.5, np.nan, 23.0, 22.4, np.nan, 24.1])
print(mesures.mean(), np.nanmean(mesures))
manquantes = np.isnan(mesures)
print(manquantes.sum(), "valeurs manquantes")
mesures[manquantes] = np.nanmean(mesures)        # imputation par la moyenne
print(mesures.round(2))
```

## Tableau croisé : ventes × prix

```python-run
import numpy as np

produits = np.array(["thé", "amlou", "savon", "dattes"])
quantites = np.array([[12, 5, 30, 10],     # lundi
                      [20, 7, 25, 14],     # mardi
                      [9, 3, 40, 8]])      # mercredi
prix = np.array([45.0, 85.0, 25.0, 120.0])

ca = quantites * prix                     # broadcasting : (3, 4) × (4,)
print(ca)
print("CA par jour :", ca.sum(axis=1))
print("CA par produit :", dict(zip(produits, ca.sum(axis=0))))
print("Meilleur produit :", produits[ca.sum(axis=0).argmax()])
```

## Les indices des valeurs remarquables

```python-run
import numpy as np

jours = np.array(["lun", "mar", "mer", "jeu", "ven", "sam", "dim"])
visites = np.array([1200, 980, 1430, 760, 2110, 2540, 0])
print(jours[visites.argmax()], jours[visites.argmin()])
ordre = np.argsort(visites)[::-1]          # indices du plus grand au plus petit
print(jours[ordre][:3])                    # le top 3
print(np.nonzero(visites > 1500)[0])       # positions des jours à plus de 1500 visites
```

`argsort` renvoie les **positions** qui trieraient le tableau ; les appliquer à un autre tableau permet de trier des étiquettes selon des valeurs.

## Calculs cumulés et variations

```python-run
import numpy as np

ca_mensuel = np.array([52, 48, 61, 58, 63, 67]) * 1000
print(np.cumsum(ca_mensuel))                       # cumul depuis janvier
variations = np.diff(ca_mensuel) / ca_mensuel[:-1]
print((variations * 100).round(1))                 # évolution d'un mois sur l'autre, en %
print(np.convolve(ca_mensuel, np.ones(3) / 3, mode="valid").round())   # moyenne mobile sur 3 mois
```

## Discrétiser des valeurs

```python-run
import numpy as np

ages = np.array([19, 25, 34, 35, 49, 50, 67, 24])
bornes = [25, 35, 50]
tranches = np.array(["18-24", "25-34", "35-49", "50+"])
print(tranches[np.digitize(ages, bornes)])        # la même chose qu'au chapitre 2, sans boucle ni if
valeurs, effectifs = np.unique(tranches[np.digitize(ages, bornes)], return_counts=True)
print(dict(zip(valeurs, effectifs)))
```

## Vue ou copie ?

```python-run
import numpy as np

original = np.arange(6)
vue = original[2:5]
vue[0] = 99                       # modifie aussi original !
print(original)

copie = original[2:5].copy()
copie[0] = -1                     # n'affecte pas original
print(original, copie)

filtre = original[original > 3]   # l'indexation booléenne renvoie toujours une copie
filtre[:] = 0
print(original)
```

Les tranches (`a:b`) renvoient des **vues** ; l'indexation par masque ou par liste d'indices renvoie des **copies**.

## Un peu d'algèbre linéaire

```python-run
import numpy as np

# Prix de 3 produits et quantités de 2 commandes : le produit matriciel calcule chaque total
quantites = np.array([[2, 1, 0],
                      [1, 0, 3]])       # 2 commandes × 3 produits
prix = np.array([45.0, 85.0, 25.0])     # 3 prix
print(quantites @ prix)                 # totaux des 2 commandes

A = np.array([[2, 1], [1, 3]])
b = np.array([5, 10])
x = np.linalg.solve(A, b)               # résout le système A x = b
print(x, A @ x)
```
