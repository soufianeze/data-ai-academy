---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations des pièges les plus fréquents dans Power BI, reproduits en Python. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : la moyenne des moyennes

```python-run
import pandas as pd

agences = pd.DataFrame({"agence": ["A", "B", "C"], "clients": [1000, 50, 20], "satisfaits": [800, 45, 19]})
agences["taux"] = agences["satisfaits"] / agences["clients"]
print(agences)
print(f"Moyenne des taux (colonne calculée moyennée) : {agences['taux'].mean():.1%}")
print(f"Taux global (mesure DIVIDE(SUM, SUM))       : {agences['satisfaits'].sum() / agences['clients'].sum():.1%}")
```

Un taux calculé en **colonne** puis moyenné donne le même poids à une agence de 20 clients et à une agence de 1 000. Une **mesure** `DIVIDE(SUM(satisfaits), SUM(clients))` donne le vrai taux global, et reste juste à tous les niveaux d'agrégation.

**Défi** : quel résultat afficherait un visuel « carte » avec la colonne `taux` agrégée par défaut (somme) ?

## Démonstration 2 : une relation plusieurs-à-plusieurs cachée

```python-run
import pandas as pd

dim_produit = pd.DataFrame({"code": ["P1", "P2", "P2"], "categorie": ["Soins", "Soins", "Hygiène"]})   # P2 en double !
faits = pd.DataFrame({"code": ["P1", "P2", "P2"], "montant": [100, 200, 300]})
jointure = faits.merge(dim_produit, on="code")
print(f"Total des faits : {faits['montant'].sum()} ; après jointure : {jointure['montant'].sum()}")
print("Clé unique dans la dimension :", dim_produit["code"].is_unique)
```

Une dimension dont la clé n'est **pas unique** duplique les lignes de faits : les totaux sont faux. Power BI refuse alors de créer une relation un-à-plusieurs ; il faut nettoyer la dimension dans Power Query (supprimer les doublons, choisir la bonne catégorie).

**Défi** : corrigez la dimension pour que la jointure conserve le total de 600.

## Démonstration 3 : comparer avec l'année précédente sans table de dates

```python-run
import pandas as pd

ventes = pd.DataFrame({"date": pd.to_datetime(["2024-01-15", "2024-03-02", "2025-01-20", "2025-02-11", "2025-03-05"]),
                       "montant": [100, 150, 120, 80, 160]})
mensuel = ventes.groupby(ventes["date"].dt.to_period("M"))["montant"].sum()
print("Sans table de dates (février 2024 manque) :")
print((mensuel / mensuel.shift(1) - 1).round(2))

complet = mensuel.reindex(pd.period_range("2024-01", "2025-03", freq="M"), fill_value=0)
print("Avec une table de dates continue, N-1 = 12 mois plus tôt :")
print(complet.shift(12).loc["2025-01":].rename("ca_n_1"))
```

Sans calendrier continu, « la ligne précédente » n'est pas « la période précédente ». C'est pourquoi Power BI exige une table de dates sans trou pour les fonctions d'intelligence temporelle.

**Défi** : calculez l'évolution de mars 2025 par rapport à mars 2024.
