---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Le masque causal

```python-run
import numpy as np

n = 5
scores = np.random.default_rng(0).normal(size=(n, n))       # scores d'attention q·k (fictifs)
masque = np.triu(np.ones((n, n), dtype=bool), k=1)          # True au-dessus de la diagonale
scores = np.where(masque, -np.inf, scores)
poids = np.exp(scores - scores.max(axis=1, keepdims=True))
poids = poids / poids.sum(axis=1, keepdims=True)
print(np.round(poids, 2))
```

La position 0 ne regarde qu'elle-même (poids 1), la position 4 répartit son attention sur les cinq positions. Grâce à ce masque, une seule passe sur une phrase de $n$ jetons fournit $n$ prédictions d'entraînement : chaque position prédit le jeton suivant sans jamais voir la réponse.

## La température

```python-run
import numpy as np

jetons = ["chat", "chien", "oiseau", "poisson", "dragon"]
logits = np.array([3.0, 2.5, 1.0, 0.5, -1.0])


def softmax(z):
    e = np.exp(z - z.max())
    return e / e.sum()


for T in [0.3, 0.7, 1.0, 1.5]:
    p = softmax(logits / T)
    print(f"T = {T:<3} : " + "  ".join(f"{j} {x:.2f}" for j, x in zip(jetons, p)))
```

Diviser les logits par une température **inférieure à 1** creuse les écarts : à 0,3, « chat » prend 84 % de la masse et les trois derniers jetons disparaissent. Une température **supérieure à 1** aplatit la distribution : à 1,5, « oiseau » passe de 7 % à 12 % et même « dragon » a sa chance (3 %). La température 0 correspond, par convention, au choix glouton.

## Top-k et top-p

```python-run
import numpy as np

jetons = np.array(["chat", "chien", "oiseau", "poisson", "dragon", "table"])
probas = np.array([0.42, 0.30, 0.12, 0.08, 0.05, 0.03])

k = 3
garde_k = np.argsort(-probas)[:k]
print("Top-3 :", jetons[garde_k].tolist(), "→ renormalisé :", np.round(probas[garde_k] / probas[garde_k].sum(), 2))

for p in [0.5, 0.9]:
    ordre = np.argsort(-probas)
    cumul = np.cumsum(probas[ordre])
    n = int(np.searchsorted(cumul, p) + 1)                  # le plus petit ensemble qui atteint p
    garde = ordre[:n]
    print(f"Top-p {p} : {jetons[garde].tolist()} (masse {probas[garde].sum():.2f})")
```

Le top-k garde toujours le même nombre de candidats ; le top-p en garde **autant qu'il en faut** pour atteindre la masse $p$ : ici deux candidats pour $p = 0{,}5$, quatre pour $p = 0{,}9$. Sur une distribution très piquée, il n'en garderait qu'un ; quand le modèle hésite, beaucoup plus. Les deux se combinent souvent avec la température.

## La perplexité à la main

```python-run
import numpy as np

# probabilités données par deux modèles aux 4 jetons réels d'une phrase de test
modele_a = np.array([0.20, 0.50, 0.10, 0.40])
modele_b = np.array([0.05, 0.30, 0.02, 0.10])
for nom, p in [("A", modele_a), ("B", modele_b)]:
    perte = -np.log(p).mean()
    print(f"Modèle {nom} : perte {perte:.3f}, perplexité {np.exp(perte):.1f}")
print(f"Uniforme sur 50 000 jetons : perplexité {np.exp(-np.log(1 / 50_000)):,.0f}")
```

Le modèle A hésite en moyenne entre environ 4 jetons, le modèle B entre environ 13 ou 14 : A prédit mieux ce texte. Un modèle qui ne sait rien (distribution uniforme) a une perplexité égale à la taille du vocabulaire.

## Avec la bibliothèque `transformers`

```python
from transformers import AutoModelForCausalLM, AutoTokenizer

nom = "gpt2"                                              # ou un modèle français, voir le chapitre 5
tokenizer = AutoTokenizer.from_pretrained(nom)
modele = AutoModelForCausalLM.from_pretrained(nom)
entree = tokenizer("The contract can be terminated", return_tensors="pt")
sortie = modele.generate(**entree, max_new_tokens=30, do_sample=True, temperature=0.7, top_p=0.9)
print(tokenizer.decode(sortie[0], skip_special_tokens=True))
```
