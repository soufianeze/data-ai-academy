---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un Word2Vec **skip-gram avec échantillonnage négatif**, programmé en NumPy et entraîné en quelques secondes sur un corpus fictif, puis exploré par plus proches voisins.

```python-run
import numpy as np

rng = np.random.default_rng(0)
groupes = {
    "boisson": (["café", "thé", "chocolat", "tisane"],
                ["je bois un {} chaud le matin", "une tasse de {} bien sucré", "le {} est servi au salon", "il commande un {} au comptoir"]),
    "fruit": (["pomme", "poire", "pêche", "prune"],
              ["je mange une {} bien mûre", "la {} du verger est sucrée", "une tarte à la {} maison", "elle cueille une {} dans l' arbre"]),
    "véhicule": (["voiture", "camionnette", "moto", "berline"],
                 ["il gare sa {} devant le garage", "la {} roule sur l' autoroute", "le moteur de la {} chauffe", "elle conduit sa {} en ville"]),
    "métier": (["avocat", "notaire", "juriste", "huissier"],
               ["le {} rédige le contrat", "un {} conseille son client", "le cabinet du {} est fermé", "le {} plaide au tribunal"]),
}
phrases = []
for _ in range(3000):                                               # 1. un corpus de 3 000 phrases
    mots, modeles = groupes[rng.choice(list(groupes))]
    phrases.append(rng.choice(modeles).format(rng.choice(mots)).split())

vocabulaire = sorted({m for p in phrases for m in p})
idx = {m: i for i, m in enumerate(vocabulaire)}
frequences = np.bincount([idx[m] for p in phrases for m in p], minlength=len(vocabulaire))
fenetre = 2
paires = np.array([(idx[p[i]], idx[p[j]])                         # 2. les paires (mot central, contexte)
                   for p in phrases for i in range(len(p))
                   for j in range(max(0, i - fenetre), min(len(p), i + fenetre + 1)) if i != j])
print(f"{len(vocabulaire)} mots, {len(paires):,} paires d'entraînement")

d, k, taux = 30, 5, 0.05                                          # dimension, négatifs par paire, taux d'apprentissage
W = rng.normal(0, 0.1, (len(vocabulaire), d))                     # embeddings des mots centraux
C = np.zeros((len(vocabulaire), d))                               # embeddings des contextes
p_neg = frequences ** 0.75 / (frequences ** 0.75).sum()           # 3. tirage des négatifs (fréquence^0,75)


def sigmoide(z):
    return 1 / (1 + np.exp(-z))


for epoque in range(3):
    ordre = rng.permutation(len(paires))
    perte_totale = 0.0
    for debut in range(0, len(paires), 256):
        lot = paires[ordre[debut:debut + 256]]
        w, c = lot[:, 0], lot[:, 1]
        neg = rng.choice(len(vocabulaire), (len(lot), k), p=p_neg)   # k contextes tirés au hasard
        Ww, Cc, Cn = W[w], C[c], C[neg]
        s_pos = sigmoide((Ww * Cc).sum(axis=1))                       # 4. probabilité du vrai contexte
        s_neg = sigmoide(np.einsum("bd,bkd->bk", Ww, Cn))             # et des faux
        perte_totale += -(np.log(s_pos + 1e-9).sum() + np.log(1 - s_neg + 1e-9).sum())
        g_pos, g_neg = s_pos - 1, s_neg                               # 5. gradients de la perte
        dW = g_pos[:, None] * Cc + np.einsum("bk,bkd->bd", g_neg, Cn)
        np.add.at(C, c, -taux * g_pos[:, None] * Ww)                  # 6. mises à jour (indices répétés gérés)
        np.add.at(C, neg, -taux * g_neg[..., None] * Ww[:, None, :])
        np.add.at(W, w, -taux * dW)
    print(f"époque {epoque + 1} : perte moyenne {perte_totale / len(paires):.3f}")

E = W / np.linalg.norm(W, axis=1, keepdims=True)                  # 7. normalisation : cosinus = produit scalaire
for mot in ["café", "pomme", "voiture", "avocat"]:
    sim = E @ E[idx[mot]]
    voisins = [(vocabulaire[i], round(float(sim[i]), 2)) for i in np.argsort(-sim) if vocabulaire[i] != mot][:4]
    print(f"{mot:>8} → {voisins}")
```

**Ce qu'il faut remarquer**

- Le modèle n'a jamais reçu les groupes : il a seulement vu que « café » et « thé » partagent leurs contextes (« une tasse de », « chaud »). Leurs vecteurs sont pourtant presque alignés.
- Les mots de contexte les plus typiques (« salon », « tarte », « moteur », « contrat ») arrivent juste après les mots du même groupe.
- Les négatifs sont tirés selon la fréquence **à la puissance 0,75** : les mots fréquents sont un peu moins tirés que leur fréquence brute, les mots rares un peu plus.
- `np.add.at` additionne correctement les mises à jour quand un même mot apparaît plusieurs fois dans un lot (ce que `C[c] -= ...` ne ferait pas).
- Avec `gensim`, le même entraînement tient en une ligne (`Word2Vec(phrases, sg=1, negative=5, window=2, vector_size=30)`) et passe à l'échelle de milliards de mots.
