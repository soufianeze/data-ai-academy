---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

LoRA programmé en NumPy sur une couche linéaire « pré-entraînée ». Un modèle a appris un domaine A ; le domaine B lui ressemble, à une correction de **rang faible** près, comme c'est souvent le cas entre un modèle généraliste et une tâche spécialisée. On compare le modèle gelé, le fine-tuning complet et LoRA de rangs 1, 2 et 4, avec peu puis beaucoup d'exemples.

```python-run
import numpy as np

rng = np.random.default_rng(0)
d, k = 64, 32                                                    # entrée et sortie de la couche
W_A = rng.normal(0, 1 / np.sqrt(d), (d, k))                      # 1. poids « pré-entraînés » sur le domaine A
u, v = rng.normal(size=(d, 2)), rng.normal(size=(2, k))
W_B = W_A + 0.3 * u @ v / np.sqrt(d)                             # 2. le domaine B : une correction de rang 2


def donnees(W, n, bruit=0.5):
    X = rng.normal(size=(n, d))
    return X, X @ W + bruit * rng.normal(size=(n, k))


X_test_B, Y_test_B = donnees(W_B, 2000, bruit=0)


def erreur(W, X, Y):
    return float(((X @ W - Y) ** 2).mean())


def ajustement_complet(X, Y, pas=500, taux=0.05):
    W = W_A.copy()                                               # 3. tous les poids bougent : d × k paramètres
    for _ in range(pas):
        W -= taux * X.T @ (X @ W - Y) / len(X)
    return W


def ajustement_lora(X, Y, r, pas=500, taux=0.05, alpha=None):
    alpha = alpha or r
    A = rng.normal(0, 0.1, (r, k))                               # 4. A aléatoire
    B = np.zeros((d, r))                                         #    B nulle : au départ, W' = W_A
    for _ in range(pas):
        W = W_A + alpha / r * B @ A                              # 5. W_A reste gelée
        G = X.T @ (X @ W - Y) / len(X)                           # gradient par rapport à W
        grad_B, grad_A = alpha / r * G @ A.T, alpha / r * B.T @ G   # 6. règle de dérivation en chaîne
        B -= taux * grad_B
        A -= taux * grad_A
    return W_A + alpha / r * B @ A                               # 7. adaptateur fusionné


print(f"Paramètres entraînés : complet {d * k:,} | LoRA r=1 {1 * (d + k)} | r=2 {2 * (d + k)} | r=4 {4 * (d + k)}")
print(f"Modèle gelé sur le domaine B : erreur {erreur(W_A, X_test_B, Y_test_B):.3f}\n")
for n in [20, 50, 200, 1000]:
    X, Y = donnees(W_B, n)
    resultats = {"complet": erreur(ajustement_complet(X, Y), X_test_B, Y_test_B)}
    for r in [1, 2, 4]:
        resultats[f"LoRA r={r}"] = erreur(ajustement_lora(X, Y, r), X_test_B, Y_test_B)
    print(f"{n:>5} exemples : " + " | ".join(f"{nom} {e:.3f}" for nom, e in resultats.items()))
```

**Ce qu'il faut remarquer**

- Avec **peu d'exemples** (20 à 50), le fine-tuning complet fait **pire** que le modèle gelé (erreur 0,258 puis 0,722, contre 0,177) : avec 2 048 paramètres libres pour si peu de données, il apprend le bruit. LoRA de rang 1 ou 2, contraint à une correction de rang faible, s'améliore dès 20 exemples.
- Le **rang** compte : r = 1 est trop étroit pour une correction de rang 2 (il plafonne vers 0,08), r = 2 est idéal, r = 4 a trop de liberté pour 20 ou 50 exemples et fait même un peu moins bien que le modèle gelé ; il redevient excellent à partir de 200 exemples.
- Avec **beaucoup d'exemples** (1 000), le fine-tuning complet devient bon (0,017) et dépasse LoRA de rang 1, sans égaler le bon rang : la contrainte de rang faible est surtout utile quand les données sont rares, ce qui est le cas le plus courant.
- `B` nulle au départ garantit que l'ajustement **part du modèle d'origine** : les premières itérations ne détruisent rien.
- La fusion `W_A + alpha / r * B @ A` donne une matrice de même taille que `W_A` : aucun coût supplémentaire à l'inférence.
