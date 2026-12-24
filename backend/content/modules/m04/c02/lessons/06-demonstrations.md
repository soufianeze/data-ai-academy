---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Quatre démonstrations sur les effets des valeurs manquantes. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : les trois mécanismes et le biais de la moyenne

```python-run
import numpy as np

rng = np.random.default_rng(0)
n = 20_000
age = rng.uniform(18, 70, n)
revenu = 3000 + 200 * age + rng.normal(0, 2500, n)
mecanismes = {
    "MCAR": rng.random(n) < 0.3,
    "MAR (selon l'âge)": rng.random(n) < np.where(age < 35, 0.55, 0.15),
    "MNAR (selon le revenu)": rng.random(n) < np.where(revenu > np.median(revenu), 0.5, 0.1),
}
print(f"Revenu moyen réel : {revenu.mean():.0f}")
for nom, manque in mecanismes.items():
    print(f"{nom:<24} moyenne des valeurs présentes : {revenu[~manque].mean():.0f}")
```

Seul le mécanisme MCAR laisse la moyenne intacte. En MAR, on peut corriger avec l'âge ; en MNAR, les hauts revenus manquent et rien dans les données observées ne permet de le corriger complètement.

**Défi** : en MAR, calculez la moyenne des revenus imputés par la médiane **par tranche d'âge**. Le biais disparaît-il ?

## Démonstration 2 : l'imputation par la moyenne affaiblit les corrélations

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(1)
x = rng.normal(0, 1, 500)
y = 0.8 * x + rng.normal(0, 0.6, 500)
manque = rng.random(500) < 0.4
y_imp = np.where(manque, y[~manque].mean(), y)
plt.scatter(x[~manque], y[~manque], s=8, label="observé")
plt.scatter(x[manque], y_imp[manque], s=8, color="crimson", label="imputé par la moyenne")
plt.legend()
plt.show()
print(f"Corrélation réelle : {np.corrcoef(x, y)[0, 1]:.2f} | après imputation : {np.corrcoef(x, y_imp)[0, 1]:.2f}")
```

Les valeurs imputées forment une ligne horizontale : elles ne suivent pas la relation et la corrélation chute.

**Défi** : imputez `y` par la régression de `y` sur `x` (calculée sur les valeurs observées). Que devient la corrélation ? Pourquoi est-elle maintenant trop forte ?

## Démonstration 3 : interpoler un trou trop long

```python-run
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

t = pd.date_range("2025-01-01", periods=24 * 7, freq="h")
consommation = pd.Series(50 + 20 * np.sin(2 * np.pi * (t.hour - 8) / 24), index=t)
troue = consommation.copy()
troue["2025-01-03 06:00":"2025-01-04 18:00"] = np.nan
plt.plot(consommation, color="lightgrey", label="réel")
plt.plot(troue.interpolate(method="time"), label="interpolé")
plt.legend()
plt.xticks(rotation=30)
plt.show()
```

Sur un trou de 36 heures, l'interpolation linéaire efface le cycle jour / nuit. Pour un long trou dans une série saisonnière, on préfère s'appuyer sur la **même heure** des autres jours.

**Défi** : comblez le trou avec la moyenne de la même heure les autres jours (`groupby(index.hour).transform("mean")`).

## Démonstration 4 : l'imputation par voisins

```python-run
import numpy as np
import pandas as pd
from sklearn.impute import KNNImputer

appartements = pd.DataFrame({
    "surface": [45, 50, 48, 120, 115, 125, 47],
    "pieces": [2, 2, 2, 5, 4, 5, 2],
    "loyer": [3800, 4100, np.nan, 9800, 9200, np.nan, 3900],
})
rempli = KNNImputer(n_neighbors=2).fit_transform(appartements)
print(pd.DataFrame(rempli, columns=appartements.columns))
```

Chaque loyer manquant est remplacé par la moyenne des loyers des 2 appartements les plus **semblables** (surface et pièces) : un petit appartement reçoit un petit loyer, un grand un grand loyer.

**Défi** : multipliez la surface par 1 000 (passage en dm²). Le résultat change-t-il ? Que faudrait-il faire avant l'imputation ?
