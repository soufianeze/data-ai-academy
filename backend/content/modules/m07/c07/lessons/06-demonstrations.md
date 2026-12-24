---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations sur le même modèle réduit qu'au code commenté : l'oubli catastrophique, l'échange d'adaptateurs sur un modèle de base unique, et l'effet de la taille du jeu de données.

## Démonstration 1 : l'oubli catastrophique

On ajuste le modèle sur 60 exemples du domaine B, puis on mesure l'erreur sur le domaine B **et** sur le domaine d'origine A.

```python-run
import numpy as np

rng = np.random.default_rng(0)
d, k = 64, 32
W_A = rng.normal(0, 1 / np.sqrt(d), (d, k))


def correction(rang, force=0.3):
    return force * rng.normal(size=(d, rang)) @ rng.normal(size=(rang, k)) / np.sqrt(d)


def donnees(W, n, bruit=0.5):
    X = rng.normal(size=(n, d))
    return X, X @ W + bruit * rng.normal(size=(n, k))


def erreur(W, X, Y):
    return float(((X @ W - Y) ** 2).mean())


def lora(W0, X, Y, r=2, pas=500, taux=0.05):
    A, B = rng.normal(0, 0.1, (r, k)), np.zeros((d, r))
    for _ in range(pas):
        G = X.T @ (X @ (W0 + B @ A) - Y) / len(X)
        B, A = B - taux * G @ A.T, A - taux * B.T @ G
    return B, A


def complet(W0, X, Y, pas=500, taux=0.05):
    W = W0.copy()
    for _ in range(pas):
        W -= taux * X.T @ (X @ W - Y) / len(X)
    return W


W_B = W_A + correction(2)
X_A, Y_A = donnees(W_A, 2000, bruit=0)                 # test du domaine d'origine
X_B, Y_B = donnees(W_B, 2000, bruit=0)                 # test du nouveau domaine
X, Y = donnees(W_B, 60)                                # peu d'exemples d'ajustement
W_complet = complet(W_A, X, Y)
B, A = lora(W_A, X, Y)
for nom, W in [("modèle d'origine", W_A), ("fine-tuning complet", W_complet), ("LoRA r=2", W_A + B @ A)]:
    print(f"{nom:<20} : erreur domaine B {erreur(W, X_B, Y_B):.3f} | erreur domaine A {erreur(W, X_A, Y_A):.3f}")
```

Le fine-tuning complet, avec si peu d'exemples, fait pire que le modèle d'origine sur B (0,694 contre 0,187) et **détruit** le domaine A : ses 2 048 paramètres libres ont appris le bruit des 60 exemples. LoRA divise l'erreur sur B par plus de deux (0,074) ; sur A, son erreur (0,205) correspond à peu près à l'écart réel entre les deux domaines, alors que celle du fine-tuning complet quadruple (0,811). La contrainte de rang faible limite ce qui peut être modifié, donc ce qui peut être oublié ; pour garder les deux domaines, on garde le modèle d'origine et on active l'adaptateur seulement quand il le faut (démonstration 2). Avec un vrai LLM, l'oubli se traduit par des capacités générales perdues (raisonnement, autres langues) : il faut les mesurer après chaque ajustement.

**Défi** : passez à 1 000 exemples d'ajustement. L'oubli du fine-tuning complet disparaît-il ?

## Démonstration 2 : un modèle de base, plusieurs adaptateurs

