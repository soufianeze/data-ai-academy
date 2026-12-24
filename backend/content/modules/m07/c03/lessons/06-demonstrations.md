---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations exécutables, chacune avec son propre petit Word2Vec : la polysémie, la recherche par le sens et la visualisation d'un espace d'embeddings.

## Démonstration 1 : un vecteur pour deux sens

Dans ce corpus, « avocat » apparaît à la fois comme métier et comme fruit.

```python-run
import numpy as np

rng = np.random.default_rng(0)
groupes = {
    "boisson": (["café", "thé", "chocolat", "tisane"], ["je bois un {} chaud le matin", "une tasse de {} bien sucré", "le {} est servi au salon"]),
    "fruit": (["pomme", "poire", "pêche", "prune"], ["je mange une {} bien mûre", "la {} du verger est sucrée", "une tarte à la {} maison"]),
    "véhicule": (["voiture", "camionnette", "moto", "berline"], ["il gare sa {} devant le garage", "le moteur de la {} chauffe", "elle conduit sa {} en ville"]),
    "métier": (["avocat", "notaire", "juriste", "huissier"], ["le {} rédige le contrat", "un {} conseille son client", "le {} plaide au tribunal"]),
}
groupes["fruit"][1].append("je mange un {} bien mûr")       # « avocat » devient aussi un fruit
groupes["fruit"][0].append("avocat")
phrases = []
for _ in range(2000):
    mots, modeles = groupes[rng.choice(list(groupes))]
    phrases.append(rng.choice(modeles).format(rng.choice(mots)).split())


def word2vec(phrases, d=30, k=5, taux=0.05, epoques=2):
    vocab = sorted({m for p in phrases for m in p})
    idx = {m: i for i, m in enumerate(vocab)}
    freq = np.bincount([idx[m] for p in phrases for m in p], minlength=len(vocab))
    paires = np.array([(idx[p[i]], idx[p[j]]) for p in phrases for i in range(len(p))
                       for j in range(max(0, i - 2), min(len(p), i + 3)) if i != j])
    W, C = rng.normal(0, 0.1, (len(vocab), d)), np.zeros((len(vocab), d))
    p_neg = freq ** 0.75 / (freq ** 0.75).sum()
    for _ in range(epoques):
        ordre = rng.permutation(len(paires))
        for debut in range(0, len(paires), 256):
            lot = paires[ordre[debut:debut + 256]]
            w, c = lot[:, 0], lot[:, 1]
            neg = rng.choice(len(vocab), (len(lot), k), p=p_neg)
            g_pos = 1 / (1 + np.exp(-(W[w] * C[c]).sum(axis=1))) - 1
            g_neg = 1 / (1 + np.exp(-np.einsum("bd,bkd->bk", W[w], C[neg])))
            dW = g_pos[:, None] * C[c] + np.einsum("bk,bkd->bd", g_neg, C[neg])
            np.add.at(C, c, -taux * g_pos[:, None] * W[w])
            np.add.at(C, neg, -taux * g_neg[..., None] * W[w][:, None, :])
            np.add.at(W, w, -taux * dW)
    return vocab, idx, W / np.linalg.norm(W, axis=1, keepdims=True)


vocab, idx, E = word2vec(phrases)
for autre in ["notaire", "juriste", "poire", "prune", "voiture"]:
    print(f"cos(avocat, {autre:<8}) = {E[idx['avocat']] @ E[idx[autre]]:.2f}")
print(f"cos(notaire, juriste) = {E[idx['notaire']] @ E[idx['juriste']]:.2f}   cos(poire, prune) = {E[idx['poire']] @ E[idx['prune']]:.2f}")
```

« avocat » obtient un vecteur **intermédiaire**, moyennement proche des métiers et moyennement proche des fruits, alors que « notaire » et « juriste » ou « poire » et « prune » restent très proches entre eux. Un embedding statique mélange tous les sens d'un mot ; les Transformers (chapitre 4) produisent un vecteur différent selon le contexte de la phrase.

