---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. D'où vient l'attention ?

En traduction automatique, les premiers modèles séquence-vers-séquence compressaient toute la phrase source dans **un seul vecteur** (l'état final d'un RNN) avant de générer la traduction. Pour les phrases longues, ce goulet d'étranglement perdait de l'information. En 2014, l'**attention** a permis au décodeur de **regarder toutes les positions** de la phrase source à chaque mot généré, en pondérant les plus pertinentes.

En 2017, l'article *Attention Is All You Need* a proposé le **Transformer** : plus aucune récurrence, uniquement de l'attention. Résultat : toute la séquence est traitée **en parallèle**, l'entraînement sur GPU devient massif, et chaque mot peut accéder directement à n'importe quel autre, quelle que soit la distance.

## 2. L'attention par produit scalaire

Chaque élément de la séquence (un **jeton**, *token*) est représenté par un vecteur. On en tire trois projections apprises :

- une **requête** $q$ : ce que je cherche ;
- une **clé** $k$ : ce que je contiens, pour être trouvé ;
- une **valeur** $v$ : l'information que je transmets.

Pour une séquence, on empile ces vecteurs dans les matrices $Q$, $K$, $V$ :

$$\text{Attention}(Q, K, V) = \text{softmax}\!\left(\frac{Q K^\top}{\sqrt{d_k}}\right) V$$

1. $Q K^\top$ : la **similarité** entre chaque requête et chaque clé (une matrice $n \times n$) ;
2. division par $\sqrt{d_k}$ : sans elle, les produits scalaires grandissent avec la dimension et le softmax devient trop « pointu » (gradients quasi nuls) ;
3. softmax par ligne : des **poids d'attention** positifs dont la somme vaut 1 ;
4. multiplication par $V$ : chaque sortie est une **moyenne pondérée des valeurs**.

Dans l'**auto-attention** (*self-attention*), $Q$, $K$ et $V$ viennent de la même séquence : chaque mot se construit une représentation **contextuelle** à partir des autres. Dans « la banque du fleuve » et « la banque a fermé mon compte », le mot « banque » obtient deux représentations différentes.

## 3. Multi-têtes et position

- **Multi-têtes** : on calcule $h$ attentions en parallèle avec des projections différentes (par exemple 12 têtes de dimension 64 pour un modèle de dimension 768), puis on concatène. Chaque tête peut se spécialiser : syntaxe, coréférence, proximité.
- **Encodage de position** : l'attention ne connaît pas l'ordre (permuter les mots permute simplement les sorties). On ajoute donc aux vecteurs une information de position : sinusoïdes de fréquences variées (article d'origine), positions apprises (BERT, GPT-2), ou rotations des requêtes et clés (**RoPE**, la plupart des LLM récents).

## 4. Le bloc Transformer

Un bloc enchaîne :

1. **auto-attention multi-têtes** + connexion résiduelle + normalisation (*LayerNorm*) ;
2. **réseau position par position** (*feed-forward*) : deux couches denses appliquées à chaque jeton séparément, souvent 4 fois plus larges que le modèle, + connexion résiduelle + normalisation.

On empile $N$ blocs identiques (12 pour BERT-base, 96 pour GPT-3). Les connexions résiduelles du chapitre 4 sont ce qui rend cet empilement entraînable.

## 5. Trois familles

| Famille | Attention | Pré-entraînement | Usages | Exemples |
|---|---|---|---|---|
| **Encodeur** | Bidirectionnelle : chaque jeton voit tous les autres | Deviner des mots masqués | Classification, extraction, recherche sémantique | BERT, RoBERTa, CamemBERT |
| **Décodeur** | **Causale** : chaque jeton ne voit que les précédents | Prédire le jeton suivant | Génération de texte, assistants, code | GPT, Llama, Mistral, Claude |
| **Encodeur-décodeur** | Encodeur bidirectionnel + décodeur causal qui regarde l'encodeur (attention croisée) | Reconstituer des passages | Traduction, résumé | T5, BART |

Le **masque causal** met à $-\infty$ les scores des positions futures avant le softmax : leur poids devient nul. C'est ce qui permet d'entraîner un modèle génératif sur toutes les positions d'un texte à la fois, sans tricher.

## 6. Coût et ordres de grandeur

- L'attention calcule une matrice $n \times n$ : sa mémoire et son calcul croissent **avec le carré** de la longueur du contexte. Doubler le contexte quadruple le coût de l'attention. Des variantes (attention éparse, *FlashAttention*, fenêtres glissantes) réduisent ce coût en pratique.
- Un modèle de dimension $d$ à $N$ blocs a environ $12 \, N d^2$ paramètres (hors embeddings) : BERT-base ($N = 12$, $d = 768$) en compte environ 85 millions dans ses blocs, 110 millions au total.
- À la génération, chaque nouveau jeton demande un passage dans tout le réseau ; on garde en mémoire les clés et valeurs déjà calculées (**cache KV**) pour ne pas tout recalculer.

## 7. Au-delà du texte

Le Transformer s'applique à toute donnée découpable en jetons : morceaux d'image (**Vision Transformer**), sons, séries temporelles, molécules, actions d'un agent. C'est l'architecture commune des modèles dits « de fondation ».

## À retenir

- Attention : softmax($QK^\top/\sqrt{d_k}$)$V$, une moyenne des valeurs pondérée par la similarité requête-clé.
- Multi-têtes, encodage de position, bloc = attention + réseau position par position, avec résiduels et normalisation.
- Encodeur (BERT, comprendre), décodeur causal (GPT, générer), encodeur-décodeur (T5, transformer un texte).
- Coût quadratique en la longueur du contexte ; environ $12 N d^2$ paramètres.
