---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. La fonction de perte

Entraîner un réseau, c'est trouver les poids qui **minimisent une perte** $L$ mesurant l'écart entre prédictions et cibles sur les données d'entraînement.

| Tâche | Sortie | Perte |
|---|---|---|
| Régression | identité | Erreur quadratique moyenne $\frac{1}{m}\sum (y - \hat{y})^2$ |
| Classification binaire | sigmoïde | Entropie croisée binaire $-\frac{1}{m}\sum [y \log \hat{p} + (1-y)\log(1-\hat{p})]$ |
| Classification multiclasse | softmax | Entropie croisée $-\frac{1}{m}\sum \log \hat{p}_{y}$ (probabilité de la vraie classe) |

L'entropie croisée pénalise très fortement une prédiction confiante et fausse : $-\log(0{,}01) \approx 4{,}6$.

## 2. La descente de gradient

Le **gradient** $\nabla L$ indique la direction de plus forte augmentation de la perte. On fait un petit pas dans la direction opposée :

$$\mathbf{w} \leftarrow \mathbf{w} - \eta \, \nabla_{\mathbf{w}} L$$

- $\eta$, le **taux d'apprentissage**, est l'hyperparamètre le plus important : trop petit, l'apprentissage est très lent ; trop grand, la perte oscille ou diverge.
- **Descente complète** (*batch*) : le gradient est calculé sur toutes les données à chaque pas. Précis mais coûteux.
- **Stochastique** (SGD) : un seul exemple par pas. Rapide mais bruité.
- **Par mini-lots** : de 32 à 512 exemples par pas. Le compromis utilisé en pratique ; une **époque** contient alors $m / \text{taille du lot}$ pas.

## 3. La rétropropagation

Un réseau est une composition de fonctions. Pour une couche dense suivie d'une activation, $Z = XW + b$ puis $A = f(Z)$. La **règle de dérivation en chaîne** permet de calculer tous les gradients en un seul passage **de la sortie vers l'entrée** :

1. **Propagation avant** : calculer et mémoriser $Z$ et $A$ de chaque couche.
2. Calculer le gradient de la perte par rapport à la sortie. Pour softmax + entropie croisée (ou sigmoïde + entropie croisée binaire), il est remarquablement simple : $\frac{\partial L}{\partial Z} = \frac{1}{m}(\hat{P} - Y)$.
3. **Propagation arrière**, couche par couche :

$$\frac{\partial L}{\partial W} = A_{\text{préc}}^\top \frac{\partial L}{\partial Z} \qquad \frac{\partial L}{\partial b} = \sum_{\text{lignes}} \frac{\partial L}{\partial Z} \qquad \frac{\partial L}{\partial A_{\text{préc}}} = \frac{\partial L}{\partial Z} W^\top$$

puis, à travers l'activation de la couche précédente : $\frac{\partial L}{\partial Z_{\text{préc}}} = \frac{\partial L}{\partial A_{\text{préc}}} \odot f'(Z_{\text{préc}})$ (produit élément par élément). Pour ReLU, $f'(z) = 1$ si $z > 0$, sinon 0.

Le coût de la rétropropagation est du même ordre que celui de la propagation avant : c'est ce qui rend l'entraînement de réseaux de millions de paramètres possible. Les bibliothèques (PyTorch, TensorFlow) le font automatiquement par **différentiation automatique**.

## 4. Vérifier ses gradients

Une erreur dans un gradient ne provoque pas toujours de plantage : le réseau apprend simplement mal. On vérifie en comparant à une **approximation numérique** :

$$\frac{\partial L}{\partial w} \approx \frac{L(w + \varepsilon) - L(w - \varepsilon)}{2\varepsilon}$$

L'écart relatif doit être de l'ordre de $10^{-7}$.

## 5. Les optimiseurs

| Optimiseur | Idée | Mise à jour |
|---|---|---|
| SGD | Le pas simple | $w \leftarrow w - \eta g$ |
| Momentum | Accumuler une vitesse, comme une bille qui roule | $v \leftarrow \beta v + g$, $w \leftarrow w - \eta v$ |
| Adam | Momentum plus un pas adapté à chaque paramètre | moyennes mobiles de $g$ et $g^2$, pas $\eta \frac{\hat{m}}{\sqrt{\hat{v}} + \varepsilon}$ |

Adam (avec $\eta = 0{,}001$) est le choix par défaut le plus robuste ; SGD avec momentum, bien réglé, généralise parfois mieux.

## 6. Les difficultés et la régularisation

- **Disparition des gradients** : avec des sigmoïdes dans un réseau profond, les gradients sont multipliés par des dérivées inférieures à 0,25 couche après couche et deviennent minuscules pour les premières couches. Remèdes : ReLU, bonne initialisation, normalisation par lots (*batch normalization*), connexions résiduelles.
- **Explosion des gradients** : l'inverse, fréquent dans les réseaux récurrents ; remède : écrêtage (*gradient clipping*).
- **Sur-apprentissage** : un réseau a beaucoup de paramètres. Remèdes :
  - **pénalité L2** (*weight decay*) : ajouter $\frac{\lambda}{2}\lVert W \rVert^2$ à la perte ;
  - **dropout** : à l'entraînement, mettre à zéro chaque neurone avec une probabilité $p$ (et multiplier les autres par $\frac{1}{1-p}$) ; le réseau ne peut pas dépendre d'un seul neurone ;
  - **arrêt anticipé** sur un jeu de validation ;
  - plus de données, ou de l'**augmentation de données**.

## À retenir

- La perte dépend de la tâche ; l'entropie croisée pour la classification.
- Descente de gradient par mini-lots ; le taux d'apprentissage est crucial.
- Rétropropagation : dérivation en chaîne de la sortie vers l'entrée, avec $\partial L / \partial Z = (\hat{P} - Y)/m$ en sortie.
- Vérifier les gradients par différences finies.
- Adam par défaut ; L2, dropout et arrêt anticipé contre le sur-apprentissage.
