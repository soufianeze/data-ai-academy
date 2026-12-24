---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations exécutables : pourquoi l'attention a besoin des positions, ce que coûte un long contexte, et comment le cache KV accélère la génération.

## Démonstration 1 : sans position, l'ordre est perdu

```python-run
import numpy as np


def auto_attention(X, W_q, W_k, W_v):
    Q, K, V = X @ W_q, X @ W_k, X @ W_v
    s = Q @ K.T / np.sqrt(K.shape[1])
    p = np.exp(s - s.max(axis=1, keepdims=True))
    return (p / p.sum(axis=1, keepdims=True)) @ V


rng = np.random.default_rng(0)
d = 8
vocab = {m: rng.normal(size=d) for m in ["le", "chien", "mord", "l'homme"]}
W_q, W_k, W_v = (rng.normal(size=(d, d)) for _ in range(3))
phrase1 = ["le", "chien", "mord", "l'homme"]
phrase2 = ["l'homme", "mord", "le", "chien"]

for avec_position in [False, True]:
    resumes = []
    for phrase in (phrase1, phrase2):
        X = np.array([vocab[m] for m in phrase])
        if avec_position:
            X = X + np.array([np.sin(np.arange(d) * (p + 1) * 0.7) for p in range(len(phrase))])
        resumes.append(auto_attention(X, W_q, W_k, W_v).mean(axis=0))      # un résumé par phrase
    ecart = np.abs(resumes[0] - resumes[1]).max()
    print(f"{'avec' if avec_position else 'sans'} encodage de position : écart entre les deux phrases {ecart:.2e}")
```

Sans encodage de position, « le chien mord l'homme » et « l'homme mord le chien » donnent **exactement le même résumé** (à la précision des calculs près) : l'auto-attention ne fait que permuter ses sorties quand on permute ses entrées. Avec l'encodage de position, les deux phrases sont distinguées.

**Défi** : vérifiez que, sans position, la sortie de « chien » est la même dans les deux phrases.

## Démonstration 2 : le coût d'un long contexte

```python-run
contextes = [1_000, 8_000, 32_000, 128_000, 1_000_000]
tetes, couches = 32, 32
print(f"{'contexte':>10} | matrice d'attention (une tête, une couche) | toutes têtes et couches")
for n in contextes:
    une = n * n * 2 / 1e9                                  # en Go, nombres sur 2 octets
    print(f"{n:>10,} | {une:>14.3f} Go {'':>26}| {une * tetes * couches:>12,.0f} Go")
```

Multiplier le contexte par 8 multiplie la matrice d'attention par 64. Stocker naïvement toutes les matrices d'attention d'un modèle à 32 couches et 32 têtes demanderait déjà plus de 100 Go pour 8 000 jetons, et environ 2 000 Go pour 32 000 jetons. C'est pourquoi les implémentations modernes (*FlashAttention*) calculent l'attention par blocs sans jamais stocker la matrice entière, et pourquoi les longs contextes restent coûteux en calcul.

**Défi** : avec un coût proportionnel à $n^2$, combien de fois plus cher est un document de 100 pages (environ 50 000 jetons) qu'une page (500 jetons) ?

## Démonstration 3 : le cache KV

Pour générer un texte, un modèle décodeur produit un jeton à la fois. Sans cache, il recalcule les clés et valeurs de tous les jetons précédents à chaque pas ; avec le **cache KV**, il ne calcule que celles du nouveau jeton.

```python-run
import numpy as np

rng = np.random.default_rng(0)
d = 32
W_q, W_k, W_v = (rng.normal(0, d ** -0.5, (d, d)) for _ in range(3))


def attention_derniere_position(q, K, V):
    s = K @ q / np.sqrt(d)
    p = np.exp(s - s.max())
    return (p / p.sum()) @ V


prompt = rng.normal(size=(20, d))
a_generer = 30
sequence = prompt.copy()
cache_K, cache_V = prompt @ W_k, prompt @ W_v
projections_sans, projections_avec = 0, len(prompt)
for pas in range(a_generer):
    projections_sans += len(sequence)                       # sans cache : on reprojette toute la séquence
    K_complet, V_complet = sequence @ W_k, sequence @ W_v
    nouveau = sequence[-1]
    sortie_sans = attention_derniere_position(nouveau @ W_q, K_complet, V_complet)
    sortie_avec = attention_derniere_position(nouveau @ W_q, cache_K, cache_V)
    assert np.allclose(sortie_sans, sortie_avec)            # même résultat
    jeton_suivant = np.tanh(sortie_avec)                    # stand-in du reste du réseau
    sequence = np.vstack([sequence, jeton_suivant])
    cache_K = np.vstack([cache_K, jeton_suivant @ W_k])     # avec cache : une seule projection de plus
    cache_V = np.vstack([cache_V, jeton_suivant @ W_v])
    projections_avec += 1
print(f"Projections de clés et valeurs sans cache : {projections_sans}")
print(f"Projections de clés et valeurs avec cache : {projections_avec}")
print(f"Mémoire du cache : {cache_K.nbytes + cache_V.nbytes:,} octets pour {len(sequence)} jetons")
```

Les résultats sont identiques, mais le cache évite de refaire un travail qui croît à chaque pas. En contrepartie, il occupe de la mémoire proportionnelle à la longueur du contexte, au nombre de couches et à la dimension : pour un grand modèle et un long contexte, le cache KV peut peser plusieurs Go par conversation. C'est l'un des principaux coûts du service d'un LLM.

**Défi** : estimez la taille du cache KV d'un modèle de 32 couches de dimension 4 096, sur 2 octets, pour 8 000 jetons (indice : clés et valeurs, pour chaque couche et chaque jeton).
