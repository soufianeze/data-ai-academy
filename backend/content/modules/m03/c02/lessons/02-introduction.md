---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi les probabilités en data science ?

Un modèle de classification ne dit pas « ce client va partir » mais « ce client a 73 % de chances de partir ». Un filtre anti-spam, un système de détection de fraude ou un test A/B reposent tous sur le calcul des probabilités. Ce chapitre en donne les bases, toujours accompagnées de code.

## 2. Univers et événements

- Une **expérience aléatoire** a un résultat imprévisible : lancer un dé, tirer un client au hasard.
- L'**univers** $\Omega$ est l'ensemble des résultats possibles : $\Omega = \{1, 2, 3, 4, 5, 6\}$.
- Un **événement** est un sous-ensemble de l'univers : $A$ = « obtenir un nombre pair » $= \{2, 4, 6\}$.

| Opération | Notation | Sens | En Python |
|---|---|---|---|
| Union | $A \cup B$ | $A$ ou $B$ (ou les deux) | `A | B` |
| Intersection | $A \cap B$ | $A$ et $B$ | `A & B` |
| Complémentaire | $\bar{A}$ | non $A$ | `omega - A` |
| Incompatibles | $A \cap B = \emptyset$ | ne peuvent pas se produire ensemble | `not (A & B)` |

## 3. Les règles de calcul

Quand tous les résultats sont **équiprobables**, $P(A) = \frac{|A|}{|\Omega|}$ (cas favorables sur cas possibles). Dans tous les cas :

- $0 \le P(A) \le 1$ et $P(\Omega) = 1$ ;
- $P(\bar{A}) = 1 - P(A)$ ;
- $P(A \cup B) = P(A) + P(B) - P(A \cap B)$.

```python-run
from fractions import Fraction

omega = {1, 2, 3, 4, 5, 6}
pair = {2, 4, 6}
grand = {5, 6}

def P(evenement):
    return Fraction(len(evenement), len(omega))

print("P(pair) =", P(pair))
print("P(grand) =", P(grand))
print("P(pair et grand) =", P(pair & grand))
print("P(pair ou grand) =", P(pair | grand), "=", P(pair) + P(grand) - P(pair & grand))
print("P(non pair) =", P(omega - pair))
```

Le module `fractions` donne des résultats exacts, pratiques pour vérifier un calcul à la main.

## 4. Le dénombrement

| Situation | Formule | Python |
|---|---|---|
| Ordonner $n$ éléments | $n!$ | `math.factorial(n)` |
| Choisir $k$ éléments **ordonnés** parmi $n$ | $\frac{n!}{(n-k)!}$ | `math.perm(n, k)` |
| Choisir $k$ éléments **sans ordre** parmi $n$ | $\binom{n}{k} = \frac{n!}{k!(n-k)!}$ | `math.comb(n, k)` |
| $k$ tirages **avec remise** parmi $n$ | $n^k$ | `n ** k` |

```python-run
import math

print("Codes PIN à 4 chiffres :", 10 ** 4)
print("Podiums possibles avec 12 coureurs :", math.perm(12, 3))
print("Équipes de 5 parmi 20 candidats :", math.comb(20, 5))
print("P(gagner au loto 5 numéros parmi 49) = 1 /", math.comb(49, 5))
```

## 5. La probabilité conditionnelle

La probabilité de $A$ **sachant** que $B$ est réalisé :

$$P(A \mid B) = \frac{P(A \cap B)}{P(B)}$$

On restreint l'univers aux cas où $B$ est vrai. Exemple sur une table de contingence de 1 000 clients :

```python-run
import pandas as pd

clients = pd.DataFrame({"abonnement": ["premium"] * 300 + ["standard"] * 700,
                        "resilie": [True] * 30 + [False] * 270 + [True] * 140 + [False] * 560})
table = pd.crosstab(clients["abonnement"], clients["resilie"], margins=True)
print(table)
p_resilie = (clients["resilie"]).mean()
p_resilie_sachant_premium = clients.loc[clients["abonnement"] == "premium", "resilie"].mean()
print(f"P(résilie) = {p_resilie:.2f}")
print(f"P(résilie | premium) = {p_resilie_sachant_premium:.2f}")
print(f"P(résilie | standard) = {clients.loc[clients['abonnement'] == 'standard', 'resilie'].mean():.2f}")
```

