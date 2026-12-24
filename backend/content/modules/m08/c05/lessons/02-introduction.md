---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Deux familles de recherche

| | Mots-clés (BM25) | Sémantique (embeddings) |
|---|---|---|
| Principe | Mots communs entre question et passage, pondérés par leur rareté | Proximité de sens entre vecteurs |
| Forces | Noms propres, codes, références (« article L1234-5 », « erreur E042 »), termes rares | Synonymes, reformulations, autres langues |
| Faiblesses | Ignore les synonymes (« voiture » ≠ « véhicule ») | Peut manquer un identifiant exact, confond des sujets voisins |
| Coût | Très faible, index inversé | Modèle d'embeddings, index vectoriel |

Elles se **complètent** : c'est l'idée de la recherche hybride.

## 2. BM25

BM25 est le score de référence de la recherche par mots-clés (Elasticsearch, OpenSearch, Lucene). Pour une question $q$ et un document $d$ :

$$\text{BM25}(q, d) = \sum_{t \in q} \text{IDF}(t) \cdot \frac{f(t, d)\,(k_1 + 1)}{f(t, d) + k_1 \left(1 - b + b\,\frac{|d|}{\text{longueur moyenne}}\right)}$$

- $f(t, d)$ : nombre d'occurrences du terme dans le document ;
- $\text{IDF}(t) = \ln\left(1 + \frac{N - n_t + 0{,}5}{n_t + 0{,}5}\right)$ : un terme rare pèse plus ;
- $k_1$ (souvent 1,2 à 2) : **saturation** ; la dixième occurrence d'un mot rapporte bien moins que la première ;
- $b$ (souvent 0,75) : **normalisation par la longueur** ; un long document n'est pas avantagé parce qu'il contient plus de mots.

## 3. La recherche hybride

On lance les deux recherches et on **fusionne** leurs listes :

- **RRF** (*Reciprocal Rank Fusion*) : chaque document reçoit $\sum_{\text{listes}} \frac{1}{k + \text{rang}}$, avec $k = 60$ en général. On n'utilise que les **rangs** : pas besoin que les scores soient comparables. Simple et robuste.
- **Combinaison pondérée** : on normalise les scores de chaque liste (par exemple min-max) et on calcule $\alpha \cdot s_{\text{sémantique}} + (1 - \alpha) \cdot s_{\text{BM25}}$. Plus fin, mais $\alpha$ se règle sur un jeu d'évaluation.

## 4. Le reranking

Un modèle d'embeddings encode question et passage **séparément** (*bi-encoder*) : rapide, car les passages sont encodés à l'avance, mais la comparaison est grossière. Un **cross-encoder** lit question et passage **ensemble** et produit un score de pertinence : beaucoup plus précis, mais il faut l'exécuter pour chaque couple, à chaque question.

D'où l'architecture en entonnoir :

```text
corpus (100 000 passages) ─► recherche hybride : top 50 ─► reranker : top 5 ─► LLM
```

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("BAAI/bge-reranker-v2-m3")
candidats = ["Le télétravail est possible deux jours par semaine.", "Le télétravail est interdit pendant la période d'essai."]
scores = reranker.predict([("Puis-je télétravailler pendant ma période d'essai ?", c) for c in candidats])
```

Des rerankers sont aussi proposés par API, et un LLM peut servir de reranker (en lui demandant de noter la pertinence), plus lentement.

## 5. Régler les nombres de documents

| Paramètre | Trop petit | Trop grand |
|---|---|---|
| Candidats de chaque recherche | Le bon passage n'entre pas dans l'entonnoir | Fusion plus lente, peu d'effet |
| Candidats du reranker | Le reranker ne peut pas récupérer ce qu'il ne voit pas | Latence et coût du reranker |
| Passages fournis au LLM | Information manquante | Coût, dilution, réponses moins précises |

Règle pratique : le **rappel** se règle en amont (assez de candidats), la **précision** en aval (reranker, puis peu de passages au LLM).

## 6. Mesurer

- **Rappel@k** : le bon passage est-il parmi les $k$ premiers ?
- **MRR** : moyenne de $1/\text{rang}$ du premier bon passage.
- **nDCG@k** : tient compte de plusieurs passages pertinents et de leur position, avec un gain divisé par $\log_2(\text{rang} + 1)$.

## À retenir

- BM25 pour les mots exacts et les identifiants, embeddings pour le sens : les deux se complètent.
- RRF fusionne des listes par leurs rangs, sans calibrer les scores.
- Bi-encoder pour chercher vite, cross-encoder pour reclasser précisément quelques dizaines de candidats.
- Rappel en amont, précision en aval ; tout se règle sur un jeu d'évaluation.
