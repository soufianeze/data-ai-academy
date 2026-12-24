---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Les données séquentielles

Dans une phrase, une série de températures ou un enregistrement audio, **l'ordre porte l'information** : « le chien mord l'homme » n'a pas le sens de « l'homme mord le chien ». Un réseau dense qui reçoit tous les éléments à la fois ne gère ni l'ordre naturellement, ni les séquences de longueur variable.

| Configuration | Entrée → sortie | Exemple |
|---|---|---|
| Plusieurs-vers-un | séquence → une valeur | Sentiment d'un avis, prévision du lendemain |
| Un-vers-plusieurs | une valeur → séquence | Légende d'une image |
| Plusieurs-vers-plusieurs (aligné) | une sortie par pas | Étiquetage de chaque mot |
| Séquence-vers-séquence | séquence → autre séquence | Traduction, résumé, prévision sur 24 h |

## 2. Le réseau récurrent

Un RNN lit la séquence **un élément à la fois** et met à jour un **état caché** $h_t$, sa mémoire :

$$h_t = \tanh(W_x x_t + W_h h_{t-1} + b)$$

- Les **mêmes poids** $W_x$, $W_h$, $b$ sont utilisés à chaque pas : c'est le partage des poids **dans le temps** (comme la convolution partage ses poids dans l'espace).
- L'état final $h_T$ résume la séquence ; une couche dense le transforme en prédiction. On peut aussi produire une sortie à chaque pas.
- Le réseau gère des séquences de **n'importe quelle longueur**.

**Déroulement** : on visualise le RNN comme un réseau très profond, avec une couche par pas de temps, toutes partageant les mêmes poids.

## 3. La rétropropagation dans le temps

Pour entraîner un RNN, on déroule la séquence puis on applique la rétropropagation à ce réseau déroulé : c'est la **BPTT** (*backpropagation through time*). Le gradient qui remonte du pas $T$ au pas $t$ est multiplié $T - t$ fois par $W_h^\top$ et par les dérivées de tanh :

- si ces facteurs sont plus petits que 1, le gradient **s'évanouit** : le réseau n'apprend pas les dépendances lointaines (il « oublie » au bout de 10 à 20 pas) ;
- s'ils sont plus grands que 1, il **explose** : on le limite par **écrêtage** (*gradient clipping*), par exemple `clip_grad_norm_(parametres, 1.0)`.

## 4. Le LSTM

Le **LSTM** (*Long Short-Term Memory*, 1997) ajoute une **cellule mémoire** $c_t$ contrôlée par trois **portes** (des sigmoïdes entre 0 et 1) :

$$
\begin{aligned}
f_t &= \sigma(W_f [h_{t-1}, x_t] + b_f) && \text{porte d'oubli : que garder de } c_{t-1} \\
i_t &= \sigma(W_i [h_{t-1}, x_t] + b_i) && \text{porte d'entrée : quoi écrire} \\
\tilde{c}_t &= \tanh(W_c [h_{t-1}, x_t] + b_c) && \text{contenu candidat} \\
c_t &= f_t \odot c_{t-1} + i_t \odot \tilde{c}_t && \text{mise à jour additive de la mémoire} \\
o_t &= \sigma(W_o [h_{t-1}, x_t] + b_o) && \text{porte de sortie} \\
h_t &= o_t \odot \tanh(c_t)
\end{aligned}
$$

La mise à jour de $c_t$ est **additive** : quand la porte d'oubli vaut 1, l'information et le gradient traversent les pas de temps sans être atténués, exactement comme dans une connexion résiduelle. Le LSTM retient des dépendances sur des centaines de pas.

Le **GRU** (2014) simplifie le LSTM avec deux portes (mise à jour et réinitialisation) et sans cellule séparée : moins de paramètres, des performances souvent comparables.

## 5. Préparer les séquences

- **Séries temporelles** : on découpe la série en **fenêtres glissantes** : les $L$ dernières valeurs servent d'entrée, la ou les suivantes de cible. On normalise avec les statistiques d'entraînement et on découpe **dans le temps** (jamais au hasard).
- **Texte** : chaque mot (ou morceau de mot) devient un entier, puis un **embedding** (un vecteur appris, chapitre 3 du module 7). Les phrases d'un lot sont **remplies** (*padding*) à la même longueur, avec un masque pour ignorer le remplissage.
- **Format** : `(lot, pas_de_temps, variables)` avec `batch_first=True` en PyTorch et par défaut en Keras.

## 6. Variantes et limites

- **Bidirectionnel** : un RNN lit la séquence dans les deux sens ; utile quand toute la séquence est disponible (classification de texte), impossible pour la prévision.
- **Empilé** : plusieurs couches récurrentes l'une sur l'autre.
- **Limite principale** : le calcul est **séquentiel** (le pas $t$ attend le pas $t - 1$), donc mal parallélisable sur GPU, et la mémoire reste limitée. Les **Transformers** (chapitre 6) traitent toute la séquence en parallèle grâce à l'attention : ils ont remplacé les RNN en traitement du langage.

## À retenir

- RNN : un état caché mis à jour à chaque pas avec les mêmes poids.
- BPTT : gradients qui s'évanouissent ou explosent sur les longues séquences ; écrêtage contre l'explosion.
- LSTM : cellule mémoire et trois portes ; mise à jour additive qui préserve le gradient. GRU : version allégée.
- Fenêtres glissantes et découpe temporelle pour les séries ; embeddings et remplissage pour le texte.
- Calcul séquentiel : la raison du passage aux Transformers.
