---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Du mot au vecteur

Au chapitre 1, chaque mot était une colonne indépendante : « voiture » et « automobile » n'avaient rien en commun. Un **embedding** (plongement) représente chaque mot par un **vecteur dense** de quelques centaines de dimensions, appris de sorte que les mots de sens proche aient des vecteurs proches.

| | Représentation creuse (sac de mots) | Embedding |
|---|---|---|
| Dimension | Taille du vocabulaire (des dizaines de milliers) | 50 à 1 000 |
| Valeurs | Presque toutes nulles | Toutes non nulles |
| Synonymes | Orthogonaux | Proches |
| Appris | Non (simple comptage) | Oui, sur un grand corpus |

## 2. L'hypothèse distributionnelle

> « On reconnaît un mot à ses fréquentations. » (d'après J. R. Firth, 1957)

Deux mots qui apparaissent dans des **contextes semblables** ont des sens proches : « café » et « thé » sont tous deux précédés de « une tasse de » et suivis de « chaud ». Toutes les méthodes d'embedding exploitent cette idée :

- **méthodes de comptage** : construire la matrice de **co-occurrence** mots × contextes, la pondérer (PPMI) puis la réduire (SVD, ACP) ;
- **méthodes prédictives** : entraîner un petit réseau à prédire les mots du contexte ; les poids appris sont les embeddings (Word2Vec, 2013).

## 3. Word2Vec

Word2Vec existe en deux variantes :

- **CBOW** : prédire un mot à partir de la moyenne de ses voisins ;
- **skip-gram** : prédire chaque voisin à partir du mot central.

Pour chaque mot, on prend une **fenêtre** de contexte (par exemple 2 mots de chaque côté). Le modèle a deux matrices : $W$ (embeddings des mots centraux) et $C$ (embeddings des contextes). La probabilité que $c$ soit un contexte de $w$ est $\sigma(W_w \cdot C_c)$.

**Échantillonnage négatif** : calculer un softmax sur tout le vocabulaire coûterait trop cher. Pour chaque vraie paire (mot, contexte), on tire $k$ mots au hasard (les **négatifs**), et on entraîne une classification binaire :

$$\mathcal{L} = -\log \sigma(W_w \cdot C_c) - \sum_{n=1}^{k} \log \sigma(-W_w \cdot C_{n})$$

On rapproche le mot de ses vrais contextes et on l'éloigne des contextes tirés au hasard. Après quelques passes sur un grand corpus, $W$ contient les embeddings.

## 4. Mesurer la proximité

La **similarité cosinus** mesure l'angle entre deux vecteurs, indépendamment de leur norme :

$$\cos(u, v) = \frac{u \cdot v}{\|u\| \, \|v\|} \in [-1, 1]$$

- proche de 1 : même direction (sens proche) ;
- proche de 0 : sans rapport.

Si les vecteurs sont **normalisés** (norme 1), le cosinus est un simple produit scalaire : chercher les plus proches voisins d'un mot parmi des millions revient à un produit matrice-vecteur.

**Analogies** : les différences de vecteurs capturent des relations. Le célèbre exemple $\vec{roi} - \vec{homme} + \vec{femme} \approx \vec{reine}$ fonctionne parce que la direction « masculin → féminin » est à peu près constante. Ces analogies sont spectaculaires mais fragiles : ne les utilisez pas comme critère de qualité.

## 5. Des mots aux phrases

Pour représenter une phrase ou un document :

- **moyenne** des embeddings de ses mots (éventuellement pondérée par l'IDF) : simple, souvent une bonne référence ;
- **modèles d'embeddings de phrases** (Sentence-BERT, E5, modèles d'embedding des fournisseurs d'API) : des Transformers entraînés pour que deux textes de même sens aient des vecteurs proches. Ce sont eux qu'on utilise pour la **recherche sémantique** et le **RAG** (module 8).

Usages : recherche par le sens, détection de doublons, regroupement de textes, recommandation, variables d'entrée d'un classifieur.

## 6. Limites

- **Un vecteur par mot** : « avocat » (le fruit) et « avocat » (le métier) partagent le même vecteur. Les embeddings **contextuels** des Transformers (chapitre 4) résolvent ce problème.
- **Mots hors vocabulaire** : Word2Vec ignore les mots non vus ; **FastText** compose les vecteurs à partir de morceaux de mots.
- **Biais** : les embeddings reproduisent les associations du corpus, y compris les stéréotypes (métiers associés à un genre). Il faut les mesurer avant un usage sensible.
- **Domaine** : des embeddings appris sur des articles de presse connaissent mal le vocabulaire médical ou juridique.

## À retenir

- Embedding : vecteur dense appris ; sens proche ↔ vecteurs proches.
- Hypothèse distributionnelle ; Word2Vec skip-gram avec échantillonnage négatif.
- Similarité cosinus ; vecteurs normalisés → produit scalaire.
- Embeddings de phrases pour la recherche sémantique ; limites : polysémie, biais, domaine.
