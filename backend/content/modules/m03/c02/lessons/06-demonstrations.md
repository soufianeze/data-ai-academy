---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations sur des pièges classiques du raisonnement probabiliste. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le problème de Monty Hall

Un candidat choisit une porte parmi trois ; une seule cache une voiture. L'animateur, qui sait où elle est, ouvre une autre porte, vide. Le candidat a-t-il intérêt à changer de porte ?

```python-run
import numpy as np

rng = np.random.default_rng(7)
n = 100_000
voiture = rng.integers(0, 3, n)
choix = rng.integers(0, 3, n)
gagne_en_gardant = (choix == voiture).mean()
gagne_en_changeant = (choix != voiture).mean()         # changer gagne si le premier choix était mauvais
print(f"Garder : {gagne_en_gardant:.3f} | Changer : {gagne_en_changeant:.3f}")
```

Changer gagne deux fois sur trois : l'information donnée par l'animateur n'est pas neutre, puisqu'il n'ouvre jamais la porte de la voiture.

**Défi** : simulez explicitement la porte ouverte par l'animateur et vérifiez le résultat.

## Démonstration 2 : le taux de base et les alertes

```python-run
def precision_alerte(taux_fraude, sensibilite=0.99, faux_positifs=0.01):
    vrais = sensibilite * taux_fraude
    faux = faux_positifs * (1 - taux_fraude)
    return vrais / (vrais + faux)

for taux in [0.1, 0.01, 0.001, 0.0001]:
    print(f"fraude {taux:>7.2%} des transactions -> {precision_alerte(taux):6.1%} des alertes sont de vraies fraudes")
```

Avec un détecteur excellent (99 % de détection, 1 % de faux positifs), seules 9 % des alertes sont de vraies fraudes quand la fraude touche une transaction sur mille. Ignorer la rareté de l'événement (le **taux de base**) est l'erreur de raisonnement la plus fréquente.

**Défi** : quel taux de faux positifs faudrait-il pour que la moitié des alertes soient de vraies fraudes à 0,1 % ?

## Démonstration 3 : l'erreur du joueur

```python-run
import numpy as np

rng = np.random.default_rng(3)
lancers = rng.integers(0, 2, 1_000_000)                  # 1 = pile
fenetres = np.lib.stride_tricks.sliding_window_view(lancers, 6)
apres_cinq_piles = fenetres[(fenetres[:, :5] == 1).all(axis=1), 5]
print(f"Séquences de 5 piles : {len(apres_cinq_piles)}")
print(f"P(pile au 6e lancer | 5 piles d'affilée) = {apres_cinq_piles.mean():.3f}")
```

Après cinq piles, la probabilité de pile reste 0,5 : les lancers sont indépendants, la pièce n'a pas de mémoire. Croire qu'un « face » est « dû » est l'**erreur du joueur**.

**Défi** : refaites l'expérience avec une pièce truquée (`rng.random(n) < 0.6`).

## Démonstration 4 : la convergence d'une fréquence

```python-run
import matplotlib.pyplot as plt
import numpy as np

rng = np.random.default_rng(11)
n = 5000
for essai in range(4):
    succes = rng.random(n) < 0.3
    frequence = np.cumsum(succes) / np.arange(1, n + 1)
    plt.plot(frequence, linewidth=1)
plt.axhline(0.3, color="black", linestyle="--", label="probabilité 0,3")
plt.xscale("log")
plt.xlabel("nombre d'essais")
plt.ylabel("fréquence observée")
plt.legend()
plt.title("Loi des grands nombres")
plt.show()
```

Sur peu d'essais, la fréquence observée varie beaucoup ; elle se stabilise autour de la probabilité quand le nombre d'essais augmente. C'est la **loi des grands nombres**, qui justifie les simulations de Monte-Carlo.

**Défi** : tracez l'écart entre la fréquence et 0,3 et comparez-le à la courbe $1/\sqrt{n}$.
