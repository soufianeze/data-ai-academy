---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : combien d'instances ?

```python-run
import math

def instances(rps, capacite_par_instance, cible=0.7, mini=1, maxi=20):
    voulu = math.ceil(rps / (capacite_par_instance * cible))
    return min(maxi, max(mini, voulu))

for rps in [0, 20, 140, 600, 2000]:
    print(f"{rps:>5} req/s → {instances(rps, capacite_par_instance=50)} instance(s)")
```

Avec 50 requêtes par seconde par instance et une cible de 70 %, il faut 18 instances pour 600 requêtes par seconde ; à 2 000, le maximum de 20 plafonne la capacité à 1 000 requêtes par seconde et le reste est refusé.

## Exemple 2 : l'état local casse la mise à l'échelle

```python-run
import random

random.seed(3)
instances = [{"compteur": 0} for _ in range(3)]               # chaque instance garde son propre état en mémoire
for _ in range(9):
    random.choice(instances)["compteur"] += 1                  # le répartiteur envoie la requête à une instance au hasard
print("compteurs locaux :", [i["compteur"] for i in instances], "— l'utilisateur voit l'un d'eux au hasard")
partage = {"compteur": 0}                                     # l'état dans un stockage partagé (base, Redis)
for _ in range(9):
    partage["compteur"] += 1
print("compteur partagé :", partage["compteur"])
```

Un panier, une session ou un fichier téléversé gardé en mémoire locale n'existe que sur une instance. Dès qu'il y en a plusieurs, l'application devient incohérente.

## Exemple 3 : le coût d'un minimum d'instances

```python-run
prix_heure = 0.06
for mini in [0, 1, 2]:
    cout_mensuel_plancher = mini * prix_heure * 24 * 30
    print(f"minimum {mini} : {cout_mensuel_plancher:6.2f} € par mois même sans trafic,",
          "démarrages à froid possibles" if mini == 0 else "réponse immédiate")
```

Une instance minimale coûte environ 43 € par mois au prix fictif utilisé ici. Pour une API interne utilisée quelques fois par jour, zéro suffit ; pour une API appelée par un site marchand, les secondes de démarrage à froid coûtent bien plus cher.
