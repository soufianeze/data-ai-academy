---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un classifieur d'avis clients complet : génération d'un corpus, pipeline TF-IDF + régression logistique, validation croisée, interprétation des coefficients et analyse des erreurs.

```python-run
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline

rng = np.random.default_rng(0)
positifs = ["livraison rapide", "produit conforme", "très bonne qualité", "service client réactif", "je recommande",
            "emballage soigné", "pas mal du tout", "rien à redire", "prix correct", "parfait"]
negatifs = ["livraison en retard", "produit abîmé", "pas conforme", "service client injoignable", "je ne recommande pas",
            "emballage déchiré", "pas du tout satisfait", "remboursement refusé", "trop cher", "colis perdu"]
neutres = ["commande passée lundi", "reçu hier", "pour mon fils", "deuxième achat", "taille standard", "couleur bleue"]


def generer_avis(n):
    textes, etiquettes = [], []
    for _ in range(n):
        positif = rng.random() < 0.6
        principal, autre = (positifs, negatifs) if positif else (negatifs, positifs)
        morceaux = list(rng.choice(principal, rng.integers(1, 3), replace=False))
        if rng.random() < 0.3:
            morceaux.append(rng.choice(autre))                       # un avis nuancé
        morceaux += list(rng.choice(neutres, rng.integers(0, 2)))
        rng.shuffle(morceaux)
        textes.append(", ".join(morceaux).capitalize() + ".")
        etiquettes.append("positif" if positif != (rng.random() < 0.05) else "négatif")   # 5 % d'erreurs d'étiquetage
    return pd.DataFrame({"avis": textes, "sentiment": etiquettes})


corpus = generer_avis(2000)
print(corpus.head(4).to_string(index=False))

X_tr, X_te, y_tr, y_te = train_test_split(corpus["avis"], corpus["sentiment"], test_size=0.25,
                                          random_state=0, stratify=corpus["sentiment"])
modele = make_pipeline(
    TfidfVectorizer(lowercase=True, strip_accents="unicode", ngram_range=(1, 2), min_df=2),   # 1. représentation
    LogisticRegression(max_iter=1000),                                                       # 2. classifieur
)
scores = cross_val_score(modele, X_tr, y_tr, cv=5, scoring="f1_macro")                       # 3. validation croisée
print(f"\nF1 macro en validation croisée : {scores.mean():.3f} ± {scores.std():.3f}")
modele.fit(X_tr, y_tr)
print(classification_report(y_te, modele.predict(X_te), digits=3))

vectoriseur, classifieur = modele.named_steps["tfidfvectorizer"], modele.named_steps["logisticregression"]
termes, coefs = vectoriseur.get_feature_names_out(), classifieur.coef_[0]                    # 4. interprétation
ordre = np.argsort(coefs)
print("Vers « négatif » :", list(termes[ordre[:8]]))
print("Vers « positif » :", list(termes[ordre[-8:]]))

erreurs = X_te[modele.predict(X_te) != y_te]                                                 # 5. erreurs
print(f"\n{len(erreurs)} erreurs sur {len(X_te)}, par exemple :")
for texte in erreurs.head(3):
    print(" -", texte, "| vrai :", y_te[X_te == texte].iloc[0])
```

**Ce qu'il faut remarquer**

- `TfidfVectorizer` fait lui-même la mise en minuscules, le retrait des accents (`strip_accents="unicode"`) et la segmentation ; `min_df=2` écarte les termes vus une seule fois.
- Le **pipeline** garantit que le vocabulaire et les IDF sont appris sur les plis d'entraînement seulement pendant la validation croisée.
- Avec deux classes, `coef_[0]` donne le poids de chaque terme vers la **deuxième** classe (`classes_[1]`, ici « positif », par ordre alphabétique).
- Des bigrammes comme « pas conforme » ou « produit abime » figurent parmi les termes les plus négatifs : la négation est en partie captée. Mais « pas » seul pousse aussi vers le négatif, ce qui pénalise l'avis positif « pas mal du tout ».
- Sur les 60 erreurs, environ la moitié provient des 5 % d'étiquettes volontairement fausses, que nul modèle ne peut corriger ; les autres concernent surtout des avis nuancés, qui mêlent un élément positif et un élément négatif. Lire les erreurs reste la meilleure façon d'améliorer un modèle de texte.
