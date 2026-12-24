---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## BM25 en quelques lignes

```python-run
import math
import re
from collections import Counter

passages = [
    "Erreur E042 : le badge n'est pas reconnu par le lecteur du parking.",
    "Pour réinitialiser votre mot de passe, utilisez le portail en libre-service.",
    "Le véhicule de service se réserve dans l'outil de réservation au moins deux jours avant.",
    "Erreur E017 : l'imprimante du deuxième étage n'a plus de toner.",
    "Le badge perdu doit être signalé à l'accueil, qui en fournit un nouveau sous 48 heures.",
    "Les ordinateurs portables sont renouvelés tous les quatre ans par le service informatique.",
]


def mots(texte):
    return re.findall(r"\w+", texte.lower())


class BM25:
    def __init__(self, documents, k1=1.5, b=0.75):
        self.docs = [Counter(mots(d)) for d in documents]
        self.longueurs = [sum(d.values()) for d in self.docs]
        self.moyenne = sum(self.longueurs) / len(self.docs)
        n = len(self.docs)
        presence = Counter(t for d in self.docs for t in d)
        self.idf = {t: math.log(1 + (n - nt + 0.5) / (nt + 0.5)) for t, nt in presence.items()}
        self.k1, self.b = k1, b

    def score(self, question, i):
        d, total = self.docs[i], 0.0
        for t in mots(question):
            if t in d:
                f = d[t]
                total += self.idf[t] * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * self.longueurs[i] / self.moyenne))
        return total

    def chercher(self, question, k=3):
        scores = [(round(self.score(question, i), 2), i) for i in range(len(self.docs))]
        return sorted(scores, reverse=True)[:k]


bm25 = BM25(passages)
for q in ["erreur E042", "j'ai perdu mon badge", "réserver une voiture de service"]:
    print(f"{q:<32} → {bm25.chercher(q)}")
```

BM25 retrouve immédiatement le code d'erreur exact et la question sur le badge perdu (les mots « badge » et « perdu » sont présents). Mais « voiture » n'apparaît dans aucun passage, et « réserver » n'est pas « réserve » : le bon passage n'arrive en tête que de justesse (1,59 contre 1,47), grâce aux mots « de » et « service », tandis que le passage sur le mot de passe le talonne pour la même raison. C'est la limite de la recherche lexicale : elle ignore les synonymes.

## Saturation et longueur

```python-run
import math

def terme_bm25(f, longueur, moyenne, k1=1.5, b=0.75, idf=1.0):
    return idf * f * (k1 + 1) / (f + k1 * (1 - b + b * longueur / moyenne))

print("occurrences →", [round(terme_bm25(f, 20, 20), 2) for f in [1, 2, 3, 5, 10, 50]])
print("longueur    →", [round(terme_bm25(1, L, 20), 2) for L in [10, 20, 40, 80, 160]])
```

La contribution d'un mot **sature** : passer de 1 à 2 occurrences rapporte beaucoup, de 10 à 50 presque rien (la limite est $k_1 + 1 = 2{,}5$). Et à nombre d'occurrences égal, un document **long** reçoit moins qu'un document court : il contient le mot « par hasard » plus facilement. TF-IDF classique n'a ni saturation ni normalisation par la longueur aussi fines.

## La fusion par les rangs (RRF)

```python-run
def rrf(listes, k=60):
    scores = {}
    for liste in listes:
        for rang, doc in enumerate(liste, start=1):
            scores[doc] = scores.get(doc, 0) + 1 / (k + rang)
    return sorted(scores, key=scores.get, reverse=True)


mots_cles = ["badge-perdu", "badge-parking", "accueil", "ordinateurs"]
semantique = ["vehicule", "badge-perdu", "accueil", "reinitialiser"]
print("Fusion RRF :", rrf([mots_cles, semantique]))
```

« badge-perdu », bien classé par les deux méthodes, passe en tête. « accueil », troisième des deux listes, devance « vehicule », premier d'une seule : RRF récompense l'**accord** entre les méthodes, tout en gardant dans la liste ce qu'une seule a trouvé. RRF ne regarde que les **rangs** : peu importe que BM25 produise des scores de 0 à 15 et la similarité cosinus de 0 à 1. La constante $k = 60$ atténue l'écart entre les premiers rangs, ce qui rend la fusion robuste.

## Le pipeline réel

```python
from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder, SentenceTransformer

bm25 = BM25Okapi([p.lower().split() for p in passages])
encodeur = SentenceTransformer("intfloat/multilingual-e5-base")
vecteurs = encodeur.encode([f"passage: {p}" for p in passages], normalize_embeddings=True)
reranker = CrossEncoder("BAAI/bge-reranker-v2-m3")


def rechercher(question, n_candidats=50, k=5):
    lexical = bm25.get_scores(question.lower().split()).argsort()[::-1][:n_candidats]
    semantique = (vecteurs @ encodeur.encode(f"query: {question}", normalize_embeddings=True)).argsort()[::-1][:n_candidats]
    candidats = rrf([lexical.tolist(), semantique.tolist()])[:n_candidats]
    scores = reranker.predict([(question, passages[i]) for i in candidats])
    return [candidats[i] for i in scores.argsort()[::-1][:k]]
```
