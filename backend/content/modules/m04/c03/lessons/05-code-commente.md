---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Deux programmes complets, commentés ligne par ligne.

## Programme 1 : un détecteur robuste réutilisable

```python-run
import numpy as np
import pandas as pd


def detecter(serie, methode="robuste", seuil=3.5):
    x = serie.astype(float)
    if methode == "zscore":
        score = (x - x.mean()) / x.std()                     # sensible aux valeurs extrêmes
    elif methode == "robuste":
        mad = (x - x.median()).abs().median()                # médiane des écarts absolus
        score = (x - x.median()) / (1.4826 * mad)            # comparable à un z-score
    elif methode == "iqr":
        q1, q3 = x.quantile([0.25, 0.75])
        iqr = q3 - q1
        score = np.maximum((q1 - x) / iqr, (x - q3) / iqr)   # nombre d'IQR au-delà des quartiles
        seuil = 1.5
    else:
        raise ValueError(f"Méthode inconnue : {methode}")
    return pd.DataFrame({"valeur": x, "score": score.round(2), "anomalie": score.abs() > seuil})


consommation = pd.Series([310, 295, 330, 305, 2800, 320, 298, 0, 315, 325, 2650, 300],
                         index=pd.period_range("2024-01", periods=12, freq="M"), name="kWh")
for m in ["zscore", "robuste", "iqr"]:
    r = detecter(consommation, m)
    print(f"{m:<8} anomalies : {list(r.index[r['anomalie']].astype(str))}")
```

**Ce qu'il faut remarquer**

- Une seule fonction, trois méthodes : on peut comparer leurs résultats sur les mêmes données.
- Le z-score classique ne voit que les deux pics, et pas le relevé à 0 kWh (probable compteur bloqué) ; les méthodes robustes signalent les trois.
- La fonction renvoie le **score** et pas seulement un booléen : on peut trier les alertes et ajuster le seuil.

## Programme 2 : comparer Isolation Forest et LOF

```python-run
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.metrics import precision_score, recall_score
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(5)
dense = rng.normal([0, 0], 0.3, (400, 2))                     # un groupe très dense
diffus = rng.normal([5, 5], 1.5, (400, 2))                    # un groupe étalé
anomalies = np.array([[0.0, 1.6], [1.5, -0.2], [-1.4, 0.6], [12, 12], [-4, 9]])
X = StandardScaler().fit_transform(np.vstack([dense, diffus, anomalies]))   # mêmes échelles pour les distances
verite = np.r_[np.zeros(800), np.ones(5)].astype(bool)

detecteurs = {
    "Isolation Forest": IsolationForest(contamination=0.01, random_state=0).fit_predict(X),
    "LOF (20 voisins)": LocalOutlierFactor(n_neighbors=20, contamination=0.01).fit_predict(X),
}
for nom, pred in detecteurs.items():
    signale = pred == -1
    print(f"{nom:<17} précision {precision_score(verite, signale):.2f} | rappel {recall_score(verite, signale):.2f}")
```

**Ce qu'il faut remarquer**

- Les trois premières anomalies sont proches du groupe dense : elles seraient banales dans le groupe diffus. LOF, qui compare les **densités locales**, les repère mieux.
- La **précision** et le **rappel** se calculent comme pour un classifieur, puisque les vraies anomalies sont connues ici.
- On standardise les variables, car les deux méthodes reposent sur des distances ou des découpes sensibles aux échelles.