**Défi** : changez la proportion de phrases où « avocat » est un fruit. Comment évoluent ses deux similarités ?

## Démonstration 2 : chercher par le sens

```python-run
import numpy as np

rng = np.random.default_rng(0)
groupes = {
    "boisson": (["café", "thé", "chocolat", "tisane"], ["je bois un {} chaud le matin", "une tasse de {} bien sucré", "le {} est servi au salon"]),
    "fruit": (["pomme", "poire", "pêche", "prune"], ["je mange une {} bien mûre", "la {} du verger est sucrée", "une tarte à la {} maison"]),
    "véhicule": (["voiture", "camionnette", "moto", "berline"], ["il gare sa {} devant le garage", "le moteur de la {} chauffe", "elle conduit sa {} en ville"]),
    "métier": (["avocat", "notaire", "juriste", "huissier"], ["le {} rédige le contrat", "un {} conseille son client", "le {} plaide au tribunal"]),
}
phrases = []
for _ in range(2000):
    mots, modeles = groupes[rng.choice(list(groupes))]
    phrases.append(rng.choice(modeles).format(rng.choice(mots)).split())


def word2vec(phrases, d=30, k=5, taux=0.05, epoques=2):
    vocab = sorted({m for p in phrases for m in p})
    idx = {m: i for i, m in enumerate(vocab)}
    freq = np.bincount([idx[m] for p in phrases for m in p], minlength=len(vocab))
    paires = np.array([(idx[p[i]], idx[p[j]]) for p in phrases for i in range(len(p))
                       for j in range(max(0, i - 2), min(len(p), i + 3)) if i != j])
    W, C = rng.normal(0, 0.1, (len(vocab), d)), np.zeros((len(vocab), d))
    p_neg = freq ** 0.75 / (freq ** 0.75).sum()
    for _ in range(epoques):
        ordre = rng.permutation(len(paires))
        for debut in range(0, len(paires), 256):
            lot = paires[ordre[debut:debut + 256]]
            w, c = lot[:, 0], lot[:, 1]
            neg = rng.choice(len(vocab), (len(lot), k), p=p_neg)
            g_pos = 1 / (1 + np.exp(-(W[w] * C[c]).sum(axis=1))) - 1
            g_neg = 1 / (1 + np.exp(-np.einsum("bd,bkd->bk", W[w], C[neg])))
            dW = g_pos[:, None] * C[c] + np.einsum("bk,bkd->bd", g_neg, C[neg])
            np.add.at(C, c, -taux * g_pos[:, None] * W[w])
            np.add.at(C, neg, -taux * g_neg[..., None] * W[w][:, None, :])
            np.add.at(W, w, -taux * dW)
    return vocab, idx, W / np.linalg.norm(W, axis=1, keepdims=True)


vocab, idx, E = word2vec(phrases)


def vecteur_texte(texte):
    connus = [E[idx[m]] for m in texte.split() if m in idx]
    v = np.mean(connus, axis=0)
    return v / np.linalg.norm(v)


documents = ["le notaire rédige le contrat", "une tarte à la poire maison", "le moteur de la moto chauffe", "une tasse de thé bien sucré"]
requete = "un juriste conseille"
from sklearn.feature_extraction.text import TfidfVectorizer
tfidf = TfidfVectorizer().fit(documents + [requete])
scores_tfidf = (tfidf.transform(documents) @ tfidf.transform([requete]).T).toarray().ravel()
scores_emb = np.array([vecteur_texte(doc) @ vecteur_texte(requete) for doc in documents])
print(f"Requête : « {requete} »")
for doc, s1, s2 in zip(documents, scores_tfidf, scores_emb):
    print(f"{doc:<34} TF-IDF {s1:.2f} | embeddings {s2:.2f}")
```

La requête « un juriste conseille » ne partage **aucun mot** avec les documents : TF-IDF lui donne un score nul partout. La moyenne des embeddings, elle, reconnaît que « juriste » est proche de « notaire » et classe le bon document en tête. C'est le principe de la **recherche sémantique**, que les modèles d'embeddings de phrases poussent beaucoup plus loin (module 8).

