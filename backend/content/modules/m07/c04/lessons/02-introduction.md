---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Un modèle de langage

Un **modèle de langage** attribue une probabilité à une suite de jetons. Par la règle de la chaîne :

$$P(x_1, \dots, x_n) = \prod_{t=1}^{n} P(x_t \mid x_1, \dots, x_{t-1})$$

Il suffit donc de savoir prédire **le jeton suivant** connaissant les précédents. Les modèles n-grammes estiment cette probabilité par comptage sur les $n-1$ derniers jetons ; GPT la calcule avec un réseau de neurones qui regarde **tout** le contexte.

## 2. L'architecture GPT

Un GPT (*Generative Pre-trained Transformer*) est un **décodeur** Transformer :

1. **Embeddings** : chaque jeton devient un vecteur de dimension $d$ (768 pour GPT-2 small), auquel on ajoute un embedding de **position**.
2. **Une pile de $L$ blocs** (12 pour GPT-2 small, 80 pour un modèle de 70 milliards de paramètres), chacun composé de :
   - une **auto-attention multi-têtes causale** : chaque position ne peut regarder que les positions précédentes ;
   - un **réseau feed-forward** (deux couches, dimension intermédiaire $4d$) ;
   - des **normalisations** et des **connexions résiduelles** autour de chaque sous-couche.
3. **La tête de langage** : une projection de dimension $d$ vers la taille du vocabulaire, suivie d'un softmax qui donne la distribution du jeton suivant.

Le **masque causal** est ce qui fait d'un Transformer un modèle génératif : on met $-\infty$ dans les scores d'attention au-dessus de la diagonale, de sorte que la position $t$ ne voie jamais $t+1$. Pendant l'entraînement, on prédit ainsi **tous les jetons suivants d'une séquence en parallèle**.

## 3. Trois familles

| Famille | Exemple | Attention | Pré-entraînement | Usage typique |
|---|---|---|---|---|
| Encodeur | BERT, CamemBERT | Bidirectionnelle | Mots masqués (MLM) | Classification, extraction, embeddings |
| Décodeur | GPT, Llama, Mistral, Claude | Causale | Jeton suivant | Génération, assistants |
| Encodeur-décodeur | T5, BART | Les deux, plus attention croisée | Débruitage | Traduction, résumé |

Les grands modèles de langage actuels sont presque tous des **décodeurs** : un seul objectif simple (prédire le jeton suivant) passe très bien à l'échelle de milliers de milliards de jetons.

## 4. Du pré-entraînement à l'assistant

1. **Pré-entraînement** : prédire le jeton suivant sur un immense corpus. Le modèle obtenu complète du texte, mais ne suit pas d'instructions.
2. **Ajustement supervisé** (*instruction tuning*) : des exemples de demandes et de bonnes réponses.
3. **Alignement sur les préférences** (RLHF, DPO…) : apprendre, à partir de comparaisons entre réponses, ce qui est utile, honnête et sans danger.

## 5. La génération autorégressive

Pour générer, on répète :

1. calculer la distribution du jeton suivant à partir du contexte ;
2. **choisir** un jeton dans cette distribution ;
3. l'ajouter au contexte, et recommencer jusqu'à un jeton de fin ou une longueur maximale.

Chaque nouveau jeton demande un passage dans tout le réseau. Le **cache KV** évite de tout recalculer : les clés et valeurs d'attention des jetons déjà traités sont gardées en mémoire, et seul le nouveau jeton est calculé. C'est pourquoi la **génération** (sortie) est plus lente et plus chère que la **lecture** du prompt (entrée), traitée en parallèle.

## 6. Choisir le jeton suivant

| Stratégie | Principe | Effet |
|---|---|---|
| Glouton (*greedy*) | Le jeton le plus probable | Déterministe, souvent répétitif |
| **Température** $T$ | Softmax des logits divisés par $T$ | $T<1$ : plus conservateur ; $T>1$ : plus varié, plus d'erreurs |
| **Top-k** | Tirer parmi les $k$ jetons les plus probables | Coupe la longue traîne des jetons absurdes |
| **Top-p** (*nucleus*) | Tirer parmi le plus petit ensemble de jetons dont la probabilité cumulée atteint $p$ | S'adapte : peu de candidats quand le modèle est sûr, beaucoup sinon |
| Recherche en faisceau | Garder les $b$ meilleures séquences partielles | Utile en traduction, peu pour le dialogue |

Réglages courants : température 0 (ou très basse) pour l'extraction et le code ; 0,7 à 1 avec top-p 0,9 à 0,95 pour la rédaction créative.

## 7. Mesurer un modèle : la perplexité

La **perplexité** sur un texte de test est l'exponentielle de la perte moyenne :

$$\text{PPL} = \exp\left(-\frac{1}{n}\sum_{t=1}^{n} \log P(x_t \mid x_{<t})\right)$$

Elle s'interprète comme le nombre de choix « équivalents » entre lesquels le modèle hésite à chaque jeton : plus elle est basse, mieux le modèle prédit le texte. Elle ne se compare qu'entre modèles de **même tokenizer**.

## 8. Ordres de grandeur

Pour un GPT de $L$ blocs et de dimension $d$, chaque bloc compte environ $12 d^2$ paramètres ($4d^2$ pour l'attention, $8d^2$ pour le feed-forward). GPT-2 small : $12 \times 12 \times 768^2 \approx 85$ millions, plus 39 millions pour les embeddings, soit 124 millions. En précision 16 bits, chaque paramètre occupe 2 octets : un modèle de 7 milliards de paramètres demande 14 Go rien que pour ses poids.

## À retenir

- GPT = décodeur Transformer à attention causale, entraîné à prédire le jeton suivant.
- Génération autorégressive, accélérée par le cache KV.
- Température, top-k, top-p règlent le compromis entre fiabilité et diversité.
- Perplexité = exp(perte moyenne), comparable à tokenizer égal.