Attention à ne pas confondre $P(A \mid B)$ et $P(B \mid A)$ : la probabilité d'être premium **sachant** qu'on a résilié (30/170 ≈ 0,18) n'est pas la probabilité de résilier **sachant** qu'on est premium (0,10).

## 6. L'indépendance

$A$ et $B$ sont **indépendants** si savoir que $B$ est réalisé ne change pas la probabilité de $A$ :

$$P(A \mid B) = P(A) \iff P(A \cap B) = P(A) \times P(B)$$

Dans l'exemple ci-dessus, $P(\text{résilie} \mid \text{premium}) = 0{,}10 \neq P(\text{résilie}) = 0{,}17$ : le type d'abonnement et la résiliation ne sont **pas** indépendants. Incompatible et indépendant sont deux notions différentes : deux événements incompatibles de probabilités non nulles sont toujours **dépendants** (si l'un se produit, l'autre devient impossible).

## 7. Probabilités totales et théorème de Bayes

Si $B_1, \dots, B_k$ forment une partition de l'univers (exactement un se produit) :

$$P(A) = \sum_{i} P(A \mid B_i) \, P(B_i)$$

Et le **théorème de Bayes** inverse le conditionnement :

$$P(B \mid A) = \frac{P(A \mid B) \, P(B)}{P(A)}$$

Exemple classique : une maladie touche 1 % de la population ; un test détecte 95 % des malades (sensibilité) et donne 5 % de faux positifs chez les non-malades.

```python-run
prevalence = 0.01
sensibilite = 0.95                 # P(positif | malade)
faux_positifs = 0.05               # P(positif | sain)

p_positif = sensibilite * prevalence + faux_positifs * (1 - prevalence)      # probabilités totales
p_malade_sachant_positif = sensibilite * prevalence / p_positif               # Bayes
print(f"P(positif) = {p_positif:.4f}")
print(f"P(malade | positif) = {p_malade_sachant_positif:.1%}")
```

Un test positif ne signifie « malade » qu'environ une fois sur six ! Quand l'événement recherché est **rare**, même un bon test produit surtout des faux positifs. C'est exactement le problème des systèmes d'alerte de fraude ou de détection d'intrusion.

## 8. Variables aléatoires discrètes

Une **variable aléatoire** associe un nombre à chaque résultat : le gain d'un jeu, le nombre de clients qui achètent. Sa **loi** donne la probabilité de chaque valeur. On en résume la loi par :

- l'**espérance** $E[X] = \sum_x x \, P(X = x)$, la valeur moyenne sur un grand nombre de répétitions ;
- la **variance** $V(X) = E[(X - E[X])^2] = E[X^2] - E[X]^2$.

```python-run
loi = {-10: 0.70, 20: 0.25, 200: 0.05}            # gain d'un jeu en MAD et probabilités
esperance = sum(x * p for x, p in loi.items())
variance = sum((x - esperance) ** 2 * p for x, p in loi.items())
print(f"E[gain] = {esperance:.2f} MAD, écart-type = {variance ** 0.5:.2f} MAD")
```

## À retenir

- $P(A \cup B) = P(A) + P(B) - P(A \cap B)$ et $P(\bar{A}) = 1 - P(A)$.
- `math.comb` et `math.perm` comptent les combinaisons et les arrangements.
- $P(A \mid B) = P(A \cap B) / P(B)$ ; ne confondez jamais $P(A \mid B)$ et $P(B \mid A)$.
- Indépendance : $P(A \cap B) = P(A) P(B)$.
- Bayes : quand l'événement est rare, la plupart des alertes positives sont fausses.
