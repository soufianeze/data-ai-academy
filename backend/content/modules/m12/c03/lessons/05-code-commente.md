---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Les deux briques d'intelligence de Pédalia : la prévision de demande, comparée à deux références, et l'assistant qui répond à partir des procédures.

```python-run
# Pédalia, étape 3 : le modèle de demande et l'assistant documentaire.
import math
import random
import re
from datetime import date, timedelta

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import PoissonRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

AGENCES = {1: ("Gare", "centre", 1.5), 2: ("Mairie", "centre", 1.1), 3: ("Plage", "littoral", 1.3), 4: ("Campus", "nord", 1.0), 5: ("Parc", "nord", 0.8)}
DEBUT = date(2026, 3, 2)


def table_demande(jours=168, graine=7):
    """La table du chapitre 2 : une ligne par agence et par jour, avec des variables connues au moment de prévoir."""
    r, lignes = random.Random(graine), []
    for i in range(jours):
        jour, temperature, pluie = DEBUT + timedelta(days=i), 11 + 9 * math.sin(i / 40) + r.gauss(0, 2.5), max(0.0, r.gauss(-1.5, 4))
        for a, (nom, zone, taille) in AGENCES.items():
            mu = 14 * taille * (1.6 if jour.weekday() >= 5 else 1) * (1 + 0.035 * (temperature - 12)) * (0.6 if pluie > 2 else 1)
            mu *= 1.3 if zone == "littoral" and jour.weekday() >= 5 else 1
            lignes.append({"agence_id": a, "nom": nom, "littoral": int(zone == "littoral"), "jour": jour.isoformat(), "jour_semaine": jour.weekday(),
                           "week_end": int(jour.weekday() >= 5), "temperature": round(temperature, 1), "pluie": int(pluie > 2), "locations": max(0, round(r.gauss(mu, 1.6)))})
    d = pd.DataFrame(lignes).sort_values(["agence_id", "jour"])
    g = d.groupby("agence_id").locations
    d["il_y_a_7_jours"] = g.shift(7)
    d["moyenne_7j"] = g.transform(lambda s: s.shift(1).rolling(7).mean())
    d["moyenne_28j"] = g.transform(lambda s: s.shift(1).rolling(28).mean())
    return d.dropna().sort_values(["jour", "agence_id"]).reset_index(drop=True)


VARIABLES = ["littoral", "week_end", "jour_semaine", "temperature", "pluie", "il_y_a_7_jours", "moyenne_7j", "moyenne_28j"]


def couper(d, jours_test=28):                                              # le test est la fin de la période, jamais un tirage au hasard
    limite = sorted(d.jour.unique())[-jours_test]
    return d[d.jour < limite], d[d.jour >= limite]


def mae(reel, prevu):
    return float(np.abs(np.asarray(reel, float) - np.asarray(prevu, float)).mean())


MODELES = {
    "Poisson": lambda: make_pipeline(StandardScaler(), PoissonRegressor(alpha=0.01, max_iter=500)),
    "Arbres boostés": lambda: HistGradientBoostingRegressor(loss="poisson", max_iter=120, learning_rate=0.06, max_leaf_nodes=8, random_state=0),
}

# ---------------------------------------------------------------------------- l'assistant documentaire
PROCEDURES = {
    "retard": "Retour en retard. Un vélo rendu avec plus de 30 minutes de retard est facturé 5 euros par heure entamée. Le responsable d'agence peut annuler ces frais une fois par an et par client.",
    "caution": "Caution. Une caution de 200 euros est bloquée sur la carte au départ. Elle est libérée sous 48 heures après le retour du vélo.",
    "dommage": "Vélo endommagé. Photographiez le vélo devant le client, remplissez la fiche dommage et retirez le vélo de la flotte. Une roue voilée est facturée 45 euros.",
    "vol": "Vol de vélo. Le client fournit un dépôt de plainte sous 48 heures. Sans plainte, la caution est encaissée en totalité.",
    "transfert": "Transfert entre agences. Un transfert se demande avant 16 heures pour le lendemain. Le camion transporte 12 vélos au maximum. Toute demande est validée par l'équipe logistique.",
    "enfant": "Location pour un enfant. Le casque est obligatoire avant 12 ans et prêté gratuitement. Un adulte signe le contrat.",
}
VIDES = "le la les un une des du de d l et ou en au aux a est sont se sa son ce cette par pour avec sans sur sous que qui quel quelle quels quelles combien comment je il elle on nous vous ne pas plus y si mon ma mes faut dois peut".split()


def racines(texte):
    mots = re.findall(r"[a-zà-ÿœ]+|\d+", texte.lower())
    return [re.sub(r"(ements?|ées?|és?|ers?|es|s|e)$", "", m) if len(m) > 4 else m for m in mots if m not in VIDES]


class Assistant:
    """Cherche les phrases utiles, répond en citant sa source, et refuse quand rien ne correspond."""

    def __init__(self, documents, seuil=0.25):
        self.seuil = seuil
        self.passages = [(cle, t.split(". ")[0], p.strip().rstrip(".") + ".") for cle, t in documents.items() for p in t.split(". ")[1:]]
        self.vecteurs = TfidfVectorizer(analyzer=racines, sublinear_tf=True)
        self.index = self.vecteurs.fit_transform([f"{titre} {titre} {phrase}" for _, titre, phrase in self.passages])

    def chercher(self, question, k=3):
        scores = (self.index @ self.vecteurs.transform([question]).T).toarray().ravel()
        return [(float(scores[i]), *self.passages[i]) for i in np.argsort(-scores, kind="stable")[:k]]

    def repondre(self, question):
        trouves = [p for p in self.chercher(question) if p[0] >= self.seuil]
        if not trouves:
            return {"reponse": "Je ne trouve pas cette information dans les procédures.", "source": None}
        return {"reponse": trouves[0][3], "source": trouves[0][1]}


# ---------------------------------------------------------------------------- le modèle contre les références
donnees = table_demande()
train, test = couper(donnees)
print(f"{len(train)} lignes d'entraînement, {len(test)} de test (du {test.jour.min()} au {test.jour.max()})")
print(f"  {'même jour, semaine passée':<27} MAE {mae(test.locations, test.il_y_a_7_jours):.2f}")
print(f"  {'moyenne des 7 jours':<27} MAE {mae(test.locations, test.moyenne_7j):.2f}")
for nom, fabrique in MODELES.items():
    modele = fabrique().fit(train[VARIABLES], train.locations)
    print(f"  {nom:<27} MAE {mae(test.locations, modele.predict(test[VARIABLES])):.2f}")

# ---------------------------------------------------------------------------- l'assistant
assistant = Assistant(PROCEDURES)
print()
for q in ["Combien coûte un retour en retard ?", "Quand la caution est-elle libérée ?", "Combien de vélos dans le camion ?", "Quel est le salaire du directeur ?"]:
    r = assistant.repondre(q)
    print(f"{q}\n   → {r['reponse']} [{r['source']}]")
```

## Lecture guidée

1. **`table_demande`** reprend la table du chapitre 2. Chaque variable historique passe par `shift(1)` ou `shift(7)` : elle s'arrête à la veille.
2. **`couper`** réserve les 28 derniers jours. Aucune ligne de test n'est antérieure à une ligne d'entraînement.
3. **Deux modèles, deux références.** Le modèle de Poisson obtient 2,21 vélos d'erreur contre 4,59 pour « la semaine passée ». Les arbres boostés, plus complexes, ne font pas mieux ici : on garde le plus simple.
4. **`racines`** retire les mots vides et coupe quelques terminaisons, pour rapprocher « libérée » et « libérer ». C'est rudimentaire, mais rapide et explicable.
5. **`Assistant`** indexe chaque phrase avec le titre de sa procédure : « Elle est libérée sous 48 heures » serait introuvable sans le mot « caution ».
6. **Le seuil** sépare une réponse d'un refus : la question sur le salaire ne ressemble à aucune procédure, l'assistant le dit.
