---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations sur les pièges des tests statistiques. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : la distribution des p-valeurs

```python-run
import matplotlib.pyplot as plt
import numpy as np
from scipy import stats

rng = np.random.default_rng(1)
sans_effet = [stats.ttest_ind(rng.normal(0, 1, 40), rng.normal(0, 1, 40)).pvalue for _ in range(3000)]
avec_effet = [stats.ttest_ind(rng.normal(0, 1, 40), rng.normal(0.5, 1, 40)).pvalue for _ in range(3000)]
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 3.5))
ax1.hist(sans_effet, bins=20, color="#4c72b0")
ax1.set_title("Sans effet : p-valeurs uniformes")
ax2.hist(avec_effet, bins=20, color="#55a868")
ax2.set_title("Avec effet : p-valeurs concentrées près de 0")
plt.tight_layout()
plt.show()
print(f"p < 0,05 sans effet : {np.mean(np.array(sans_effet) < 0.05):.3f}")
```

Sans effet, toutes les p-valeurs sont également probables : une p-valeur de 0,04 arrive 1 fois sur 25 par pur hasard.

**Défi** : tracez la même figure avec un effet de 0,2 et n = 40. Que dire de la puissance ?

## Démonstration 2 : les tests multiples

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(3)
n_indicateurs = 20
p_valeurs = [stats.ttest_ind(rng.normal(0, 1, 100), rng.normal(0, 1, 100)).pvalue for _ in range(n_indicateurs)]
significatifs = [i for i, p in enumerate(p_valeurs) if p < 0.05]
print(f"Indicateurs « significatifs » sans aucun effet réel : {significatifs}")
print(f"P(au moins un faux positif sur 20 tests) = {1 - 0.95 ** 20:.0%}")
print(f"Après Bonferroni (seuil 0,05 / 20) : {[i for i, p in enumerate(p_valeurs) if p < 0.05 / n_indicateurs]}")
```

Comparer deux groupes sur 20 indicateurs donne en moyenne un « résultat significatif » sans aucun effet réel. La correction de **Bonferroni** divise le seuil par le nombre de tests ; celle de **Benjamini-Hochberg**, moins stricte, contrôle la proportion de fausses découvertes.

**Défi** : relancez avec 100 indicateurs et comptez les faux positifs avec et sans correction.

## Démonstration 3 : regarder les résultats tous les jours

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(5)


def p_valeur(a, b, n):
    pa, pb = a[:n].mean(), b[:n].mean()
    p_c = (pa + pb) / 2
    return 2 * stats.norm.sf(abs(pb - pa) / np.sqrt(2 * p_c * (1 - p_c) / n))


experiences = 500
faux_positifs_fin, faux_positifs_quotidien = 0, 0
for _ in range(experiences):
    a = rng.random(30 * 500) < 0.04                         # 30 jours, 500 visiteurs par jour et par groupe
    b = rng.random(30 * 500) < 0.04                         # aucune différence réelle
    faux_positifs_quotidien += any(p_valeur(a, b, jour * 500) < 0.05 for jour in range(1, 31))
    faux_positifs_fin += p_valeur(a, b, 30 * 500) < 0.05
print(f"Décision à la fin des 30 jours : {faux_positifs_fin / experiences:.1%} de faux positifs")
print(f"Arrêt dès que p < 0,05 un jour : {faux_positifs_quotidien / experiences:.1%} de faux positifs")
```

Consulter le test chaque jour et s'arrêter dès qu'il devient significatif multiplie les faux positifs. On fixe la durée (ou la taille) du test **à l'avance**, ou l'on utilise des méthodes séquentielles conçues pour cela.

**Défi** : comptez le nombre moyen de jours avant un arrêt à tort.

## Démonstration 4 : le paradoxe des grands échantillons

```python-run
import numpy as np
from scipy import stats

rng = np.random.default_rng(9)
for n in [100, 1_000, 10_000, 100_000]:
    a = rng.normal(50.0, 10, n)
    b = rng.normal(50.3, 10, n)                             # effet de 0,03 écart-type
    res = stats.ttest_ind(a, b)
    print(f"n = {n:>7} : écart {b.mean() - a.mean():+.2f} | p = {res.pvalue:.4f} | d de Cohen = {(b.mean() - a.mean()) / 10:+.3f}")
```

La p-valeur dépend de la taille de l'échantillon ; la taille d'effet (ici le $d$ de Cohen, l'écart en écarts-types) ne change pas. Un résultat « très significatif » peut correspondre à un effet négligeable.

**Défi** : quelle taille faut-il pour que l'effet soit significatif dans 80 % des cas ?
