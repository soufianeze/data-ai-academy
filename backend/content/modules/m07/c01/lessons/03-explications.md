---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Un nettoyage de texte complet

```python-run
import re
import unicodedata

MOTS_VIDES = {"le", "la", "les", "un", "une", "des", "de", "du", "et", "a", "au", "aux", "en", "est",
              "pour", "par", "sur", "que", "qui", "je", "vous", "il", "elle", "nous", "mon", "ma", "mes", "ce", "cette"}
NEGATIONS = {"ne", "pas", "plus", "jamais", "sans", "aucun", "rien"}      # à garder


def sans_accents(texte):
    return "".join(c for c in unicodedata.normalize("NFD", texte) if unicodedata.category(c) != "Mn")


def nettoyer(texte, garder_accents=False):
    texte = texte.lower()
    texte = re.sub(r"https?://\S+|www\.\S+", " <url> ", texte)            # adresses web
    texte = re.sub(r"\S+@\S+\.\w+", " <courriel> ", texte)                # adresses électroniques
    texte = re.sub(r"\d+([.,]\d+)?", " <nombre> ", texte)                 # nombres
    if not garder_accents:
        texte = sans_accents(texte)
    texte = re.sub(r"[^\w<>']+", " ", texte)                               # ponctuation
    texte = texte.replace("'", " ")                                       # « l'article » → « l article »
    mots = [m for m in texte.split() if m not in MOTS_VIDES and len(m) > 1 or m in NEGATIONS]
    return mots


avis = "Commande n°48213 reçue en 2 jours !!! Mais l'article n'est PAS conforme... voir https://exemple.fr/sav ou ecrire à sav@exemple.fr"
print(nettoyer(avis))
print(nettoyer(avis, garder_accents=True))
```

Le texte devient une liste de mots normalisés. Les nombres, URL et courriels sont remplacés par des jetons génériques : leur valeur exacte importe peu pour classer l'avis, mais leur présence peut compter. La négation « pas » est conservée ; « n » (de « n'est ») disparaît car trop court : c'est un défaut de ce nettoyage simple, que l'on corrigerait en ajoutant « n » aux négations.

## Une racinisation miniature

```python-run
SUFFIXES = ["issements", "issement", "ations", "ation", "ements", "ement", "euses", "euse", "eurs", "eur",
            "ables", "able", "ions", "ion", "ees", "ee", "es", "er", "ez", "e", "s"]


def raciner(mot):
    for s in SUFFIXES:                                         # le suffixe le plus long d'abord
        if mot.endswith(s) and len(mot) - len(s) >= 3:
            return mot[:-len(s)]
    return mot


for mot in ["livraison", "livraisons", "livrer", "livree", "remboursement", "rembourser", "rembourse", "conforme"]:
    print(f"{mot:>14} → {raciner(mot)}")
```

« rembourser », « remboursement » et « rembourse » se ramènent à la même racine ; en revanche « livraison » et « livrer » restent distincts. Les vrais raciniseurs (Snowball, dans NLTK) ont des règles bien plus complètes. La lemmatisation, elle, utilise un dictionnaire et l'analyse grammaticale :

```python
import spacy                         # pip install spacy && python -m spacy download fr_core_news_sm

nlp = spacy.load("fr_core_news_sm")
for jeton in nlp("Les colis étaient abîmés et les livreurs ne répondaient pas."):
    print(jeton.text, "→", jeton.lemma_, jeton.pos_)
# étaient → être AUX, abîmés → abîmer VERB, livreurs → livreur NOUN, répondaient → répondre VERB…
```

## Sac de mots et TF-IDF pas à pas

```python-run
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer

documents = ["livraison rapide produit conforme",
             "livraison en retard produit abime",
             "produit conforme service client rapide",
             "remboursement demande produit abime"]
compteur = CountVectorizer()
comptes = compteur.fit_transform(documents)
print(pd.DataFrame(comptes.toarray(), columns=compteur.get_feature_names_out()).to_string())

tfidf = TfidfVectorizer()
poids = tfidf.fit_transform(documents)
print("\nIDF :", {m: round(float(v), 2) for m, v in zip(tfidf.get_feature_names_out(), tfidf.idf_)})
print("Document 4 :", {m: round(float(v), 2) for m, v in zip(tfidf.get_feature_names_out(), poids.toarray()[3]) if v > 0})
print(f"Matrice creuse : {poids.nnz} valeurs non nulles sur {poids.shape[0] * poids.shape[1]}")
```

« produit » apparaît dans les quatre documents : son IDF est minimal (1,0) et son poids dans le document 4 est le plus faible. « remboursement », présent dans un seul document, a l'IDF maximal et pèse le plus lourd, à égalité avec « demande », lui aussi unique. Sur un vrai corpus de milliers de documents et des dizaines de milliers de mots, plus de 99 % des valeurs sont nulles : d'où le stockage creux.

## Les n-grammes et la négation

```python-run
from sklearn.feature_extraction.text import CountVectorizer

avis = ["pas bon du tout", "bon produit", "vraiment pas mal", "pas du tout satisfait"]
for plage in [(1, 1), (1, 2)]:
    v = CountVectorizer(ngram_range=plage)
    v.fit(avis)
    print(plage, "→", len(v.vocabulary_), "variables :", sorted(v.vocabulary_)[:12])
```

Avec les bigrammes, « pas bon » et « pas mal » deviennent des variables distinctes : le modèle peut apprendre que l'une est négative et l'autre positive. Le prix est un vocabulaire beaucoup plus grand ; on le limite avec `min_df` (fréquence minimale) et `max_features`.
