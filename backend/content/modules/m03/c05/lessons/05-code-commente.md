---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : un test par permutation

Le test par permutation construit la loi de la statistique **sous $H_0$** par simulation : si les groupes n'ont aucun effet, les étiquettes A et B sont interchangeables. On les mélange un grand nombre de fois et on regarde si l'écart observé est exceptionnel.

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(11)
groupe_a = rng.lognormal(3.0, 0.5, 35)                      # durées de session (min) avec l'ancienne interface
groupe_b = rng.lognormal(3.2, 0.5, 30)                      # avec la nouvelle interface


def test_permutation(a, b, statistique, n_perm=10_000):
    observe = statistique(b) - statistique(a)
    regroupe = np.concatenate([a, b])
    ecarts = np.empty(n_perm)
    for i in range(n_perm):
        melange = rng.permutation(regroupe)                 # on redistribue les étiquettes au hasard
        ecarts[i] = statistique(melange[len(a):]) - statistique(melange[:len(a)])
    p = np.mean(np.abs(ecarts) >= abs(observe))             # bilatéral
    return observe, p


for nom, f in [("moyenne", np.mean), ("médiane", np.median)]:
    ecart, p = test_permutation(groupe_a, groupe_b, f)
    print(f"Écart de {nom} : {ecart:+.2f} min | p (permutation) = {p:.4f}")
print(f"Welch, pour comparaison : p = {stats.ttest_ind(groupe_b, groupe_a, equal_var=False).pvalue:.4f}")
```

**Ce qu'il faut remarquer**

- La p-valeur est la proportion des permutations qui produisent un écart au moins aussi grand que l'écart observé : c'est exactement la définition de la p-valeur.
- Le test ne suppose **aucune loi** et fonctionne avec n'importe quelle statistique (moyenne, médiane, centile).
- Pour une statistique « classique » comme la moyenne, il donne une p-valeur proche de celle du test de Welch.

## Programme 2 : simuler les erreurs et la puissance

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(0)
alpha, repetitions = 0.05, 2000


def taux_de_rejet(effet, n):
    rejets = 0
    for _ in range(repetitions):
        a = rng.normal(0, 1, n)
        b = rng.normal(effet, 1, n)                         # effet exprimé en écarts-types
        rejets += stats.ttest_ind(a, b).pvalue < alpha
    return rejets / repetitions


print(f"Sans effet (n = 50) : {taux_de_rejet(0.0, 50):.3f} de rejets  <- erreur de type I, proche de α")
for n in [20, 50, 100, 200]:
    print(f"Effet de 0,3 écart-type, n = {n:>3} par groupe : puissance {taux_de_rejet(0.3, n):.2f}")
```

**Ce qu'il faut remarquer**

- Quand $H_0$ est vraie, le test la rejette à tort dans environ 5 % des cas : c'est la définition de $\alpha$.
- Pour un effet modéré (0,3 écart-type), 20 observations par groupe ne le détectent qu'environ une fois sur six ; il en faut environ 175 pour atteindre une puissance de 80 %.
- Simuler un test avant de collecter les données est un excellent moyen de vérifier qu'il a une chance de répondre à la question posée.
