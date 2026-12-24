---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations sur un modèle de langage trigramme entraîné sur 2 500 descriptions de meubles. Le modèle est bien plus simple qu'un GPT, mais il produit lui aussi une distribution du mot suivant : les réglages de génération et la perplexité s'y comportent de la même façon.

## Démonstration 1 : l'effet de la température

```python-run
import numpy as np
from collections import Counter, defaultdict

rng = np.random.default_rng(361)
sujets = ["ce fauteuil", "cette lampe", "ce canapé", "cette table", "ce bureau", "cette chaise", "ce tapis", "cette étagère"]
qualites = ["robuste", "élégant", "confortable", "compact", "léger", "moderne", "durable", "pratique"]
matieres = ["en chêne massif", "en métal brossé", "en lin naturel", "en velours", "en rotin", "en verre trempé"]
usages = ["pour le salon", "pour le bureau", "pour la chambre", "pour les petits espaces", "pour la terrasse"]
finales = ["livré monté", "facile à entretenir", "garanti cinq ans", "fabriqué en France", "disponible en trois coloris"]


def description():
    s = [rng.choice(sujets), "est", rng.choice(qualites)]
    if rng.random() < 0.7:
        s += ["et", rng.choice(qualites)]
    s += [rng.choice(matieres)]
    if rng.random() < 0.6:
        s += [",", "idéal", rng.choice(usages)]
    if rng.random() < 0.5:
        s += [",", rng.choice(finales)]
    return " ".join(s).split() + ["."]


corpus = [description() for _ in range(3000)]
entrainement, test = corpus[:2500], corpus[2500:]
vocab = sorted({m for p in entrainement for m in p})
V = len(vocab)


def compter(phrases, n):                                    # comptes des n-grammes : contexte → mot suivant
    c = defaultdict(Counter)
    for p in phrases:
        m = ["<d>"] * (n - 1) + p
        for i in range(n - 1, len(m)):
            c[tuple(m[i - n + 1:i])][m[i]] += 1
    return c


def distribution(c, contexte, k=0.1):                        # lissage additif : aucun mot n'a une probabilité nulle
    ctx = c[tuple(contexte)]
    comptes = np.array([ctx[m] for m in vocab], dtype=float) + k
    return comptes / comptes.sum()


def generer(c, temperature=1.0, top_k=None, top_p=None, maxi=25):
    m = ["<d>", "<d>"]
    while len(m) < maxi + 2:
        p = distribution(c, m[-2:])
        logits = np.log(p) / temperature
        ordre = np.argsort(-logits)
        if top_k is not None:
            logits[ordre[top_k:]] = -np.inf
        if top_p is not None:
            q = np.exp(logits - logits.max()); q = q / q.sum()
            n = int(np.searchsorted(np.cumsum(q[ordre]), top_p) + 1)
            logits[ordre[n:]] = -np.inf
        q = np.exp(logits - logits.max())
        mot = vocab[rng.choice(V, p=q / q.sum())]
        m.append(mot)
        if mot == ".":
            break
    return m[2:]


trigrammes_vus = {tuple(p[i:i + 3]) for p in entrainement for i in range(len(p) - 2)}


def mesurer(phrases):
    valides = np.mean([all(tuple(p[i:i + 3]) in trigrammes_vus for i in range(len(p) - 2)) for p in phrases])
    bigrammes = [tuple(p[i:i + 2]) for p in phrases for i in range(len(p) - 1)]
    return valides, len(set(bigrammes)) / len(bigrammes)


modele = compter(entrainement, 3)
for T in [0.2, 0.7, 1.0, 1.5, 2.5]:
    phrases = [generer(modele, temperature=T) for _ in range(200)]
    v, div = mesurer(phrases)
    print(f"T = {T:<3} : {v:.0%} de phrases plausibles | diversité des bigrammes {div:.2f}")
print("Exemple à T = 0.2 :", " ".join(generer(modele, temperature=0.2)))
print("Exemple à T = 2.5 :", " ".join(generer(modele, temperature=2.5)))
```

