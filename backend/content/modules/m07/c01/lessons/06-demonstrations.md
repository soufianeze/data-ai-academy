---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations exécutables : l'apport des bigrammes face à la négation, le choix du modèle selon la quantité de données, et la limite des représentations classiques face aux synonymes.

## Démonstration 1 : unigrammes ou bigrammes ?

Quand une négation **inverse** le sens d'un mot, positif ou négatif, la présence de « pas » ne suffit plus : « pas bon » est négatif, mais « pas mauvais » est positif.

```python-run
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline

rng = np.random.default_rng(1)
positifs = ["bon", "fiable", "solide", "rapide", "agréable"]
negatifs = ["mauvais", "fragile", "lent", "décevant", "bruyant"]
sujets = ["le produit", "la livraison", "le service", "le montage", "l'appareil", "le vendeur"]
textes, y = [], []
for _ in range(1500):
    mot_positif, negation = rng.random() < 0.5, rng.random() < 0.5
    adjectif = rng.choice(positifs if mot_positif else negatifs)
    textes.append(f"{rng.choice(sujets)} {'pas ' if negation else ''}{adjectif} {rng.choice(['vraiment', 'franchement', ''])}".strip())
    y.append(int(mot_positif != negation))                       # la négation inverse le sens
for nom, plage in [("unigrammes", (1, 1)), ("unigrammes + bigrammes", (1, 2))]:
    modele = make_pipeline(TfidfVectorizer(ngram_range=plage), LogisticRegression(max_iter=1000))
    print(f"{nom:<24} : exactitude {cross_val_score(modele, textes, y, cv=5).mean():.3f}")
```

Avec les seuls unigrammes, un modèle linéaire additionne l'effet de « pas » et celui de l'adjectif : il ne peut pas représenter l'inversion, et reste proche du hasard. Les bigrammes « pas bon », « pas mauvais » deviennent des variables à part entière et résolvent le problème.

**Défi** : intercalez un adverbe entre la négation et l'adjectif (« pas vraiment bon »). Que deviennent les bigrammes ? Essayez les trigrammes.

## Démonstration 2 : Bayes naïf ou régression logistique ?

```python-run
import numpy as np
from sklearn.datasets import make_classification
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline

rng = np.random.default_rng(2)
themes = {
    "facturation": ["facture", "prélèvement", "montant", "erreur", "tarif", "paiement", "avoir", "relance"],
    "technique": ["panne", "connexion", "box", "redémarrer", "lent", "coupure", "wifi", "débit"],
    "résiliation": ["résilier", "contrat", "préavis", "déménagement", "fin", "engagement", "partir", "clôturer"],
}
communs = ["bonjour", "merci", "depuis", "hier", "client", "votre", "mon", "compte", "svp", "rapidement", "problème", "toujours"]
classes = list(themes)


def generer(n):
    textes, y = [], []
    for _ in range(n):
        c = rng.choice(len(classes))
        mots = [rng.choice(themes[classes[c]])] + list(rng.choice(communs, 6))
        if rng.random() < 0.5:
            mots.append(rng.choice(themes[classes[(c + 1) % 3]]))                     # un mot d'un autre thème
        rng.shuffle(mots)
        textes.append(" ".join(mots))
        y.append(c if rng.random() > 0.1 else rng.choice(len(classes)))              # 10 % d'étiquettes au hasard
    return textes, np.array(y)


X_test, y_test = generer(2000)
for n in [20, 60, 200, 1000]:
    X_tr, y_tr = generer(n)
    resultats = []
    for modele in (MultinomialNB(), LogisticRegression(max_iter=1000)):
        p = make_pipeline(TfidfVectorizer(), modele).fit(X_tr, y_tr)
        resultats.append((p.predict(X_test) == y_test).mean())
    print(f"{n:>5} exemples : Bayes naïf {resultats[0]:.3f} | régression logistique {resultats[1]:.3f}")
```

Ici, les deux modèles font jeu égal à chaque taille : la **quantité de données** compte bien plus que le choix du modèle, puisque passer de 60 à 1 000 exemples fait gagner près de 40 points. Sur des textes réels, le Bayes naïf, qui estime simplement des fréquences de mots par classe, est parfois meilleur avec très peu d'exemples. Les deux s'entraînent en une fraction de seconde : testez toujours les deux.

**Défi** : remplacez `TfidfVectorizer` par `CountVectorizer` pour le Bayes naïf, dont le modèle suppose des comptes. Le résultat change-t-il ?

## Démonstration 3 : la limite des synonymes

```python-run
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

entrainement = ["voiture en panne", "voiture ne démarre plus", "voiture très fiable", "voiture parfaite",
                "panne moteur voiture", "voiture excellente", "voiture cassée encore", "voiture impeccable"]
etiquettes = [0, 0, 1, 1, 0, 1, 0, 1]
modele = make_pipeline(TfidfVectorizer(), LogisticRegression()).fit(entrainement, etiquettes)

for avis in ["voiture impeccable", "automobile impeccable", "véhicule sans défaut", "bagnole qui tombe en rade"]:
    connus = [m for m in avis.split() if m in modele.named_steps["tfidfvectorizer"].vocabulary_]
    proba = modele.predict_proba([avis])[0, 1]
    print(f"{avis:<28} mots connus : {connus!s:<28} probabilité positive {proba:.2f}")
```

Le modèle ne connaît que les mots vus à l'entraînement. « véhicule sans défaut » ne contient **aucun** mot connu, et « bagnole qui tombe en rade » seulement « en » : le modèle répond presque au hasard (environ 0,5). « automobile impeccable » n'est reconnu que grâce à « impeccable ». Les **embeddings** (chapitre 3) et les modèles pré-entraînés (chapitres 4 et 5) savent que « voiture », « automobile » et « véhicule » sont proches.

**Défi** : combien d'avis d'entraînement faudrait-il pour couvrir toutes les façons de dire qu'une voiture est en panne ? Pourquoi est-ce un argument en faveur des modèles pré-entraînés ?
