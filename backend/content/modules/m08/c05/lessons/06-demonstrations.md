---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations : combien de candidats confier au reranker, fusion pondérée ou RRF, et le calcul du nDCG quand plusieurs passages sont pertinents.

## Démonstration 1 : combien de candidats pour le reranker ?

On simule 2 000 questions : le rang du bon passage dans la liste hybride suit une loi décroissante (souvent en tête, parfois loin). Le reranker remet le bon passage dans les 5 premiers dans 97 % des cas **s'il le voit**, et coûte 12 ms par candidat.

```python-run
import numpy as np

rng = np.random.default_rng(31)
rang_hybride = np.minimum(rng.geometric(0.18, 2000), 500)
reranker_reussit = rng.random(2000) < 0.97

print("candidats | bon passage transmis | rappel@5 final | latence du reranker")
for n in [5, 10, 20, 50, 100, 200]:
    transmis = rang_hybride <= n
    rappel = (transmis & reranker_reussit).mean()
    print(f"{n:>9} | {transmis.mean():>20.0%} | {rappel:>14.0%} | {n * 12:>15} ms")
print(f"Sans reranker, rappel@5 = {(rang_hybride <= 5).mean():.0%}")
```

Le rappel final ne peut pas dépasser la part de questions dont le bon passage est **transmis** au reranker. Passer de 5 à 20 candidats change tout ; au-delà de 50, on paie surtout de la latence. Le bon nombre se lit sur cette courbe, mesurée sur votre jeu d'évaluation, avec votre budget de latence.

**Défi** : avec un budget de 400 ms pour le reranker, quel nombre de candidats choisiriez-vous ?

## Démonstration 2 : fusion pondérée ou RRF ?

```python-run
import numpy as np

rng = np.random.default_rng(2)
n_questions, n_docs = 400, 200
lexicale = rng.random(n_questions) < 0.5                       # la moitié des questions favorise les mots-clés
bon = rng.integers(0, n_docs, n_questions)


def classement(scores):
    return np.argsort(-scores, kind="stable")


resultats = {"BM25 seul": [], "sémantique seule": [], "RRF": []}
alphas = [0.0, 0.2, 0.4, 0.5, 0.6, 0.8, 1.0]
resultats.update({f"pondérée α = {a}": [] for a in alphas[1:-1]})
for q in range(n_questions):
    s_bm25 = rng.gamma(2.0, 2.0, n_docs)                         # BM25 : scores de 0 à ~15
    s_sem = rng.normal(0.3, 0.1, n_docs)                         # cosinus : scores serrés autour de 0,3
    s_bm25[bon[q]] += 12 if lexicale[q] else 2
    s_sem[bon[q]] += 0.08 if lexicale[q] else 0.35
    r1, r2 = classement(s_bm25), classement(s_sem)
    rang = lambda c: int(np.where(c == bon[q])[0][0]) + 1
    resultats["BM25 seul"].append(rang(r1))
    resultats["sémantique seule"].append(rang(r2))
    rrf = np.zeros(n_docs)
    rrf[r1] += 1 / (60 + np.arange(1, n_docs + 1))
    rrf[r2] += 1 / (60 + np.arange(1, n_docs + 1))
    resultats["RRF"].append(rang(classement(rrf)))
    minmax = lambda s: (s - s.min()) / (s.max() - s.min())
    for a in alphas[1:-1]:
        resultats[f"pondérée α = {a}"].append(rang(classement(a * minmax(s_sem) + (1 - a) * minmax(s_bm25))))

for nom, rangs in resultats.items():
    rangs = np.array(rangs)
    print(f"{nom:<20} : rappel@5 = {(rangs <= 5).mean():.0%}, MRR = {np.mean(1 / rangs):.3f}")
```

Les deux recherches produisent des scores d'échelles très différentes : les additionner tels quels n'aurait aucun sens, d'où la normalisation min-max avant la combinaison pondérée. Dans cette simulation, chaque méthode n'apporte presque aucun signal sur la moitié des questions qui ne lui conviennent pas : **RRF**, qui ne voit que les rangs, fait à peine mieux que chaque méthode seule (53 %). La combinaison pondérée exploite l'**écart** des scores, qui signale une méthode très sûre d'elle : bien réglée (α = 0,6), elle atteint 83 %, mais mal réglée (α = 0,2), elle retombe à 56 %. Le bon $\alpha$ se cherche sur un jeu d'évaluation et change avec le corpus et les modèles ; RRF reste le point de départ sans réglage, à battre ensuite par une fusion pondérée mesurée.

## Démonstration 3 : le nDCG

```python-run
import numpy as np


def ndcg(pertinences, jugements, k):
    remises = 1 / np.log2(np.arange(2, k + 2))
    gains = np.array(pertinences[:k], dtype=float)
    dcg = float((gains * remises[:len(gains)]).sum())
    ideal = np.array(sorted(jugements, reverse=True)[:k], dtype=float)      # le meilleur ordre possible dans tout le corpus
    idcg = float((ideal * remises[:len(ideal)]).sum())
    return dcg / idcg if idcg else 0.0


jugements = [2, 1, 1]          # dans le corpus : un passage qui répond (2) et deux passages utiles (1)
# pertinence de chaque résultat, dans l'ordre renvoyé : 2 = répond à la question, 1 = utile, 0 = hors sujet
for nom, liste in {"parfait": [2, 1, 1, 0, 0], "bonne réponse en 3e": [1, 0, 2, 1, 0],
                   "bonne réponse absente": [1, 1, 0, 0, 0], "rien d'utile": [0, 0, 0, 0, 0]}.items():
    print(f"{nom:<22} : nDCG@5 = {ndcg(liste, jugements, 5):.3f}")
```

Le nDCG récompense les résultats pertinents **et** bien placés, avec des degrés de pertinence. Il vaut 1 pour l'ordre idéal, calculé à partir de **tous** les passages jugés pertinents du corpus : une liste qui oublie le passage qui répond est pénalisée, même si ce qu'elle renvoie est bien ordonné. Il est plus informatif que le rappel quand plusieurs passages contribuent à la réponse, ce qui est fréquent en RAG.
