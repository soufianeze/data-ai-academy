---
title: Explications et exemples concrets
kind: explications
duration: 45
---

Un même jeu de données sert de fil rouge : les réservations d'une chaîne d'hôtels fictive. Exécutez chaque bloc dans l'ordre ; chacun recrée les données pour être autonome.

## Étape 1 et 2 : prise en main et qualité

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(5)
n = 2000
resa = pd.DataFrame({
    "hotel": rng.choice(["Marrakech", "Agadir", "Casablanca"], n, p=[0.4, 0.35, 0.25]),
    "canal": rng.choice(["site", "agence", "plateforme"], n, p=[0.3, 0.2, 0.5]),
    "nuits": rng.integers(1, 12, n),
    "delai_jours": rng.exponential(30, n).round(),
    "prix_nuit": rng.normal(900, 250, n).round(),
})
resa.loc[rng.choice(n, 60, replace=False), "prix_nuit"] = np.nan
resa.loc[rng.choice(n, 5, replace=False), "nuits"] = 0                 # séjours impossibles
resa = pd.concat([resa, resa.sample(15, random_state=1)])              # doublons

print("Dimensions :", resa.shape)
print("Taux de valeurs manquantes :\n", resa.isna().mean().round(3))
print("Lignes dupliquées :", resa.duplicated().sum())
print("Séjours de 0 nuit :", (resa["nuits"] == 0).sum())
```

On consigne chaque problème : 60 prix manquants (3 %), 15 doublons exacts, 5 séjours de 0 nuit. Les décisions de traitement viendront ensuite (chapitre suivant pour les valeurs manquantes).

## Étape 3 : l'analyse univariée

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

rng = np.random.default_rng(5)
delai = rng.exponential(30, 2000).round()
prix = rng.normal(900, 250, 2000).round()

print(f"Délai de réservation : moyenne {delai.mean():.1f} j, médiane {np.median(delai):.0f} j")
print(f"Prix par nuit : moyenne {prix.mean():.0f}, médiane {np.median(prix):.0f}")
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 3.5))
ax1.hist(delai, bins=40, color="#4c72b0")
ax1.set_title("Délai de réservation (jours)")
ax2.hist(prix, bins=40, color="#55a868")
ax2.set_title("Prix par nuit (MAD)")
plt.tight_layout()
plt.show()
```

Le délai est très **asymétrique** (beaucoup de réservations tardives, quelques-unes très anticipées) : la médiane le résume mieux que la moyenne. Le prix est symétrique.

## Étape 4 : l'analyse bivariée

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(6)
n = 3000
resa = pd.DataFrame({
    "canal": rng.choice(["site", "agence", "plateforme"], n, p=[0.3, 0.2, 0.5]),
    "delai_jours": rng.exponential(30, n).round(),
})
p_annul = 0.08 + 0.004 * resa["delai_jours"].clip(upper=90) + resa["canal"].map({"site": 0.0, "agence": -0.04, "plateforme": 0.1})
resa["annulee"] = rng.random(n) < p_annul

print("Taux d'annulation par canal :")
print(resa.groupby("canal")["annulee"].mean().sort_values().round(3))
tranches = pd.cut(resa["delai_jours"], [-1, 7, 30, 90, 1000], labels=["≤ 7 j", "8-30 j", "31-90 j", "> 90 j"])
print("\nTaux d'annulation par délai :")
print(resa.groupby(tranches, observed=True)["annulee"].agg(["mean", "size"]).round(3))
```

Découper une variable numérique en **tranches** rend le lien lisible et révèle les relations non linéaires. On affiche toujours l'effectif de chaque groupe : un taux sur 12 réservations ne vaut pas un taux sur 1 200.

## Étape 5 : le paradoxe de Simpson

```python-run
import pandas as pd

donnees = pd.DataFrame({
    "annee": [2024, 2024, 2025, 2025],
    "segment": ["affaires", "loisirs", "affaires", "loisirs"],
    "clients": [800, 200, 300, 700],
    "satisfaits": [720, 120, 279, 441],
})
donnees["taux"] = donnees["satisfaits"] / donnees["clients"]
print(donnees)
total = donnees.groupby("annee")[["satisfaits", "clients"]].sum()
print("\nTaux global :", (total["satisfaits"] / total["clients"]).round(3).to_dict())
```

La satisfaction **progresse dans chaque segment** (90 % → 93 % pour les affaires, 60 % → 63 % pour les loisirs) mais **baisse au total** (84 % → 72 %), parce que la clientèle loisirs, moins satisfaite, est devenue majoritaire. Une conclusion tirée du seul taux global serait fausse.

## Étape 6 : formuler des hypothèses

À partir des constats précédents :

| Constat | Hypothèse testable | Test envisagé |
|---|---|---|
| Les plateformes ont le taux d'annulation le plus élevé | Les réservations via plateforme sont annulées plus souvent, à délai égal | régression logistique avec canal et délai |
| Le taux d'annulation croît avec le délai | Au-delà de 30 jours, demander un acompte réduit les annulations | test A/B |
| La satisfaction globale baisse | La baisse vient du changement de clientèle, pas du service | analyse par segment |
