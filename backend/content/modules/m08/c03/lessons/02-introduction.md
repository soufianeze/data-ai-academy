---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Du texte aux vecteurs

Un **modèle d'embeddings** transforme un texte en un vecteur de quelques centaines à quelques milliers de dimensions, tel que deux textes de sens proche donnent des vecteurs proches. On encode chaque passage une fois, à l'indexation, puis chaque question à la volée, **avec le même modèle**.

```python
from sentence_transformers import SentenceTransformer

modele = SentenceTransformer("intfloat/multilingual-e5-base")
vecteurs = modele.encode(["passage: Le télétravail est possible deux jours par semaine.",
                          "passage: Les repas d'affaires sont plafonnés à 35 euros."], normalize_embeddings=True)
question = modele.encode(["query: Combien de jours de télétravail ?"], normalize_embeddings=True)
print(vecteurs.shape, (vecteurs @ question.T).ravel())
```

Certains modèles attendent un **préfixe** différent pour les questions et les passages (ici `query:` et `passage:`) : l'oublier dégrade nettement la recherche. Les fournisseurs d'API proposent aussi des modèles d'embeddings.

## 2. Mesurer la proximité

| Mesure | Formule | Remarque |
|---|---|---|
| Cosinus | $\frac{u \cdot v}{\lVert u\rVert \lVert v\rVert}$ | Ne dépend que de l'angle |
| Produit scalaire | $u \cdot v$ | Égal au cosinus si les vecteurs sont **normalisés** |
| Distance euclidienne | $\lVert u - v\rVert$ | Sur des vecteurs normalisés, $\lVert u-v\rVert^2 = 2 - 2\cos$ : même classement |

En pratique on **normalise** les vecteurs, puis on utilise le produit scalaire, le plus rapide à calculer.

## 3. Recherche exacte et passage à l'échelle

La recherche **exacte** (*flat*, ou force brute) compare la question à tous les vecteurs : un produit matrice-vecteur. Pour 100 000 vecteurs de dimension 768, c'est rapide. Pour 100 millions, c'est trop lent et trop gourmand en mémoire (300 Go en float32). On utilise alors un index **approximatif** (ANN, *approximate nearest neighbors*), qui accepte de rater quelques voisins pour aller beaucoup plus vite.

## 4. Les index approximatifs

- **IVF** (*inverted file*) : on regroupe les vecteurs en $n_{listes}$ clusters avec k-means. À la recherche, on ne parcourt que les $n_{probe}$ clusters dont le centre est le plus proche de la question. Plus $n_{probe}$ est grand, meilleur est le rappel, et plus la recherche est lente.
- **HNSW** (*Hierarchical Navigable Small World*) : un graphe où chaque vecteur est relié à ses voisins, sur plusieurs niveaux de plus en plus clairsemés. La recherche descend les niveaux en suivant les voisins les plus proches. Très bon compromis vitesse-rappel, utilisé par défaut par la plupart des bases vectorielles ; il consomme plus de mémoire.
- **Quantification** : on compresse les vecteurs (float32 vers int8, ou quantification par produit, PQ, qui code chaque morceau du vecteur par l'indice d'un centre). La mémoire est divisée par 4 à 30, au prix d'un peu de précision ; on peut **réordonner** les meilleurs candidats avec les vecteurs exacts.

## 5. Les bases vectorielles

| Outil | Nature | Usage typique |
|---|---|---|
| **FAISS** | Bibliothèque (Meta) | Index en mémoire, très performant, sans métadonnées ni serveur |
| **ChromaDB** | Base embarquée ou serveur | Prototypes et applications moyennes, métadonnées, persistance, simple |
| pgvector | Extension PostgreSQL | Quand les données sont déjà dans PostgreSQL : SQL, transactions, filtres |
| Qdrant, Weaviate, Milvus | Serveurs dédiés | Gros volumes, filtres riches, réplication |
| Elasticsearch, OpenSearch | Moteurs de recherche | Recherche hybride texte et vecteurs |

Une base vectorielle ajoute à l'index : le stockage des **documents** et des **métadonnées**, les **filtres**, la **persistance**, les mises à jour et suppressions, et souvent la **réplication**.

## 6. Filtrer avec des métadonnées

Les métadonnées (source, date, langue, service, niveau de confidentialité) permettent de restreindre la recherche : « seulement les procédures en vigueur », « seulement les documents que cet utilisateur a le droit de lire ».

- **Préfiltrage** : on filtre d'abord, puis on cherche parmi les vecteurs restants. Résultat juste, mais un index approximatif peut mal fonctionner sur un sous-ensemble très réduit.
- **Post-filtrage** : on cherche les $k$ plus proches, puis on filtre. Rapide, mais il peut rester **moins de $k$ résultats**, voire aucun, si le filtre est sélectif. On demande alors plus de candidats que nécessaire.

Les **droits d'accès** doivent toujours être appliqués par un filtre côté serveur, jamais confiés au LLM.

## À retenir

- Même modèle d'embeddings pour les passages et les questions ; vecteurs normalisés, produit scalaire.
- Recherche exacte jusqu'à quelques centaines de milliers de vecteurs, index approximatif au-delà.
- IVF : $n_{probe}$ règle le compromis rappel-vitesse ; HNSW : graphe, excellent compromis ; quantification : moins de mémoire.
- FAISS est une bibliothèque d'index ; ChromaDB, pgvector, Qdrant sont des bases avec métadonnées et persistance.
- Préfiltrage ou post-filtrage : attention aux filtres sélectifs. Droits d'accès : toujours par filtre.
