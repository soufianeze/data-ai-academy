---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un simulateur d'architecture : on décrit chaque composant par sa latence (une loi log-normale, pour reproduire la longue traîne des services réels), son coût et sa probabilité d'échec, puis on fait passer 20 000 requêtes pour mesurer la latence au 95ᵉ percentile, le coût mensuel et le taux d'erreur. On compare trois architectures : de base, avec cache, avec cache et routage entre deux modèles.

```python-run
from dataclasses import dataclass
import numpy as np


@dataclass
class Composant:                                                     # 1. un composant du flux
    nom: str
    mediane_ms: float
    dispersion: float = 0.3                                          # écart-type du logarithme : la longue traîne
    cout: float = 0.0                                                # euros par appel
    p_echec: float = 0.0

    def appeler(self, rng, n):
        latence = self.mediane_ms * np.exp(rng.normal(0, self.dispersion, n))
        echec = rng.random(n) < self.p_echec
        return latence, echec


def simuler(architecture, n=20_000, taux_cache=0.0, part_grand=None, graine=0):
    rng = np.random.default_rng(graine)
    latence, cout, echec = np.zeros(n), np.zeros(n), np.zeros(n, dtype=bool)
    en_cache = rng.random(n) < taux_cache                            # 2. les requêtes servies par le cache
    difficile = rng.random(n) < (part_grand or 0)                    # 3. les requêtes routées vers le grand modèle
    for c in architecture:
        l, e = c.appeler(rng, n)
        concerne = np.ones(n, dtype=bool)
        if c.nom != "API":                                           # 4. seule l'API est traversée par les requêtes en cache
            concerne &= ~en_cache
        if c.nom == "petit LLM":
            concerne &= ~difficile
        if c.nom == "grand LLM":
            concerne &= difficile if part_grand is not None else True
        latence += np.where(concerne, l, 0)
        cout += np.where(concerne, c.cout, 0)
        echec |= concerne & e
    return {"p50": np.percentile(latence, 50), "p95": np.percentile(latence, 95),
            "cout_mois": cout.mean() * 8000 * 30, "erreurs": echec.mean()}


API = Composant("API", 40, 0.2)
RAG = [Composant("embedding", 40, 0.3, 0.00002), Composant("recherche", 30, 0.4), Composant("reranking", 180, 0.3, 0.0004)]
GRAND = Composant("grand LLM", 2600, 0.45, 0.0162, 0.004)            # 5. latence de la réponse complète
PETIT = Composant("petit LLM", 900, 0.4, 0.0021, 0.004)

architectures = {
    "base (grand modèle)": ([API, *RAG, GRAND], {}),
    "base + cache (30 %)": ([API, *RAG, GRAND], {"taux_cache": 0.3}),
    "cache + routage (15 % grand)": ([API, *RAG, PETIT, GRAND], {"taux_cache": 0.3, "part_grand": 0.15}),
}
print(f"{'architecture':<30} {'p50':>7} {'p95':>7} {'coût/mois':>10} {'erreurs':>8}")
for nom, (composants, options) in architectures.items():
    r = simuler(composants, **options)
    print(f"{nom:<30} {r['p50']:>5.0f}ms {r['p95']:>5.0f}ms {r['cout_mois']:>9.0f}€ {r['erreurs']:>8.2%}")
```

**Ce qu'il faut remarquer**

- La **dispersion** log-normale crée l'écart entre médiane et 95ᵉ percentile : on dimensionne sur le p95, jamais sur la moyenne.
- Le **cache** (30 % des requêtes) baisse le coût de 30 % et la médiane de 2,9 s à 2,3 s, mais à peine le p95 (5,7 s à 5,3 s) : les requêtes lentes sont justement celles qui ne sont pas en cache.
- Le **routage** vers un petit modèle divise encore le coût par 3,5 (797 € par mois) et ramène le p95 à 3,1 s ; il ne vaut que si la qualité tient, ce que seule une évaluation par catégorie de question peut dire.
- Le taux d'erreur cumule les échecs des composants traversés : il baisse avec le cache (0,34 % à 0,22 %), simplement parce que moins de requêtes appellent le modèle.
- Ce simulateur ne remplace pas une mesure réelle, mais il permet de comparer des options **avant** de les construire, et de savoir quoi mesurer.
