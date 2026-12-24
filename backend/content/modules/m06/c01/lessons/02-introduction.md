---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Du neurone biologique au neurone artificiel

Un neurone biologique reçoit des signaux par ses dendrites, les combine, et émet un signal par son axone si la stimulation dépasse un seuil. Le **neurone artificiel** reprend cette idée de façon très simplifiée :

$$z = w_1 x_1 + w_2 x_2 + \dots + w_n x_n + b = \mathbf{w} \cdot \mathbf{x} + b \qquad a = f(z)$$

- $\mathbf{x}$ : les **entrées** (les variables) ;
- $\mathbf{w}$ : les **poids**, qui mesurent l'importance de chaque entrée ;
- $b$ : le **biais**, qui décale le seuil de déclenchement ;
- $f$ : la **fonction d'activation**, qui produit la sortie $a$.

Avec $f$ = sigmoïde, un neurone **est** une régression logistique.

## 2. Le perceptron

Le perceptron de Rosenblatt (1958) utilise une activation en marche d'escalier : $a = 1$ si $z \ge 0$, sinon 0. Son apprentissage est simple : pour chaque exemple mal classé,

$$\mathbf{w} \leftarrow \mathbf{w} + \eta \,(y - \hat{y})\, \mathbf{x} \qquad b \leftarrow b + \eta\,(y - \hat{y})$$

Si les deux classes sont **linéairement séparables** (une droite, un plan, un hyperplan les sépare), l'algorithme converge.

**Sa limite** : il ne trace qu'une frontière **linéaire**. Il ne peut pas apprendre le « ou exclusif » (XOR) : (0,0) → 0, (1,1) → 0, (0,1) → 1, (1,0) → 1. Aucune droite ne sépare ces points. Ce constat (Minsky et Papert, 1969) a freiné la recherche pendant des années.

## 3. Le perceptron multicouche

La solution : **empiler** des couches de neurones.

- la **couche d'entrée** reçoit les variables ;
- une ou plusieurs **couches cachées** transforment la représentation ;
- la **couche de sortie** produit la prédiction.

Chaque neurone d'une couche est relié à tous les neurones de la couche précédente (couche **dense**). Une couche de $n_{in}$ entrées et $n_{out}$ neurones a $n_{in} \times n_{out}$ poids et $n_{out}$ biais.

Le **théorème d'approximation universelle** affirme qu'un réseau avec une seule couche cachée assez large peut approcher n'importe quelle fonction continue. En pratique, des réseaux **profonds** (plusieurs couches) apprennent plus efficacement des représentations hiérarchiques : c'est le *deep learning*.

## 4. Pourquoi des activations non linéaires ?

Sans activation non linéaire, empiler des couches ne sert à rien : la composition de fonctions linéaires est linéaire. $W_2(W_1 x) = (W_2 W_1) x$. Ce sont les activations qui donnent au réseau sa puissance.

| Activation | Formule | Sortie | Usage |
|---|---|---|---|
| Sigmoïde | $\frac{1}{1 + e^{-z}}$ | ]0, 1[ | Sortie d'une classification binaire |
| Tangente hyperbolique | $\tanh(z)$ | ]-1, 1[ | Couches cachées (anciennes architectures, RNN) |
| ReLU | $\max(0, z)$ | [0, +∞[ | Couches cachées : le choix par défaut |
| Softmax | $\frac{e^{z_k}}{\sum_j e^{z_j}}$ | probabilités de somme 1 | Sortie d'une classification multiclasse |
| Identité | $z$ | ℝ | Sortie d'une régression |

La sigmoïde et la tangente **saturent** : pour $|z|$ grand, leur dérivée est presque nulle, ce qui ralentit l'apprentissage des couches profondes (chapitre 2). La ReLU ne sature pas pour $z > 0$ et se calcule très vite.

## 5. La propagation avant

Pour un **lot** de $m$ exemples rangés en lignes dans une matrice $X$ (de forme $m \times n$), une couche dense calcule :

$$Z = X W + \mathbf{b} \qquad A = f(Z)$$

où $W$ est de forme $n_{in} \times n_{out}$ et $\mathbf{b}$ un vecteur de longueur $n_{out}$, ajouté à chaque ligne (diffusion). La sortie $A$ de forme $m \times n_{out}$ devient l'entrée de la couche suivante. Ce calcul matriciel est ce que les GPU accélèrent massivement.

## 6. Ce qui reste à voir

Un réseau a des milliers ou des millions de poids. Comment les ajuster ? Par **descente de gradient**, les gradients étant calculés efficacement par **rétropropagation** : c'est l'objet du chapitre 2. Dans ce chapitre, on utilise `MLPClassifier` de scikit-learn, qui fait ce travail pour nous.

## À retenir

- Un neurone : somme pondérée des entrées plus un biais, puis une activation.
- Le perceptron apprend une frontière linéaire ; il échoue sur XOR.
- Le perceptron multicouche empile des couches denses ; les activations non linéaires sont indispensables.
- ReLU dans les couches cachées ; sigmoïde, softmax ou identité en sortie selon la tâche.
- Propagation avant : $Z = XW + b$, $A = f(Z)$, couche après couche.
