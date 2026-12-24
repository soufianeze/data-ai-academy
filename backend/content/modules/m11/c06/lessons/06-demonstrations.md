---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : alerter au bon moment

Trois heures de trafic avec trois pics isolés d'une minute et un véritable incident de trente minutes. On compare une alerte par seuil simple à une alerte sur la vitesse de consommation du budget d'erreur, vérifiée sur deux fenêtres (30 et 5 minutes).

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


# ---------------------------------------------------------------------------- alerter au bon moment : seuil naïf ou budget d'erreur
rng = np.random.default_rng(7)
taux = np.full(180, 0.002)                                                 # trois heures, minute par minute
taux[[25, 61, 97]] = 0.05                                                  # trois pics isolés d'une minute
taux[120:150] = 0.03                                                       # un vrai incident de trente minutes
requetes = rng.poisson(200, 180)
erreurs = rng.binomial(requetes, taux)

def alertes_naives(seuil=0.02):                                            # une alerte dès qu'une minute dépasse le seuil
    return [t for t in range(180) if erreurs[t] / requetes[t] > seuil]

def vitesse(t, fenetre):                                                   # combien de fois trop vite consomme-t-on le budget ?
    a = max(0, t - fenetre + 1)
    return budget_erreur(requetes[a:t + 1].sum(), erreurs[a:t + 1].sum())

def alertes_budget(seuil=4):                                               # une fenêtre longue (important) ET une courte (toujours en cours)
    return [t for t in range(30, 180) if vitesse(t, 30) > seuil / 2 and vitesse(t, 5) > seuil]

def episodes(minutes):                                                     # regrouper les minutes voisines en une seule notification
    debuts = [t for i, t in enumerate(minutes) if i == 0 or t - minutes[i - 1] > 10]
    return debuts

naives, budget = alertes_naives(), alertes_budget()
print("seuil naïf     : notifications aux minutes", episodes(naives))
print("budget d'erreur : notifications aux minutes", episodes(budget), "— incident réel : 120 à 149")
```

- Le seuil naïf réveille l'astreinte quatre fois, dont trois pour rien. Au bout de quelques nuits, plus personne ne lit les alertes.
- L'alerte sur budget ne se déclenche que pour l'incident, avec **six minutes de retard**. C'est le compromis : moins de bruit contre un peu de délai. Pour une panne totale, on ajoute une alerte plus rapide avec un seuil bien plus haut.

## Démonstration 2 : deux dérives très différentes

Un modèle de panier moyen est suivi pendant dix semaines. À partir de la semaine 4, la clientèle rajeunit (dérive des données). À partir de la semaine 8, les prix augmentent (dérive du concept).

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


# ---------------------------------------------------------------------------- dérive des données et dérive du concept
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error

rng = np.random.default_rng(42)

def semaine(s, n=800):
    """Semaines 0 à 3 : stables. 4 à 7 : la clientèle rajeunit (données). 8 et après : les prix changent (concept)."""
    anciennete = rng.uniform(1, 120, n) if s < 4 else rng.uniform(1, 45, n)
    visites = rng.poisson(6, n)
    panier = 40 + 0.3 * anciennete + 4 * visites + (25 if s >= 8 else 0) + rng.normal(0, 4, n)
    return pd.DataFrame({"anciennete": anciennete, "visites": visites}), panier

X_ref, y_ref = semaine(0, 3000)
modele = GradientBoostingRegressor(random_state=0).fit(X_ref, y_ref)
print(f"{'semaine':>7} {'PSI ancienneté':>15} {'PSI visites':>12} {'PSI prédictions':>16} {'MAE':>6}   lecture")
for s in range(1, 11):
    X, y = semaine(s)
    pred = modele.predict(X)
    d = {c: psi(X_ref[c], X[c]) for c in X}
    dp, mae = psi(modele.predict(X_ref), pred), mean_absolute_error(y, pred)
    lecture = "le modèle se trompe : réentraîner" if mae > 6 else "entrées décalées, modèle encore juste" if max(d.values()) > 0.25 else "stable"
    print(f"{s:>7} {d['anciennete']:>15.2f} {d['visites']:>12.2f} {dp:>16.2f} {mae:>6.1f}   {lecture}")
```

- **Semaines 4 à 7** : le PSI de l'ancienneté explose, mais l'erreur ne bouge pas. Le modèle connaissait déjà ces clients récents. Réentraîner n'apporterait rien d'urgent.
- **Semaine 8** : aucune variable d'entrée ne change, le PSI ne dit rien de nouveau, et pourtant l'erreur est multipliée par sept. Seule la comparaison avec la réalité révèle une dérive du concept.
- Conclusion : surveiller les entrées alerte tôt mais ne suffit pas ; il faut organiser le retour des **étiquettes réelles**, même tardives.
