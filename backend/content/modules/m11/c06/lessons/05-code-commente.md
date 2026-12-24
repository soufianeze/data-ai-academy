---
title: Code source commenté ligne par ligne
kind: code
duration: 20
---

Les briques d'une supervision : un journal structuré, un histogramme de latences comme ceux de Prometheus, le budget d'erreur et l'indice de stabilité. On les applique à une heure de trafic pendant laquelle la base de données a un problème de dix minutes.

```python-run
# Une boîte à outils de supervision : journaux structurés, métriques, objectifs de service (SLO) et mesure de la dérive.
import json
import math
import numpy as np
import pandas as pd

CHAMPS_INTERDITS = {"email", "telephone", "mot_de_passe", "jeton"}


class Journal:
    """Des journaux structurés : une ligne JSON par événement, reliée à sa requête, sans donnée personnelle."""

    def __init__(self):
        self.lignes = []

    def ecrire(self, niveau, evenement, t, **champs):
        propres = {k: ("***" if k in CHAMPS_INTERDITS else v) for k, v in champs.items()}
        self.lignes.append(json.dumps({"t": t, "niveau": niveau, "evenement": evenement, **propres}, ensure_ascii=False))

    def chercher(self, **criteres):
        evenements = [json.loads(l) for l in self.lignes]
        return [e for e in evenements if all(e.get(k) == v for k, v in criteres.items())]


class Histogramme:
    """Comme un histogramme Prometheus : des compteurs par seau, dont on déduit un centile approché."""

    def __init__(self, bornes=(25, 50, 100, 200, 400, 800, 1600)):
        self.bornes, self.seaux, self.total = bornes, [0] * (len(bornes) + 1), 0

    def observer(self, valeur):
        self.seaux[int(np.searchsorted(self.bornes, valeur))] += 1
        self.total += 1

    def centile(self, q):
        if self.total == 0:
            return None
        rang, cumul = q * self.total, 0
        for i, n in enumerate(self.seaux):
            if n and cumul + n >= rang:
                if i == len(self.bornes):
                    return float(self.bornes[-1])                          # au-delà du dernier seau : on ne sait pas mieux
                bas = self.bornes[i - 1] if i else 0
                return round(bas + (self.bornes[i] - bas) * (rang - cumul) / n, 1)   # interpolation dans le seau
            cumul += n


def budget_erreur(requetes, erreurs, objectif=0.995):
    """Part du budget d'erreur déjà consommée : 1.0 = tout le droit à l'erreur de la période est épuisé."""
    return erreurs / (requetes * (1 - objectif))


def psi(reference, actuel, n_seaux=10):
    """Indice de stabilité de population : < 0,10 stable, 0,10 à 0,25 à surveiller, > 0,25 dérive nette."""
    bornes = np.unique(np.quantile(reference, np.linspace(0, 1, n_seaux + 1))[1:-1])
    p = np.bincount(np.searchsorted(bornes, reference, side="right"), minlength=len(bornes) + 1) / len(reference)
    q = np.bincount(np.searchsorted(bornes, actuel, side="right"), minlength=len(bornes) + 1) / len(actuel)
    p, q = np.clip(p, 1e-4, None), np.clip(q, 1e-4, None)
    return float(np.sum((q - p) * np.log(q / p)))


def niveau_derive(valeur):
    return "stable" if valeur < 0.10 else "à surveiller" if valeur < 0.25 else "dérive"


# ---------------------------------------------------------------------------- une heure de trafic, avec un incident de dix minutes
rng = np.random.default_rng(116)
journal, minutes = Journal(), []
for minute in range(60):
    incident = 30 <= minute < 40                                           # la base ralentit puis échoue parfois
    n = int(rng.poisson(200))
    latences = rng.lognormal(math.log(70 if not incident else 260), 0.45, n)
    codes = np.where(rng.uniform(size=n) < (0.002 if not incident else 0.08), 500, 200)
    histogramme = Histogramme()
    for i, (ms, code) in enumerate(zip(latences, codes)):
        histogramme.observer(ms)
        if code == 500:                                                    # on journalise les erreurs, pas chaque succès
            journal.ecrire("error", "prediction_echouee", t=minute, requete=f"{minute:02d}-{i:03d}", cause="delai_base",
                           duree_ms=round(float(ms)), email="client@example.org")
    minutes.append({"minute": minute, "requetes": n, "erreurs": int((codes == 500).sum()),
                    "p50": histogramme.centile(0.50), "p95": histogramme.centile(0.95)})
m = pd.DataFrame(minutes)

print("minutes 28 à 33 :")
print(m.iloc[28:34].to_string(index=False))
total, erreurs = int(m.requetes.sum()), int(m.erreurs.sum())
print(f"sur l'heure : {total} requêtes, {erreurs} erreurs ({erreurs / total:.2%}), budget d'erreur consommé : {budget_erreur(total, erreurs):.0%}")
print("latence moyenne des p50 :", round(m.p50.mean()), "ms ; pire p95 :", m.p95.max(), "ms")

exemple = journal.chercher(evenement="prediction_echouee", t=31)[0]
print("une ligne de journal :", exemple)
print("erreurs retrouvées pour la minute 31 :", len(journal.chercher(t=31)), "| cause la plus fréquente :",
      pd.Series([e["cause"] for e in journal.chercher(niveau="error")]).value_counts().index[0])
```

## Lecture guidée

1. **`Journal.ecrire`** produit une ligne JSON par événement et remplace les champs sensibles par `***`. L'adresse du client est passée par erreur : elle n'atteint pas le journal. C'est un filet de sécurité ; mieux vaut ne pas la passer du tout.
2. **On journalise les erreurs, pas chaque succès** : les succès sont comptés dans les métriques, bien moins chères.
3. **`Histogramme`** ne garde pas les latences, seulement des compteurs par seau. Le centile est **approché** par interpolation : sa précision dépend des bornes choisies.
4. **Le p50 et le p95** sautent dès la minute 30 : la médiane quadruple, le p95 approche 700 ms. Le ralentissement touche tout le monde, pas seulement quelques requêtes.
5. **Le budget d'erreur** : dix minutes d'incident donnent 1,47 % d'erreurs sur l'heure, près de trois fois ce que permet un objectif de 99,5 %.
6. **Retrouver la cause** : les métriques disent *quand*, le journal filtré sur `t=31` dit *quoi* (`delai_base`).
