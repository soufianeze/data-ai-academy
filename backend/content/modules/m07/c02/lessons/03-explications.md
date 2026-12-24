---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Mots, caractères, sous-mots

```python-run
import re

texte = "Les déménageurs ont déménagé 12 cartons ; le déménagement a coûté 480 €."
mots = re.findall(r"\w+|[^\w\s]", texte)
caracteres = list(texte)
print(f"{len(mots)} jetons-mots :", mots)
print(f"{len(caracteres)} jetons-caractères :", caracteres[:20], "…")

vocabulaire_mots = {"les", "ont", "le", "a", "coûté", "cartons", "déménagement"}
inconnus = [m for m in mots if m.lower() not in vocabulaire_mots and m.isalpha()]
print("Mots inconnus d'un petit vocabulaire de mots :", inconnus)
```

Avec un vocabulaire de mots, « déménageurs » et « déménagé » sont inconnus s'ils n'ont pas été vus, même si « déménagement » l'a été. Avec des caractères, il n'y a plus d'inconnus, mais la séquence est cinq fois plus longue. Les sous-mots partagent les morceaux communs : « déménag », « eurs », « é », « ement ».

## Un BPE pas à pas

```python-run
from collections import Counter

corpus = ["bas", "basse", "bassin", "basson", "bassine", "base", "baser", "bassiste"]
mots = [list(m) + ["</m>"] for m in corpus]                  # </m> marque la fin d'un mot


def compter_paires(mots):
    paires = Counter()
    for m in mots:
        for a, b in zip(m, m[1:]):
            paires[(a, b)] += 1
    return paires


def fusionner(mots, paire):
    nouveaux = []
    for m in mots:
        i, sortie = 0, []
        while i < len(m):
            if i < len(m) - 1 and (m[i], m[i + 1]) == paire:
                sortie.append(m[i] + m[i + 1])
                i += 2
            else:
                sortie.append(m[i])
                i += 1
        nouveaux.append(sortie)
    return nouveaux


fusions = []
for etape in range(6):
    paires = compter_paires(mots)
    meilleure, n = paires.most_common(1)[0]
    fusions.append(meilleure)
    mots = fusionner(mots, meilleure)
    print(f"fusion {etape + 1} : {meilleure} ({n} fois)")
for original, decoupe in zip(corpus, mots):
    print(f"{original:>9} → {decoupe}")
```

Les premières fusions construisent « ba », puis « bas », puis « bass » : les morceaux les plus partagés du corpus. Après six fusions, chaque mot est une suite de quelques sous-mots. Un vrai tokenizer fait des dizaines de milliers de fusions sur des milliards de mots.

## Compter les jetons avec un vrai tokenizer

```python
import tiktoken                                        # pip install tiktoken

encodage = tiktoken.get_encoding("o200k_base")
for texte in ["Le déménagement est prévu.", "The move is scheduled.", "1234567", "anticonstitutionnellement"]:
    ids = encodage.encode(texte)
    print(f"{texte!r:>32} → {len(ids)} jetons : {[encodage.decode([i]) for i in ids]}")

from transformers import AutoTokenizer                 # pip install transformers

tok = AutoTokenizer.from_pretrained("camembert-base")
print(tok.tokenize("Le déménagement est prévu."))      # ['▁Le', '▁déménagement', '▁est', '▁prévu', '.']
```

Chaque modèle a son tokenizer : comptez toujours avec celui du modèle que vous utilisez (les fournisseurs d'API exposent aussi des fonctions de comptage).

## Estimer rapidement

```python-run
def estimer_jetons(texte, caracteres_par_jeton=3.5):
    return round(len(texte) / caracteres_par_jeton)


page = "La présente convention a pour objet de définir les conditions dans lesquelles le prestataire réalise les prestations. " * 12
print(f"{len(page)} caractères, {len(page.split())} mots → environ {estimer_jetons(page)} jetons")
contexte = 128_000
print(f"Environ {contexte // estimer_jetons(page)} pages comme celle-ci tiennent dans un contexte de {contexte:,} jetons")
```

Une estimation par les caractères suffit pour dimensionner (budget, nombre de documents par requête). Pour une décision fine (troncature, facturation), utilisez le vrai tokenizer.