```python-run
import numpy as np

rng = np.random.default_rng(0)
d, k = 64, 32
W_A = rng.normal(0, 1 / np.sqrt(d), (d, k))


def correction(rang, force=0.3):
    return force * rng.normal(size=(d, rang)) @ rng.normal(size=(rang, k)) / np.sqrt(d)


def donnees(W, n, bruit=0.5):
    X = rng.normal(size=(n, d))
    return X, X @ W + bruit * rng.normal(size=(n, k))


def erreur(W, X, Y):
    return float(((X @ W - Y) ** 2).mean())


def lora(W0, X, Y, r=2, pas=500, taux=0.05):
    A, B = rng.normal(0, 0.1, (r, k)), np.zeros((d, r))
    for _ in range(pas):
        G = X.T @ (X @ (W0 + B @ A) - Y) / len(X)
        B, A = B - taux * G @ A.T, A - taux * B.T @ G
    return B, A


def complet(W0, X, Y, pas=500, taux=0.05):
    W = W0.copy()
    for _ in range(pas):
        W -= taux * X.T @ (X @ W - Y) / len(X)
    return W


taches = {nom: W_A + correction(2) for nom in ["juridique", "médical", "assurance"]}
adaptateurs = {}
for nom, W in taches.items():
    X, Y = donnees(W, 300)
    adaptateurs[nom] = lora(W_A, X, Y)                  # un adaptateur par tâche, un seul modèle de base

X_test = rng.normal(size=(500, d))
print("Erreur de chaque adaptateur (lignes) sur chaque tâche (colonnes) :")
print(" " * 12 + "".join(f"{t:>12}" for t in taches))
for nom, (B, A) in adaptateurs.items():
    print(f"{nom:<12}" + "".join(f"{erreur(W_A + B @ A, X_test, X_test @ W):>12.3f}" for W in taches.values()))
B, A = adaptateurs["médical"]
fusionne = W_A + B @ A
print("Sorties identiques, adaptateur séparé ou fusionné :", np.allclose(X_test @ W_A + (X_test @ B) @ A, X_test @ fusionne))
taille = sum(B.size + A.size for B, A in adaptateurs.values())
print(f"Trois adaptateurs : {taille} paramètres, contre {3 * W_A.size} pour trois modèles complets")
```

Chaque adaptateur est excellent sur sa tâche et mauvais sur les autres : on charge celui qui convient à chaque requête, sur un **seul** modèle de base en mémoire. La fusion donne exactement les mêmes sorties que l'adaptateur séparé, et trois adaptateurs coûtent une fraction de trois modèles complets. C'est ainsi que des plateformes servent des centaines de modèles ajustés (un par client) avec quelques GPU.

**Défi** : construisez un adaptateur « moyen » en additionnant les trois corrections divisées par trois. Comment se comporte-t-il sur chaque tâche ?

## Démonstration 3 : combien d'exemples ?

```python-run
import numpy as np

rng = np.random.default_rng(0)
d, k = 64, 32
W_A = rng.normal(0, 1 / np.sqrt(d), (d, k))


def correction(rang, force=0.3):
    return force * rng.normal(size=(d, rang)) @ rng.normal(size=(rang, k)) / np.sqrt(d)


def donnees(W, n, bruit=0.5):
    X = rng.normal(size=(n, d))
    return X, X @ W + bruit * rng.normal(size=(n, k))


def erreur(W, X, Y):
    return float(((X @ W - Y) ** 2).mean())


def lora(W0, X, Y, r=2, pas=500, taux=0.05):
    A, B = rng.normal(0, 0.1, (r, k)), np.zeros((d, r))
    for _ in range(pas):
        G = X.T @ (X @ (W0 + B @ A) - Y) / len(X)
        B, A = B - taux * G @ A.T, A - taux * B.T @ G
    return B, A


def complet(W0, X, Y, pas=500, taux=0.05):
    W = W0.copy()
    for _ in range(pas):
        W -= taux * X.T @ (X @ W - Y) / len(X)
    return W


W_B = W_A + correction(2)
X_B, Y_B = donnees(W_B, 2000, bruit=0)
X_tout, Y_tout = donnees(W_B, 2000)
for n in [10, 30, 100, 300, 1000]:
    B, A = lora(W_A, X_tout[:n], Y_tout[:n])
    e_entrainement = erreur(W_A + B @ A, X_tout[:n], Y_tout[:n]) - 0.25          # bruit irréductible retiré
    print(f"{n:>5} exemples : erreur de test {erreur(W_A + B @ A, X_B, Y_B):.3f} | erreur d'entraînement (hors bruit) {e_entrainement:+.3f}")
```

Avec 10 exemples, l'erreur d'entraînement est **négative** une fois le bruit retiré : le modèle colle au bruit de ses exemples, et l'erreur de test reste élevée. À partir de quelques centaines d'exemples, les deux erreurs convergent : le modèle a appris la correction elle-même. C'est l'écart entre ces deux courbes qu'on surveille pendant un vrai entraînement (perte d'entraînement contre perte de validation).

**Défi** : doublez le bruit des données. Combien d'exemples faut-il alors pour atteindre la même erreur de test ?
