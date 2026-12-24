---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations exécutables : la mémoire d'un RNN face à celle d'un LSTM, le piège du découpage aléatoire des séries, et le remplissage des séquences de texte.

## Démonstration 1 : un RNN oublie, un LSTM retient

On mesure combien du gradient venant du dernier pas atteint chaque pas antérieur, dans un RNN simple puis le long de la cellule mémoire d'un LSTM dont la porte d'oubli vaut environ 0,97.

```python-run
import numpy as np

rng = np.random.default_rng(0)
H, T = 32, 100
W_h = rng.normal(0, 1 / np.sqrt(H), (H, H))
h, etats = np.zeros(H), []
for t in range(T):                                               # RNN sur une séquence aléatoire
    h = np.tanh(rng.normal(0, 1, H) * 0.5 + h @ W_h)
    etats.append(h)
g = np.ones(H) / np.sqrt(H)
rnn = {}
for t in reversed(range(T)):
    g = (g * (1 - etats[t] ** 2)) @ W_h.T                        # un pas de BPTT
    rnn[T - t] = np.linalg.norm(g)

porte_oubli = 1 / (1 + np.exp(-rng.normal(3.5, 0.3, (T, H))))     # portes d'oubli proches de 1
lstm = {}
g = np.ones(H) / np.sqrt(H)
for t in reversed(range(T)):
    g = g * porte_oubli[t]                                       # chemin de la cellule : c_t = f ⊙ c_(t-1) + …
    lstm[T - t] = np.linalg.norm(g)

for distance in (1, 10, 30, 100):
    print(f"{distance:>3} pas en arrière : RNN {rnn[distance]:.1e} | cellule LSTM {lstm[distance]:.1e}")
```

Dans le RNN, le gradient devient négligeable après quelques dizaines de pas : le réseau ne peut pas apprendre qu'un événement ancien influence la sortie. Le long de la cellule du LSTM, il n'est multiplié que par la porte d'oubli et se maintient sur des dizaines de pas. Le LSTM apprend lui-même quand oublier en réglant cette porte.

**Défi** : quelle valeur moyenne de la porte d'oubli faudrait-il pour garder plus de 10 % du gradient après 100 pas ?

## Démonstration 2 : le piège du découpage aléatoire

On prévoit une série 24 pas à l'avance, à partir de fenêtres de 48 pas. On compare un découpage **aléatoire** des fenêtres et un découpage **temporel**.

```python-run
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(3)
n = 1500
serie = np.cumsum(rng.normal(0, 1, n)) + 5 * np.sin(np.arange(n) * 2 * np.pi / 24)    # tendance aléatoire et saison
L, horizon = 48, 24
X = np.lib.stride_tricks.sliding_window_view(serie[:-horizon], L)
y = serie[L + horizon - 1:]


def foret():
    return RandomForestRegressor(n_estimators=100, min_samples_leaf=3, random_state=0)


X_a, X_b, y_a, y_b = train_test_split(X, y, test_size=0.3, random_state=0)
print(f"Découpage aléatoire : erreur absolue {np.mean(np.abs(foret().fit(X_a, y_a).predict(X_b) - y_b)):.2f}")
k = int(0.7 * len(X))
print(f"Découpage temporel  : erreur absolue {np.mean(np.abs(foret().fit(X[:k], y[:k]).predict(X[k:]) - y[k:])):.2f}")
print(f"Référence naïve (dernière valeur connue) : {np.mean(np.abs(X[k:, -1] - y[k:])):.2f}")
```

Avec un découpage aléatoire, les fenêtres de test **chevauchent** celles d'entraînement : le modèle a vu presque les mêmes valeurs, et le score est deux fois trop optimiste. Avec le découpage temporel, le même modèle fait **moins bien que la référence naïve** : la forêt ne sait pas extrapoler une tendance hors des niveaux vus à l'entraînement. Le découpage temporel est le seul honnête.

**Défi** : faites prévoir à la forêt la **variation** `y - X[:, -1]` plutôt que le niveau. Bat-elle alors la référence naïve ?

## Démonstration 3 : remplir et masquer des séquences de texte

```python-run
import numpy as np

phrases = ["le colis est arrivé", "livraison en retard", "très bon produit vraiment très bon"]
vocabulaire = {"<pad>": 0}
for phrase in phrases:
    for mot in phrase.split():
        vocabulaire.setdefault(mot, len(vocabulaire))
ids = [[vocabulaire[m] for m in p.split()] for p in phrases]
longueur = max(len(s) for s in ids)
lot = np.array([s + [0] * (longueur - len(s)) for s in ids])       # remplissage avec l'identifiant 0
masque = lot != 0
print("Lot :\n", lot)
print("Longueurs réelles :", masque.sum(axis=1))

rng = np.random.default_rng(0)
embeddings = rng.normal(size=(len(vocabulaire), 4))
embeddings[0] = 0.5                                                # le vecteur du remplissage n'est pas nul
vecteurs = embeddings[lot]                                         # (3 phrases, 6 mots, 4 dimensions)
moyenne_naive = vecteurs.mean(axis=1)
moyenne_masquee = (vecteurs * masque[..., None]).sum(axis=1) / masque.sum(axis=1, keepdims=True)
print("Phrase 2, moyenne naïve   :", moyenne_naive[1].round(2))
print("Phrase 2, moyenne masquée :", moyenne_masquee[1].round(2))
print("Moyenne des 3 vrais mots  :", embeddings[lot[1, :3]].mean(axis=0).round(2))
```

Les phrases d'un lot doivent avoir la même longueur : on les complète avec un identifiant réservé. Sans masque, le remplissage pollue le résultat (ici, la moyenne de la phrase 2 est faussée par ses trois mots de remplissage). En PyTorch, `pack_padded_sequence` fait sauter les pas remplis au LSTM ; en Keras, `Embedding(..., mask_zero=True)` propage le masque automatiquement.

**Défi** : ajoutez une phrase de 10 mots. Combien de cases du lot deviennent du remplissage ? Pourquoi trie-t-on souvent les phrases par longueur avant de former les lots ?
