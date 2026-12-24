---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un pipeline de classification construit **comme ceux de Hugging Face** : un tokenizer qui produit `input_ids` et `attention_mask`, un modèle qui transforme un lot en logits (embeddings moyennés sous le masque puis une couche linéaire, entraînés en NumPy), et une classe `Pipeline` avec ses trois étapes. Seule la taille du modèle diffère.

```python-run
import re
import numpy as np

rng = np.random.default_rng(0)
positifs = ["parfait", "rapide", "excellent", "conforme", "ravi", "solide", "recommande"]
negatifs = ["cassé", "retard", "déçu", "défectueux", "remboursement", "jamais", "lent"]
neutres = ["reçu", "colis", "commande", "produit", "livraison", "article", "taille"]


def avis(etiquette):
    mots = list(rng.choice(neutres, rng.integers(2, 5)))
    if etiquette != 1:
        mots += list(rng.choice(positifs if etiquette == 2 else negatifs, rng.integers(1, 3)))
    return " ".join(rng.permutation(mots))


etiquettes = rng.integers(0, 3, 600)
textes = [avis(e) for e in etiquettes]


class Tokenizer:                                                  # 1. comme AutoTokenizer
    def __init__(self, textes):
        mots = sorted({m for t in textes for m in re.findall(r"\w+", t.lower())})
        self.vocab = {"[PAD]": 0, "[UNK]": 1, **{m: i + 2 for i, m in enumerate(mots)}}

    def __call__(self, textes, max_length=16):
        ids = [[self.vocab.get(m, 1) for m in re.findall(r"\w+", t.lower())][:max_length] for t in textes]
        n = max(len(x) for x in ids)
        return {"input_ids": np.array([x + [0] * (n - len(x)) for x in ids]),
                "attention_mask": np.array([[1] * len(x) + [0] * (n - len(x)) for x in ids])}


class Modele:                                                     # 2. comme AutoModelForSequenceClassification
    def __init__(self, taille_vocab, d, id2label):
        self.E = rng.normal(0, 0.1, (taille_vocab, d))            # embeddings
        self.W = np.zeros((d, len(id2label)))                     # tête de classification
        self.config = {"id2label": id2label}

    def representation(self, input_ids, attention_mask):
        m = attention_mask[..., None]
        return (self.E[input_ids] * m).sum(axis=1) / m.sum(axis=1)   # 3. moyenne des vrais jetons seulement

    def __call__(self, input_ids, attention_mask):
        return self.representation(input_ids, attention_mask) @ self.W   # logits

    def entrainer(self, lot, y, epoques=300, taux=0.5):
        for _ in range(epoques):
            h = self.representation(**lot)
            logits = h @ self.W
            p = np.exp(logits - logits.max(axis=1, keepdims=True))
            p = p / p.sum(axis=1, keepdims=True)
            g = (p - np.eye(self.W.shape[1])[y]) / len(y)              # gradient de l'entropie croisée
            grad_h = g @ self.W.T
            self.W -= taux * h.T @ g
            m = lot["attention_mask"][..., None]
            grad_E = grad_h[:, None, :] * m / m.sum(axis=1, keepdims=True)
            np.add.at(self.E, lot["input_ids"], -taux * grad_E)


class Pipeline:                                                   # 4. comme pipeline("text-classification")
    def __init__(self, modele, tokenizer, batch_size=32):
        self.modele, self.tokenizer, self.batch_size = modele, tokenizer, batch_size

    def preprocess(self, textes):
        return self.tokenizer(textes)

    def _forward(self, entrees):
        return self.modele(**entrees)

    def postprocess(self, logits):
        p = np.exp(logits - logits.max(axis=1, keepdims=True))
        p = p / p.sum(axis=1, keepdims=True)
        return [{"label": self.modele.config["id2label"][int(i)], "score": round(float(s), 3)}
                for i, s in zip(p.argmax(axis=1), p.max(axis=1))]

    def __call__(self, textes):
        ordre = np.argsort([len(t) for t in textes])                # 5. lots de longueurs voisines
        resultats = [None] * len(textes)
        for debut in range(0, len(textes), self.batch_size):
            indices = ordre[debut:debut + self.batch_size]
            sorties = self.postprocess(self._forward(self.preprocess([textes[i] for i in indices])))
            for i, s in zip(indices, sorties):
                resultats[i] = s
        return resultats


tokenizer = Tokenizer(textes[:500])
modele = Modele(len(tokenizer.vocab), d=16, id2label={0: "négatif", 1: "neutre", 2: "positif"})
modele.entrainer(tokenizer(textes[:500]), etiquettes[:500])
classifieur = Pipeline(modele, tokenizer)

predictions = classifieur(textes[500:])
justes = np.mean([p["label"] == modele.config["id2label"][int(e)] for p, e in zip(predictions, etiquettes[500:])])
print(f"Exactitude sur 100 avis de test : {justes:.0%}")
print(classifieur(["colis reçu rapide parfait", "commande jamais reçue déçu", "produit reçu", "zzz inconnu"]))
```

**Ce qu'il faut remarquer**

- La **moyenne sous le masque** : les jetons de padding sont exclus de la représentation. Sans le masque, une phrase courte dans un lot de phrases longues serait noyée sous les `[PAD]`.
- Le pipeline **trie** les textes par longueur pour former ses lots, puis remet les résultats dans l'ordre d'origine.
- « zzz inconnu » ne contient que des mots inconnus (`[UNK]`) : le modèle répond quand même (ici « positif », avec un score de 0,45 seulement). Un vrai tokenizer par sous-mots limite ce cas, mais un modèle répond toujours quelque chose : c'est à vous de prévoir un seuil.
- Les noms `preprocess`, `_forward` et `postprocess` sont ceux de la classe `Pipeline` de `transformers` : pour créer un pipeline personnalisé, on hérite de cette classe et on redéfinit ces méthodes.
