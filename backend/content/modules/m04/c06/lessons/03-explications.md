---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Du constat au message

Une même donnée peut produire un titre descriptif ou un titre-message. Le code ci-dessous calcule les éléments d'un message à partir des données.

```python-run
import pandas as pd

ventes = pd.DataFrame({"region": ["Nord", "Centre", "Sud", "Est"],
                       "ca_2024": [12.4, 18.9, 9.7, 7.1], "ca_2025": [10.1, 19.6, 10.2, 7.3]})
ventes["evolution"] = ventes["ca_2025"] / ventes["ca_2024"] - 1
total = ventes["ca_2025"].sum() / ventes["ca_2024"].sum() - 1
pire = ventes.loc[ventes["evolution"].idxmin()]
hors_pire = (ventes["ca_2025"].sum() - pire["ca_2025"]) / (ventes["ca_2024"].sum() - pire["ca_2024"]) - 1

print("Titre descriptif : Chiffre d'affaires par région, 2024-2025")
print(f"Titre-message   : Le chiffre d'affaires recule de {abs(total):.0%}, entièrement à cause du {pire['region']} "
      f"({pire['evolution']:+.0%}) ; les autres régions progressent de {hors_pire:.0%}")
```

Le titre-message dit **quoi**, **où** et **combien** ; il oriente le lecteur vers l'action (comprendre ce qui se passe dans le Nord).

## Points et pourcentages

```python-run
taux_avant, taux_apres = 0.10, 0.12
print(f"Écart en points : {(taux_apres - taux_avant) * 100:.0f} points")
print(f"Évolution relative : {taux_apres / taux_avant - 1:+.0%}")
print("Formulation correcte : le taux de conversion passe de 10 % à 12 %, soit +2 points (+20 %).")
```

Confondre les deux est une erreur fréquente qui peut multiplier l'effet perçu par dix.

## Rendre un chiffre concret

```python-run
heures_perdues = 4_800
heures_par_etp = 1_600
clients_insatisfaits = 0.197

print(f"{heures_perdues} heures perdues = {heures_perdues / heures_par_etp:.0f} postes à temps plein")
denominateur = round(1 / clients_insatisfaits)
print(f"{clients_insatisfaits:.1%} de clients insatisfaits ≈ 1 client sur {denominateur}")
```

« Trois postes à temps plein » et « un client sur cinq » se retiennent ; « 4 800 heures » et « 19,7 % » s'oublient.

## La séquence d'une présentation courte

Pour une présentation de 5 minutes à une direction :

| Diapositive | Contenu | Exemple |
|---|---|---|
| 1 | Le message et la recommandation | « Réapprovisionner le Nord deux fois par semaine : +3 M MAD » |
| 2 | La complication, preuve principale | Graphique : le Nord seul recule |
| 3 | La cause | Graphique : les ruptures de stock coïncident avec les baisses |
| 4 | La solution et son impact chiffré | Estimation avec une fourchette |
| 5 | La décision demandée et les prochaines étapes | « Valider un pilote de 3 mois sur 10 magasins » |

Les analyses détaillées vont en **annexe** : elles répondent aux questions sans encombrer le récit.

## Présenter l'incertitude

```python-run
import numpy as np

rng = np.random.default_rng(0)
gains_simules = rng.normal(3.0, 0.4, 10_000)        # millions MAD, selon les hypothèses de l'étude
bas, haut = np.percentile(gains_simules, [10, 90])
print(f"Formulation trop précise : gain de {gains_simules.mean():.4f} M MAD")
print(f"Formulation honnête      : gain estimé entre {bas:.1f} et {haut:.1f} M MAD (8 chances sur 10)")
```

Une fourchette est plus crédible et protège contre les déceptions. Les publics non techniques comprennent mieux « 8 chances sur 10 » que « intervalle à 80 % ».
