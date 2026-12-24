---
title: Démonstrations pratiques
kind: demo
duration: 25
---

## Démonstration 1 : la file d'attente et la loi de Little

Un service de génération tient un nombre limité de requêtes simultanées (les quotas du fournisseur, ou les GPU disponibles). Quand le débit d'arrivée approche la capacité, l'attente explose.

```python-run
import numpy as np

rng = np.random.default_rng(4)
duree_moyenne = 2.0                                     # secondes de traitement par requête
travailleurs = 8                                        # requêtes traitées en parallèle
capacite = travailleurs / duree_moyenne                 # requêtes par seconde


def simuler(debit, n=20_000):
    arrivees = np.cumsum(rng.exponential(1 / debit, n))
    durees = rng.exponential(duree_moyenne, n)
    libres = np.zeros(travailleurs)
    attentes = np.empty(n)
    for i, (t, d) in enumerate(zip(arrivees, durees)):
        j = libres.argmin()                             # le premier travailleur libre
        debut = max(t, libres[j])
        attentes[i] = debut - t
        libres[j] = debut + d
    return attentes


print(f"Capacité : {capacite:.1f} requêtes par seconde")
for charge in [0.5, 0.7, 0.85, 0.95]:
    a = simuler(charge * capacite)
    print(f"charge {charge:.0%} : attente médiane {np.median(a):5.2f} s, p95 {np.percentile(a, 95):6.2f} s")
```

À 50 % de charge, presque personne n'attend. À 85 %, l'attente au p95 (4,3 s) dépasse déjà deux fois la durée du traitement ; à 95 %, elle atteint 17 s. La **loi de Little** (nombre moyen de requêtes en cours = débit × durée moyenne de séjour) permet de dimensionner : pour 3 requêtes par seconde de 2 secondes, il y a en moyenne 6 requêtes en cours, donc il faut nettement plus de 6 places pour garder de la marge. On vise en général une charge de 60 à 70 % au pic.

## Démonstration 2 : synchrone ou asynchrone ?

```python-run
import numpy as np

rng = np.random.default_rng(2)
types = {"question au chat": (2.5, 0.4), "résumé d'un document de 30 pages": (25, 0.5),
         "analyse d'un dossier de 300 pages": (240, 0.5)}
limite_http = 30                                            # délai d'expiration typique d'un proxy, en secondes
for nom, (mediane, dispersion) in types.items():
    d = mediane * np.exp(rng.normal(0, dispersion, 10_000))
    au_dela = (d > limite_http).mean()
    mode = "synchrone + streaming" if au_dela < 0.001 else "asynchrone (tâche + notification)"
    print(f"{nom:<36} médiane {np.median(d):6.1f} s, p95 {np.percentile(d, 95):6.1f} s, "
          f"{au_dela:6.1%} au-delà de {limite_http} s → {mode}")
```

Une requête HTTP qui dure plus de quelques dizaines de secondes finit coupée par un proxy, un équilibreur de charge ou le navigateur. Dès qu'une part non négligeable des traitements dépasse cette limite, on passe en **asynchrone** : l'API crée une tâche, renvoie immédiatement son identifiant (code 202), un travailleur la traite depuis la file, et le client consulte l'état ou reçoit une notification. Le résumé de 30 pages est le cas limite : sa médiane tient sous la limite, mais 36 % des requêtes la dépassent.

## Démonstration 3 : le routage entre modèles

```python-run
import numpy as np

rng = np.random.default_rng(8)
n = 5000
difficulte = rng.beta(2, 5, n)                                  # la plupart des questions sont simples
succes_petit = rng.random(n) < 0.95 - 0.6 * difficulte          # le petit modèle s'effondre sur les questions difficiles
succes_grand = rng.random(n) < 0.97 - 0.25 * difficulte
estimation = np.clip(difficulte + rng.normal(0, 0.12, n), 0, 1) # le classifieur de difficulté est imparfait
cout_petit, cout_grand = 0.002, 0.016

print(f"{'seuil':>6} {'part grand':>11} {'exactitude':>11} {'coût / 1000 req.':>17}")
for seuil in [1.01, 0.6, 0.4, 0.3, 0.2, -0.01]:
    grand = estimation >= seuil
    exactitude = np.where(grand, succes_grand, succes_petit).mean()
    cout = np.where(grand, cout_grand, cout_petit).mean() * 1000
    print(f"{seuil:>6.2f} {grand.mean():>11.0%} {exactitude:>11.1%} {cout:>15.2f} €")
```

Envoyer toutes les questions au grand modèle (seuil −0,01) coûte huit fois plus qu'utiliser seulement le petit, pour 12,9 points d'exactitude de plus. Avec le seuil 0,3, 46 % des questions vont au grand modèle : on récupère 7,8 de ces points (60 % du gain) pour 46 % du surcoût. Le routage n'est pas gratuit : son efficacité dépend de la qualité du classifieur de difficulté. Le seuil se choisit sur cette courbe, selon le budget et l'exactitude visée, et se recalibre quand les questions changent.
