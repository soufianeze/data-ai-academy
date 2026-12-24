---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un tokenizer BPE complet : entraînement sur un corpus, encodage d'un texte nouveau par application des fusions, décodage, et comparaison avec un découpage par mots.

```python-run
import re
from collections import Counter

corpus = """Le locataire doit payer le loyer chaque mois. Le bailleur doit remettre au locataire un logement décent.
Le locataire répond des dégradations survenues pendant la durée du contrat. Le bailleur doit entretenir les locaux.
Le contrat de location est conclu pour une durée de trois ans. Le locataire peut résilier le contrat à tout moment.
Le dépôt de garantie est restitué dans un délai de deux mois. Les charges locatives sont récupérables par le bailleur."""


def pre_decouper(texte):                                          # 1. mots et ponctuation, l'espace collé au mot suivant
    return re.findall(r" ?\w+| ?[^\w\s]", texte)


class BPE:
    def __init__(self, taille_vocabulaire):
        self.taille = taille_vocabulaire
        self.fusions = []                                           # l'ordre des fusions compte

    def entrainer(self, texte):
        frequences = Counter(pre_decouper(texte))                   # 2. on travaille sur les mots distincts
        mots = {m: list(m) for m in frequences}
        self.vocabulaire = sorted({c for m in mots.values() for c in m})
        while len(self.vocabulaire) < self.taille:
            paires = Counter()
            for m, symboles in mots.items():                        # 3. paires pondérées par la fréquence du mot
                for a, b in zip(symboles, symboles[1:]):
                    paires[(a, b)] += frequences[m]
            if not paires:
                break
            (a, b), _ = paires.most_common(1)[0]                    # 4. la paire la plus fréquente
            self.fusions.append((a, b))
            self.vocabulaire.append(a + b)
            for m, symboles in mots.items():                        # 5. on l'applique partout
                mots[m] = self._fusionner(symboles, a, b)
        self.ids = {jeton: i for i, jeton in enumerate(self.vocabulaire)}

    @staticmethod
    def _fusionner(symboles, a, b):
        sortie, i = [], 0
        while i < len(symboles):
            if i < len(symboles) - 1 and symboles[i] == a and symboles[i + 1] == b:
                sortie.append(a + b)
                i += 2
            else:
                sortie.append(symboles[i])
                i += 1
        return sortie

    def decouper(self, texte):                                      # 6. les fusions dans l'ordre appris
        jetons = []
        for mot in pre_decouper(texte):
            symboles = list(mot)
            for a, b in self.fusions:
                symboles = self._fusionner(symboles, a, b)
            jetons += symboles
        return jetons

    def encoder(self, texte):
        return [self.ids.get(j, -1) for j in self.decouper(texte)]   # -1 : caractère jamais vu

    def decoder(self, ids):
        return "".join(self.vocabulaire[i] for i in ids)


bpe = BPE(taille_vocabulaire=120)
bpe.entrainer(corpus)
print(f"Vocabulaire : {len(bpe.vocabulaire)} jetons, dont {len(bpe.fusions)} fusions")
print("Dernières fusions apprises :", ["".join(f) for f in bpe.fusions[-8:]])

phrase = "Le locataire doit restituer les locaux en bon état."
jetons = bpe.decouper(phrase)
print(f"\n{len(jetons)} jetons :", jetons)
ids = bpe.encoder(phrase)
print("Identifiants :", ids)
print("Décodage identique :", bpe.decoder([i for i in ids if i >= 0]) == phrase)
print(f"Par mots : {len(pre_decouper(phrase))} jetons, par caractères : {len(phrase)}")
```

**Ce qu'il faut remarquer**

- Le **pré-découpage** colle l'espace au mot qui suit (« ▁locataire » dans SentencePiece, « Ġlocataire » dans GPT-2) : le décodage restitue ainsi exactement le texte, espaces compris.
- L'entraînement travaille sur les **mots distincts** pondérés par leur fréquence : c'est beaucoup plus rapide que de parcourir tout le corpus.
- Les mots fréquents du corpus (« locataire », « doit ») sont devenus un seul jeton ; « restituer », absent du corpus sous cette forme, se découpe en petits morceaux (« r », « est », « i »…) : avec seulement 93 fusions, le vocabulaire est trop petit. Avec des dizaines de milliers de fusions, les morceaux seraient bien plus longs.
- Un caractère jamais vu donne ici l'identifiant -1 ; les tokenizers par **octets** (GPT, Llama) évitent ce cas en partant des 256 octets possibles.
- Avec les bibliothèques réelles, l'entraînement d'un tokenizer BPE sur des gigaoctets de texte prend quelques minutes :

```python
from tokenizers import Tokenizer, models, pre_tokenizers, trainers

tokenizer = Tokenizer(models.BPE(unk_token="<inconnu>"))
tokenizer.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False)
entraineur = trainers.BpeTrainer(vocab_size=8000, special_tokens=["<inconnu>", "<debut>", "<fin>"])
tokenizer.train(["corpus_juridique.txt"], entraineur)
print(tokenizer.encode("Le locataire doit restituer les locaux.").tokens)
```