On mesure deux choses sur 200 descriptions générées : la part de phrases **plausibles** (tous leurs trigrammes existent dans le corpus) et la **diversité** (part de bigrammes distincts). Jusqu'à 0,7, presque toutes les phrases sont plausibles mais la diversité est faible (0,03 à 0,05). À 1, une phrase sur cinq contient déjà un enchaînement jamais vu ; à 2,5, presque plus aucune n'est plausible (« ce bureau disponible compact . »). Le bon réglage dépend de l'usage : fiabilité pour une fiche technique, variété pour des accroches publicitaires.

**Défi** : tracez les deux courbes (plausibilité et diversité) pour des températures de 0,1 à 3.

## Démonstration 2 : top-k et top-p à haute température

```python-run
import numpy as np
from collections import Counter, defaultdict

rng = np.random.default_rng(361)
sujets = ["ce fauteuil", "cette lampe", "ce canapé", "cette table", "ce bureau", "cette chaise", "ce tapis", "cette étagère"]
qualites = ["robuste", "élégant", "confortable", "compact", "léger", "moderne", "durable", "pratique"]
matieres = ["en chêne massif", "en métal brossé", "en lin naturel", "en velours", "en rotin", "en verre trempé"]
usages = ["pour le salon", "pour le bureau", "pour la chambre", "pour les petits espaces", "pour la terrasse"]
finales = ["livré monté", "facile à entretenir", "garanti cinq ans", "fabriqué en France", "disponible en trois coloris"]


def description():
    s = [rng.choice(sujets), "est", rng.choice(qualites)]
    if rng.random() < 0.7:
        s += ["et", rng.choice(qualites)]
    s += [rng.choice(matieres)]
    if rng.random() < 0.6:
        s += [",", "idéal", rng.choice(usages)]
    if rng.random() < 0.5:
        s += [",", rng.choice(finales)]
    return " ".join(s).split() + ["."]


corpus = [description() for _ in range(3000)]
entrainement, test = corpus[:2500], corpus[2500:]
vocab = sorted({m for p in entrainement for m in p})
V = len(vocab)


def compter(phrases, n):                                    # comptes des n-grammes : contexte → mot suivant
    c = defaultdict(Counter)
    for p in phrases:
        m = ["<d>"] * (n - 1) + p
        for i in range(n - 1, len(m)):
            c[tuple(m[i - n + 1:i])][m[i]] += 1
    return c


def distribution(c, contexte, k=0.1):                        # lissage additif : aucun mot n'a une probabilité nulle
    ctx = c[tuple(contexte)]
    comptes = np.array([ctx[m] for m in vocab], dtype=float) + k
    return comptes / comptes.sum()


def generer(c, temperature=1.0, top_k=None, top_p=None, maxi=25):
    m = ["<d>", "<d>"]
    while len(m) < maxi + 2:
        p = distribution(c, m[-2:])
        logits = np.log(p) / temperature
        ordre = np.argsort(-logits)
        if top_k is not None:
            logits[ordre[top_k:]] = -np.inf
        if top_p is not None:
            q = np.exp(logits - logits.max()); q = q / q.sum()
            n = int(np.searchsorted(np.cumsum(q[ordre]), top_p) + 1)
            logits[ordre[n:]] = -np.inf
        q = np.exp(logits - logits.max())
        mot = vocab[rng.choice(V, p=q / q.sum())]
        m.append(mot)
        if mot == ".":
            break
    return m[2:]


trigrammes_vus = {tuple(p[i:i + 3]) for p in entrainement for i in range(len(p) - 2)}


def mesurer(phrases):
    valides = np.mean([all(tuple(p[i:i + 3]) in trigrammes_vus for i in range(len(p) - 2)) for p in phrases])
    bigrammes = [tuple(p[i:i + 2]) for p in phrases for i in range(len(p) - 1)]
    return valides, len(set(bigrammes)) / len(bigrammes)


modele = compter(entrainement, 3)
for nom, reglage in [("T = 2.0 seul", {}), ("T = 2.0, top-k = 3", {"top_k": 3}), ("T = 2.0, top-p = 0.9", {"top_p": 0.9}),
                     ("T = 2.0, top-p = 0.5", {"top_p": 0.5})]:
    phrases = [generer(modele, temperature=2.0, **reglage) for _ in range(200)]
    v, div = mesurer(phrases)
    print(f"{nom:<22} : {v:.0%} plausibles | diversité {div:.2f}")
```