**Défi** : essayez la requête « un chocolat chaud ». Quel document arrive en tête ?

## Démonstration 3 : visualiser l'espace

```python-run
import numpy as np

rng = np.random.default_rng(0)
groupes = {
    "boisson": (["café", "thé", "chocolat", "tisane"], ["je bois un {} chaud le matin", "une tasse de {} bien sucré", "le {} est servi au salon"]),
    "fruit": (["pomme", "poire", "pêche", "prune"], ["je mange une {} bien mûre", "la {} du verger est sucrée", "une tarte à la {} maison"]),
    "véhicule": (["voiture", "camionnette", "moto", "berline"], ["il gare sa {} devant le garage", "le moteur de la {} chauffe", "elle conduit sa {} en ville"]),
    "métier": (["avocat", "notaire", "juriste", "huissier"], ["le {} rédige le contrat", "un {} conseille son client", "le {} plaide au tribunal"]),
}
phrases = []
for _ in range(2000):
    mots, modeles = groupes[rng.choice(list(groupes))]
    phrases.append(rng.choice(modeles).format(rng.choice(mots)).split())


def word2vec(phrases, d=30, k=5, taux=0.05, epoques=2):
    vocab = sorted({m for p in phrases for m in p})
    idx = {m: i for i, m in enumerate(vocab)}
    freq = np.bincount([idx[m] for p in phrases for m in p], minlength=len(vocab))
    paires = np.array([(idx[p[i]], idx[p[j]]) for p in phrases for i in range(len(p))
                       for j in range(max(0, i - 2), min(len(p), i + 3)) if i != j])
    W, C = rng.normal(0, 0.1, (len(vocab), d)), np.zeros((len(vocab), d))
    p_neg = freq ** 0.75 / (freq ** 0.75).sum()
    for _ in range(epoques):
        ordre = rng.permutation(len(paires))
        for debut in range(0, len(paires), 256):
            lot = paires[ordre[debut:debut + 256]]
            w, c = lot[:, 0], lot[:, 1]
            neg = rng.choice(len(vocab), (len(lot), k), p=p_neg)
            g_pos = 1 / (1 + np.exp(-(W[w] * C[c]).sum(axis=1))) - 1
            g_neg = 1 / (1 + np.exp(-np.einsum("bd,bkd->bk", W[w], C[neg])))
            dW = g_pos[:, None] * C[c] + np.einsum("bk,bkd->bd", g_neg, C[neg])
            np.add.at(C, c, -taux * g_pos[:, None] * W[w])
            np.add.at(C, neg, -taux * g_neg[..., None] * W[w][:, None, :])
            np.add.at(W, w, -taux * dW)
    return vocab, idx, W / np.linalg.norm(W, axis=1, keepdims=True)


import matplotlib.pyplot as plt

vocab, idx, E = word2vec(phrases)
centre = E - E.mean(axis=0)
_, _, Vt = np.linalg.svd(centre, full_matrices=False)               # ACP par SVD
plan = centre @ Vt[:2].T
couleurs = {"boisson": "tab:brown", "fruit": "tab:green", "véhicule": "tab:blue", "métier": "tab:red"}
for groupe, (mots, _) in groupes.items():
    for m in mots:
        x, y = plan[idx[m]]
        plt.scatter(x, y, color=couleurs[groupe])
        plt.annotate(m, (x, y), fontsize=9)
plt.title("Les embeddings projetés sur leurs deux premières composantes")
plt.show()
```

Projetés sur leurs deux premières composantes principales, les mots forment quatre groupes nets, alors que le modèle n'a jamais vu les étiquettes des groupes. Sur de vrais embeddings (300 dimensions, des centaines de milliers de mots), on utilise plutôt **t-SNE** ou **UMAP** pour ce type de visualisation, en se souvenant que les distances à grande échelle y sont déformées.

**Défi** : projetez aussi les mots de contexte (« tasse », « moteur », « contrat »). Où se placent-ils ?
