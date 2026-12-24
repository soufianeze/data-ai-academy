---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : une fonction de résumé statistique robuste

```python-run
import numpy as np
import pandas as pd


def resumer(serie):
    """Renvoie un résumé statistique complet d'une série numérique."""
    x = serie.dropna()                                       # on ignore les valeurs manquantes
    q1, mediane, q3 = x.quantile([0.25, 0.5, 0.75])
    iqr = q3 - q1
    bas, haut = q1 - 1.5 * iqr, q3 + 1.5 * iqr               # bornes de Tukey
    return pd.Series({
        "effectif": len(x),
        "manquants": serie.isna().sum(),
        "moyenne": x.mean(),
        "mediane": mediane,
        "ecart_type": x.std(),                               # ddof=1 par défaut dans pandas
        "cv_pct": 100 * x.std() / x.mean(),
        "q1": q1,
        "q3": q3,
        "iqr": iqr,
        "asymetrie": x.skew(),
        "extremes": ((x < bas) | (x > haut)).sum(),
    })


rng = np.random.default_rng(7)
donnees = pd.DataFrame({
    "loyer": rng.lognormal(8.3, 0.35, 500).round(-1),        # loyers en MAD, asymétriques
    "surface": rng.normal(75, 18, 500).round(),              # surfaces en m², symétriques
})
donnees.loc[rng.choice(500, 12, replace=False), "loyer"] = np.nan
print(donnees.apply(resumer).round(2))
```

**Ce qu'il faut remarquer**

- `apply(resumer)` applique la fonction à chaque colonne et assemble les résultats en un tableau.
- Pour les loyers, la moyenne dépasse la médiane et l'asymétrie est positive ; pour les surfaces, elle est proche de 0.
- Les valeurs manquantes sont **comptées** puis exclues des calculs, jamais silencieusement remplacées.

## Programme 2 : statistiques par groupe

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(11)
villes = rng.choice(["Casablanca", "Rabat", "Fès"], 600, p=[0.5, 0.3, 0.2])
base = pd.Series(villes).map({"Casablanca": 260, "Rabat": 230, "Fès": 180}).to_numpy()
commandes = pd.DataFrame({"ville": villes, "panier": (base * rng.lognormal(0, 0.45, 600)).round(2)})

stats = (commandes
         .groupby("ville")["panier"]
         .agg(n="count",                                     # chaque argument nomme une colonne du résultat
              moyenne="mean",
              mediane="median",
              ecart_type="std",
              q90=lambda s: s.quantile(0.9))                 # une fonction personnalisée
         .sort_values("mediane", ascending=False))
stats["ecart_moy_med_pct"] = 100 * (stats["moyenne"] - stats["mediane"]) / stats["mediane"]
print(stats.round(1))
```

**Ce qu'il faut remarquer**

- L'agrégation nommée (`n="count"`, `moyenne="mean"`…) donne directement des colonnes lisibles.
- Un `lambda` permet de calculer n'importe quel quantile par groupe.
- L'écart relatif entre moyenne et médiane est un indicateur simple d'asymétrie, compréhensible par un public non spécialiste.