À température 2, le tirage pioche souvent dans la longue traîne des mots improbables. Le **top-k** à 3 coupe cette traîne et rétablit la plausibilité (82 %). Le **top-p** à 0,9, lui, n'aide presque pas : il est calculé **après** la température, sur une distribution déjà aplatie où il faut presque tous les mots pour atteindre 90 % de la masse. Avec 0,5, il redevient efficace. Leçon pratique : avec une température élevée, il faut un top-p plus bas ; la plupart des fournisseurs conseillent de régler l'un **ou** l'autre.

**Défi** : avec top-p 0,9, quelle température maximale garde au moins 95 % de phrases plausibles ?

## Démonstration 3 : la perplexité selon l'ordre du modèle

```python-run
import numpy as np
from collections import Counter, defaultdict

rng = np.random.default_rng(361)
sujets = ["ce fauteuil", "cette lampe", "ce canapé", "cette table", "ce bureau", "cette chaise", "ce tapis", "cette étagère"]
qualites = ["robuste", "élégant", "confortable", "compact", "léger", "moderne", "durable", "pratique"]
matieres = ["en chêne massif", "en métal brossé", "en lin naturel", "en velours", "en rotin", "en verre trempé"]
usages = ["pour le salon", "pour le bureau", "pour la chambre", "pour les petits espaces", "pour la terrasse"]
finales = ["livré monté", "facile à entretenir", "garanti cinq ans", "fabriqué en France", "disponible en trois coloris"]


def description():
    s = [rng.choice(sujets), "est", rng.choice(qualites)]
    if rng.random() < 0.7:
        s += ["et", rng.choice(qualites)]
    s += [rng.choice(matieres)]
    if rng.random() < 0.6:
        s += [",", "idéal", rng.choice(usages)]
    if rng.random() < 0.5:
        s += [",", rng.choice(finales)]
    return " ".join(s).split() + ["."]


corpus = [description() for _ in range(3000)]
entrainement, test = corpus[:2500], corpus[2500:]
vocab = sorted({m for p in entrainement for m in p})
V = len(vocab)


def compter(phrases, n):                                    # comptes des n-grammes : contexte → mot suivant
    c = defaultdict(Counter)
    for p in phrases:
        m = ["<d>"] * (n - 1) + p
        for i in range(n - 1, len(m)):
            c[tuple(m[i - n + 1:i])][m[i]] += 1
    return c


def distribution(c, contexte, k=0.1):                        # lissage additif : aucun mot n'a une probabilité nulle
    ctx = c[tuple(contexte)]
    comptes = np.array([ctx[m] for m in vocab], dtype=float) + k
    return comptes / comptes.sum()


def perplexite(c, n, phrases):
    log_p, total = 0.0, 0
    for p in phrases:
        m = ["<d>"] * (n - 1) + p
        for i in range(n - 1, len(m)):
            log_p += np.log(distribution(c, m[i - n + 1:i])[vocab.index(m[i])])
            total += 1
    return np.exp(-log_p / total)


print(f"Vocabulaire : {V} mots ; un modèle uniforme aurait une perplexité de {V}")
for n in [1, 2, 3, 4]:
    print(f"Modèle à {n}-grammes : perplexité {perplexite(compter(entrainement, n), n, test):.2f}")
```

Le modèle unigramme ignore le contexte et hésite entre une quarantaine de mots (perplexité 38,6) ; dès qu'il voit le mot précédent (bigrammes), la perplexité s'effondre. Passer aux 4-grammes n'aide plus : les contextes deviennent trop rares pour être bien estimés. C'est la limite des n-grammes que les Transformers dépassent, en partageant l'information entre contextes grâce aux embeddings.

**Défi** : faites varier le lissage `k` (0,01, 0,1, 1). Quel ordre en profite le plus ?
