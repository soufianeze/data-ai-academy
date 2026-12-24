---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Pourquoi un framework ?

Au chapitre 2, vous avez écrit la rétropropagation à la main. C'est formateur, mais impraticable pour un réseau de cinquante couches. Les frameworks apportent :

- des **tenseurs** calculés efficacement sur **GPU** ;
- la **différentiation automatique** : on écrit la propagation avant, le framework calcule les gradients ;
- des **briques** prêtes à l'emploi : couches, pertes, optimiseurs, chargement de données ;
- des outils de **suivi**, de **sauvegarde** et de **déploiement**.

| | PyTorch | TensorFlow / Keras |
|---|---|---|
| Style | Pythonique, boucle d'entraînement explicite | Haut niveau (`fit`), boucle personnalisable |
| Usage dominant | Recherche, IA générative, Hugging Face | Industrie historique, mobile (TF Lite), web (TF.js) |
| Différentiation | `loss.backward()` | `tf.GradientTape` |
| Note | Keras 3 peut s'exécuter au-dessus de PyTorch, TensorFlow ou JAX | |

Les concepts sont identiques : maîtriser l'un permet de lire l'autre.

## 2. Les tenseurs

Un **tenseur** est un tableau multidimensionnel, comme un tableau NumPy, avec en plus un **appareil** (CPU ou GPU) et, en PyTorch, la possibilité de suivre les opérations pour le calcul des gradients.

```python
import torch
x = torch.tensor([[1.0, 2.0], [3.0, 4.0]])
print(x.shape, x.dtype, x.device)          # torch.Size([2, 2]) torch.float32 cpu
y = x @ x.T + 1                            # mêmes opérations et même diffusion que NumPy
appareil = "cuda" if torch.cuda.is_available() else "cpu"
x = x.to(appareil)                         # déplacer vers le GPU s'il existe
n = x.cpu().numpy()                        # revenir à NumPy
```

Conventions de formes : un lot de données tabulaires est `(lot, variables)` ; un lot d'images `(lot, canaux, hauteur, largeur)` en PyTorch, `(lot, hauteur, largeur, canaux)` en Keras.

## 3. La différentiation automatique

Le framework enregistre chaque opération dans un **graphe de calcul**. Lors de `backward()`, il parcourt ce graphe à l'envers et applique la dérivation en chaîne : exactement ce que vous avez codé au chapitre 2, mais automatiquement pour toute opération.

```python
w = torch.tensor(3.0, requires_grad=True)
perte = (w - 5) ** 2
perte.backward()
print(w.grad)                              # tensor(-4.)  =  2 × (3 − 5)
```

Les gradients **s'accumulent** : il faut les remettre à zéro avant chaque pas (`optimiseur.zero_grad()`).

## 4. La boucle d'entraînement PyTorch

Les cinq étapes d'un pas d'entraînement :

1. `optimiseur.zero_grad()` : remettre les gradients à zéro ;
2. `sortie = modele(X)` : propagation avant ;
3. `perte = perte_fn(sortie, y)` : calcul de la perte ;
4. `perte.backward()` : rétropropagation ;
5. `optimiseur.step()` : mise à jour des poids.

Autour : un `Dataset` (accès à un exemple), un `DataLoader` (mini-lots, mélange), `modele.train()` avant l'entraînement et `modele.eval()` avec `torch.no_grad()` pour l'évaluation (dropout désactivé, pas de graphe).

## 5. Keras : le haut niveau

```python
modele.compile(optimizer="adam", loss="sparse_categorical_crossentropy", metrics=["accuracy"])
historique = modele.fit(X_tr, y_tr, validation_split=0.2, epochs=30, batch_size=64,
                        callbacks=[keras.callbacks.EarlyStopping(patience=5, restore_best_weights=True)])
```

`fit` contient toute la boucle. Les **rappels** (*callbacks*) s'exécutent à chaque époque : arrêt anticipé, sauvegarde du meilleur modèle, réduction du taux d'apprentissage, journalisation TensorBoard.

## 6. Suivre, sauvegarder, reproduire

- **Suivi** : tracer la perte et la métrique d'entraînement **et** de validation à chaque époque ; **TensorBoard** (les deux frameworks) ou MLflow (module 11).
- **Sauvegarde** : en PyTorch, on sauvegarde le **dictionnaire d'état** (`torch.save(modele.state_dict(), "modele.pt")`) et on recrée l'architecture avant de le recharger ; en Keras, `modele.save("modele.keras")` enregistre tout.
- Un **point de contrôle** (*checkpoint*) contient aussi l'état de l'optimiseur et l'époque, pour reprendre un entraînement interrompu.
- **Reproductibilité** : fixer les graines (`torch.manual_seed`, `keras.utils.set_random_seed`), consigner les versions et les hyperparamètres.

## À retenir

- Tenseurs = tableaux NumPy + GPU + suivi des gradients.
- Différentiation automatique : on écrit l'avant, le framework calcule l'arrière.
- PyTorch : zero_grad → avant → perte → backward → step ; `train()` / `eval()`.
- Keras : compile → fit avec rappels.
- Suivre validation et entraînement, sauvegarder l'état, fixer les graines.
