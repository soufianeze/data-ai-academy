---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Une valeur manquante n'est jamais neutre

Une case vide dans un tableau peut signifier des choses très différentes : le client n'a pas voulu répondre, le capteur était en panne, la question ne le concernait pas, la donnée a été perdue lors d'une migration. Avant de « remplir les trous », il faut comprendre **pourquoi** ils existent : la bonne méthode en dépend, et une mauvaise méthode fausse silencieusement toutes les analyses suivantes.

## 2. Repérer les valeurs manquantes, même déguisées

pandas reconnaît `NaN`, `None` et `NaT`. Mais beaucoup de systèmes codent l'absence autrement : `0`, `-1`, `999`, `"N/A"`, `"inconnu"`, une chaîne vide, une date au 1er janvier 1900. Ces **valeurs sentinelles** doivent être converties en `NaN` avant toute analyse.

```python-run
import numpy as np
import pandas as pd

brut = pd.DataFrame({
    "age": [34, -1, 51, 999, 28],
    "revenu": ["12000", "N/A", "", "8500", "inconnu"],
    "inscription": ["2024-03-02", "1900-01-01", "2023-11-15", "2025-01-08", "1900-01-01"],
})
propre = brut.copy()
propre["age"] = propre["age"].replace({-1: np.nan, 999: np.nan})
propre["revenu"] = pd.to_numeric(propre["revenu"].replace({"N/A": None, "": None, "inconnu": None}))
propre["inscription"] = pd.to_datetime(propre["inscription"]).replace(pd.Timestamp("1900-01-01"), pd.NaT)
print(propre)
print("\nValeurs manquantes :\n", propre.isna().sum())
```

## 3. Les trois mécanismes

| Mécanisme | Définition | Exemple | Conséquence |
|---|---|---|---|
| **MCAR** (*Missing Completely At Random*) | L'absence ne dépend de rien | des fiches perdues au hasard | supprimer les lignes ne biaise pas les résultats (on perd seulement de la précision) |
| **MAR** (*Missing At Random*) | L'absence dépend d'autres variables **observées** | les jeunes renseignent moins souvent leur revenu | on peut corriger en utilisant ces variables (imputation par groupe ou par modèle) |
| **MNAR** (*Missing Not At Random*) | L'absence dépend de la **valeur manquante elle-même** | les hauts revenus refusent de répondre | aucune méthode automatique ne corrige totalement le biais ; il faut le signaler |

On ne peut jamais prouver le mécanisme à partir des seules données, mais on peut l'**explorer** : comparer les lignes avec et sans valeur manquante sur les autres variables. Si elles diffèrent, l'hypothèse MCAR tombe.

```python-run
import numpy as np
import pandas as pd

rng = np.random.default_rng(1)
n = 3000
age = rng.integers(18, 70, n)
revenu = 4000 + 250 * (age - 18) + rng.normal(0, 3000, n)
manque = rng.random(n) < np.where(age < 30, 0.4, 0.1)          # les jeunes répondent moins : MAR
df = pd.DataFrame({"age": age, "revenu": np.where(manque, np.nan, revenu)})
print(df.groupby(df["revenu"].isna())["age"].mean().rename({False: "revenu présent", True: "revenu manquant"}))
print(f"\nRevenu moyen réel : {revenu.mean():.0f} | moyenne des valeurs présentes : {df['revenu'].mean():.0f}")
```

Les lignes sans revenu sont nettement plus jeunes : l'absence n'est pas aléatoire. La moyenne des seules valeurs présentes **surestime** le revenu moyen.

## 4. Supprimer ou imputer ?

| Stratégie | Quand l'utiliser | Risque |
|---|---|---|
| Supprimer les **lignes** (`dropna`) | peu de lignes concernées et mécanisme MCAR | biais si MAR/MNAR ; perte de données qui se cumule sur plusieurs colonnes |
| Supprimer la **colonne** | colonne majoritairement vide et peu utile | perte d'une information parfois précieuse |
| **Imputer** | dans la plupart des autres cas | réduire artificiellement la variabilité, créer de faux liens |
| Ajouter un **indicateur** « était manquant » | quand l'absence est elle-même informative | aucun, c'est souvent un excellent complément |

## 5. Les méthodes d'imputation

- **Constante** : `"non renseigné"` pour une catégorie, 0 quand l'absence signifie réellement zéro (aucun achat).
- **Moyenne / médiane / mode** : simples, mais elles écrasent la variance et affaiblissent les corrélations. La médiane résiste mieux aux valeurs extrêmes.
- **Par groupe** : la médiane du revenu **par tranche d'âge** utilise l'information disponible (adapté au MAR).
- **Temporelles** : report de la dernière valeur (`ffill`) ou **interpolation** pour des séries chronologiques.
- **Par modèle** : k plus proches voisins (`KNNImputer`), imputation itérative (`IterativeImputer`), qui prédisent la valeur manquante à partir des autres variables.

## 6. Les règles d'or

1. **Documenter** chaque décision (combien de valeurs, quelle méthode, pourquoi).
2. **Comparer** les distributions avant et après imputation.
3. En machine learning, **apprendre** les paramètres d'imputation (médianes, voisins) sur les **données d'entraînement uniquement**, puis les appliquer au test : sinon l'information du test fuit dans le modèle.
4. Ne jamais imputer la **variable cible**.

## À retenir

- Convertir d'abord les valeurs sentinelles en `NaN`.
- MCAR : absence au hasard ; MAR : liée à d'autres variables observées ; MNAR : liée à la valeur elle-même.
- Comparer les lignes avec et sans valeur manquante pour explorer le mécanisme.
- L'imputation simple réduit la variance ; l'imputation par groupe ou par modèle exploite les autres variables.
- Ajouter un indicateur de valeur manquante, documenter, et apprendre l'imputation sur l'entraînement seulement.
