---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Pourquoi pas un réseau dense ?

Une image couleur de 224 × 224 pixels contient 150 528 valeurs. Une seule couche dense de 1 000 neurones aurait 150 millions de poids. Surtout, elle ignorerait deux propriétés essentielles des images :

- **la localité** : un pixel est surtout lié à ses voisins ;
- **l'invariance par translation** : un chat reste un chat, qu'il soit à gauche ou à droite de l'image.

## 2. La convolution

Une couche convolutive fait glisser un petit **noyau** (ou filtre), par exemple 3 × 3, sur toute l'image. À chaque position, elle calcule la somme des produits entre le noyau et la portion d'image recouverte :

$$S(i, j) = \sum_{m}\sum_{n} I(i + m,\, j + n)\, K(m, n) + b$$

(En deep learning, on appelle convolution ce qui est mathématiquement une corrélation croisée : le noyau n'est pas retourné.)

- Le **même noyau** est utilisé partout : c'est le **partage des poids**. Un noyau 3 × 3 sur une image en niveaux de gris n'a que 9 poids et 1 biais, quelle que soit la taille de l'image.
- Le résultat est une **carte de caractéristiques** (*feature map*) qui indique où le motif du noyau est présent.
- Une couche contient **plusieurs** noyaux (16, 32, 64…) qui détectent chacun un motif différent. Sur une entrée à $C$ canaux, chaque noyau a la forme $k \times k \times C$ : nombre de paramètres $= (k \cdot k \cdot C_{\text{entrée}} + 1) \cdot C_{\text{sortie}}$.

**Taille de sortie** pour une entrée de taille $n$, un noyau $k$, un remplissage $p$ et un pas $s$ :

$$n_{\text{sortie}} = \left\lfloor \frac{n + 2p - k}{s} \right\rfloor + 1$$

- **Remplissage** (*padding*) : ajouter des zéros autour de l'image ; `padding="same"` conserve la taille.
- **Pas** (*stride*) : déplacer le noyau de $s$ pixels ; un pas de 2 divise la taille par deux.

## 3. Le pooling

Le **max pooling** 2 × 2 remplace chaque bloc de 2 × 2 par son maximum : la taille est divisée par deux, le réseau devient moins sensible aux petits décalages, et le calcul est allégé. Le **pooling global moyen** (*global average pooling*), en fin de réseau, réduit chaque carte à une seule valeur.

## 4. Une hiérarchie de caractéristiques

Un CNN typique enchaîne des blocs **[convolution → ReLU → (convolution → ReLU) → pooling]** : la résolution diminue et le nombre de canaux augmente. Puis une ou deux couches denses produisent la classe.

- les premières couches détectent des **bords** et des **textures** ;
- les couches intermédiaires des **motifs** (yeux, roues, lettres) ;
- les dernières des **objets** entiers.

Le **champ récepteur** d'un neurone (la zone de l'image qui l'influence) grandit avec la profondeur.

## 5. Les architectures classiques

| Architecture | Année | Apport |
|---|---|---|
| LeNet-5 | 1998 | Premier CNN appliqué : lecture des chèques |
| AlexNet | 2012 | Victoire écrasante à ImageNet grâce aux GPU, ReLU et dropout |
| VGG | 2014 | Simplicité : uniquement des convolutions 3 × 3 empilées |
| ResNet | 2015 | **Connexions résiduelles** $y = F(x) + x$ : on peut entraîner 50, 100, 150 couches |
| MobileNet / EfficientNet | 2017-2019 | Convolutions séparables : légers et efficaces, pour mobile |
| Vision Transformers | 2020 | L'attention (chapitre 6) appliquée à des morceaux d'image |

## 6. L'augmentation de données

Pour limiter le sur-apprentissage, on présente à chaque époque des versions **légèrement modifiées** des images : retournement horizontal, petites rotations, recadrages, variations de luminosité. Les transformations doivent **préserver la classe** (retourner verticalement un « 6 » en fait un « 9 » !). Elles ne s'appliquent qu'à l'entraînement.

## 7. L'apprentissage par transfert

Entraîner un ResNet de zéro demande des millions d'images. Mais les caractéristiques apprises sur ImageNet (1,2 million d'images, 1 000 classes) sont utiles pour presque toutes les images. On réutilise donc un modèle **pré-entraîné** :

1. **Extraction de caractéristiques** : on **gèle** le corps convolutif et on remplace la dernière couche par une nouvelle tête adaptée à nos classes, seule entraînée.
2. **Ajustement fin** (*fine-tuning*) : on dégèle ensuite les derniers blocs et on poursuit l'entraînement avec un **taux d'apprentissage faible**, pour adapter les caractéristiques sans les détruire.

Avec quelques centaines d'images par classe, le transfert donne souvent d'excellents résultats. Les images doivent être prétraitées **comme lors du pré-entraînement** (taille, normalisation).

## À retenir

- Convolution : noyau partagé glissant sur l'image ; localité et invariance par translation.
- Taille de sortie $\lfloor (n + 2p - k)/s \rfloor + 1$ ; paramètres $(k^2 C_{in} + 1) C_{out}$.
- Pooling pour réduire la taille ; hiérarchie bords → motifs → objets.
- ResNet et ses connexions résiduelles ; augmentation de données à l'entraînement.
- Transfert : geler, nouvelle tête, puis ajustement fin à faible taux.
