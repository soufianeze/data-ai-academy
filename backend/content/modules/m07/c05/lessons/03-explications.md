---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Préparer un lot : padding et masque d'attention

```python-run
vocabulaire = {"[PAD]": 0, "[CLS]": 1, "[SEP]": 2, "[UNK]": 3, "livraison": 4, "rapide": 5, "produit": 6,
               "cassé": 7, "très": 8, "déçu": 9, "parfait": 10}


def encoder(texte, longueur_max):
    ids = [1] + [vocabulaire.get(m, 3) for m in texte.lower().split()] + [2]    # [CLS] ... [SEP]
    ids = ids[:longueur_max - 1] + [2] if len(ids) > longueur_max else ids      # troncature, [SEP] conservé
    return ids


def lot(textes, longueur_max=8):
    encodes = [encoder(t, longueur_max) for t in textes]
    n = max(len(e) for e in encodes)
    input_ids = [e + [0] * (n - len(e)) for e in encodes]                        # padding à droite
    attention_mask = [[1] * len(e) + [0] * (n - len(e)) for e in encodes]
    return {"input_ids": input_ids, "attention_mask": attention_mask}


resultat = lot(["Livraison rapide", "Produit cassé très très déçu", "Parfait"])
for ligne, masque in zip(resultat["input_ids"], resultat["attention_mask"]):
    print(ligne, masque)
```

Le tokenizer réel produit exactement ce dictionnaire (`input_ids`, `attention_mask`), en tenseurs PyTorch si l'on demande `return_tensors="pt"`. Les jetons spéciaux `[CLS]` et `[SEP]` encadrent la phrase ; la représentation de `[CLS]` sert souvent à la classification. Le mot « Parfait » est connu, mais un mot absent du vocabulaire deviendrait `[UNK]` (3) : les vrais tokenizers le découpent plutôt en sous-mots (chapitre 2).

## Du logit à l'étiquette

```python-run
import numpy as np

id2label = {0: "négatif", 1: "neutre", 2: "positif"}
logits = np.array([[-1.2, 0.3, 2.9],
                   [2.1, 0.4, -1.5],
                   [0.2, 0.5, 0.1]])


def post_traiter(logits, id2label):
    e = np.exp(logits - logits.max(axis=1, keepdims=True))
    probas = e / e.sum(axis=1, keepdims=True)
    return [{"label": id2label[int(p.argmax())], "score": round(float(p.max()), 3)} for p in probas]


for r in post_traiter(logits, id2label):
    print(r)
```

C'est la forme exacte des sorties d'un pipeline de classification. Le troisième exemple montre un score de 0,42 seulement : le modèle hésite. En production, on fixe souvent un **seuil** en dessous duquel la prédiction est envoyée à un humain.

## Choisir dans un catalogue

```python-run
import pandas as pd

catalogue = pd.DataFrame([
    {"modele": "multi-sentiment-large", "langues": "multilingue", "licence": "apache-2.0", "taille_mo": 1100, "telechargements": 520_000},
    {"modele": "camembert-avis-base", "langues": "fr", "licence": "mit", "taille_mo": 440, "telechargements": 85_000},
    {"modele": "distil-avis-fr", "langues": "fr", "licence": "apache-2.0", "taille_mo": 270, "telechargements": 41_000},
    {"modele": "sentiment-fr-recherche", "langues": "fr", "licence": "cc-by-nc-4.0", "taille_mo": 440, "telechargements": 12_000},
    {"modele": "en-sentiment-tiny", "langues": "en", "licence": "apache-2.0", "taille_mo": 60, "telechargements": 900_000},
])
commerciales = {"apache-2.0", "mit", "bsd-3-clause"}
candidats = catalogue[catalogue["langues"].isin(["fr", "multilingue"])
                      & catalogue["licence"].isin(commerciales)
                      & (catalogue["taille_mo"] <= 500)]
print(candidats.sort_values("telechargements", ascending=False).to_string(index=False))
```

Les filtres éliminent d'emblée le modèle anglais, le modèle sous licence **non commerciale** (*nc*) et le modèle trop lourd. Il reste deux candidats, qu'il faudra **évaluer sur vos propres données** : la popularité n'est pas une mesure de qualité pour votre tâche. Sur le Hub, les mêmes filtres existent dans l'interface et via `huggingface_hub.list_models(...)`.

## Le code réel

```python
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch

nom = "cmarkea/distilcamembert-base-sentiment"
tokenizer = AutoTokenizer.from_pretrained(nom)
modele = AutoModelForSequenceClassification.from_pretrained(nom)

lot = tokenizer(["Livraison rapide", "Produit cassé, très déçu"], padding=True, truncation=True,
                max_length=128, return_tensors="pt")
with torch.no_grad():
    logits = modele(**lot).logits
probas = logits.softmax(dim=-1)
for p in probas:
    print(modele.config.id2label[int(p.argmax())], round(float(p.max()), 3))
```
