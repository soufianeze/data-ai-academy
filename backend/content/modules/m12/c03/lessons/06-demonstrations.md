---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : de l'erreur à la décision

On regarde où le modèle se trompe, puis ce que donnerait chaque règle de préparation des vélos.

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


# ---------------------------------------------------------------------------- où le modèle se trompe-t-il, et que vaut une marge ?
donnees = table_demande()
train, test = couper(donnees)
modele = MODELES["Poisson"]().fit(train[VARIABLES], train.locations)
test = test.assign(prevu=modele.predict(test[VARIABLES]))
test["erreur"] = (test.locations - test.prevu).abs()

print("erreur moyenne par agence :", test.groupby("nom").erreur.mean().round(2).to_dict())
print("week-end / semaine        :", test.groupby("week_end").erreur.mean().round(2).to_dict())
print("biais (réel - prévu)      :", round(float((test.locations - test.prevu).mean()), 2))

print("\ncombien de vélos préparer ?   ruptures   vélos inutilisés par jour")
for marge in (0, 2, 4, 6):
    stock = np.ceil(test.prevu + marge)
    print(f"  prévision + {marge}               {(test.locations > stock).mean():6.0%}      {np.maximum(stock - test.locations, 0).mean():6.1f}")
stock = test.il_y_a_7_jours
print(f"  comme la semaine passée     {(test.locations > stock).mean():6.0%}      {np.maximum(stock - test.locations, 0).mean():6.1f}")
```

- L'erreur est plus forte le week-end et dans les grandes agences : normal, les volumes y sont plus élevés.
- Le biais de 0,98 dit que le modèle prévoit un peu trop bas en août. À surveiller : une dérive commence souvent ainsi.
- Préparer exactement la prévision laisse 46 % de ruptures, plus que la méthode actuelle ! Un bon modèle **mal utilisé** dégrade le service. Avec deux vélos de marge, on passe à 21 % en immobilisant moins de vélos qu'aujourd'hui.

## Démonstration 2 : mesurer l'assistant et régler son seuil

Douze questions : neuf ont une réponse dans les procédures, trois sont hors sujet.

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


# ---------------------------------------------------------------------------- mesurer l'assistant et régler son seuil
JEU = [("Combien coûte un retour en retard ?", "retard", "5 euros"), ("Le responsable peut-il annuler les frais de retard ?", "retard", "une fois par an"),
       ("Quand la caution est-elle libérée ?", "caution", "48 heures"), ("Quel est le montant de la caution ?", "caution", "200 euros"),
       ("Combien facturer une roue voilée ?", "dommage", "45 euros"), ("Que faire si le client a cassé le vélo ?", "dommage", "fiche dommage"),
       ("Le client s'est fait voler son vélo, quel document ?", "vol", "plainte"), ("Jusqu'à quelle heure demander un transfert ?", "transfert", "16 heures"),
       ("Le casque est-il obligatoire pour un enfant ?", "enfant", "12 ans"),
       ("Quel est le salaire du directeur ?", None, ""), ("Vendez-vous des trottinettes ?", None, ""), ("Quel temps fera-t-il demain ?", None, "")]

for seuil in (0.0, 0.15, 0.25, 0.40, 0.60):
    a = Assistant(PROCEDURES, seuil)
    reponses = [(a.repondre(q), source, attendu) for q, source, attendu in JEU]
    dedans = [(r, s, x) for r, s, x in reponses if s]
    justes = sum(r["source"] == s and x in r["reponse"] for r, s, x in dedans)
    refus = sum(r["source"] is None for r, s, _ in reponses if s is None)
    print(f"seuil {seuil:.2f} : {justes}/{len(dedans)} réponses justes, {refus}/3 refus corrects")

a = Assistant(PROCEDURES)
rappel = sum(any(p[1] == s and x in p[3] for p in a.chercher(q, 3)) for q, s, x in JEU if s)
print(f"\nla bonne phrase est dans les 3 premières : {rappel}/9")
for q, s, x in JEU:
    r = a.repondre(q)
    if (s is None) != (r["source"] is None) or (s and x not in r["reponse"]):
        print("à revoir :", q, "→", r["reponse"])
```

- Sans seuil, l'assistant répond à tout, y compris au salaire du directeur. Trop haut, le seuil lui fait refuser de vraies questions. Entre les deux, une plage large donne le même résultat : signe d'un réglage solide.
- La question du vélo « cassé » échoue : le mot n'existe pas dans les procédures. Mais la bonne phrase est bien parmi les **trois premières** : en transmettant trois passages à un modèle de langage, il pourrait la choisir.
- Le seuil a été réglé et mesuré sur les mêmes douze questions : dans votre projet, gardez-en une partie de côté.
