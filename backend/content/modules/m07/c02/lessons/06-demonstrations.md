---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations exécutables : la taille du vocabulaire face à la longueur des séquences, le surcoût d'une langue absente de l'entraînement du tokenizer, et la troncature silencieuse.

## Démonstration 1 : vocabulaire et longueur des séquences

```python-run
import re
from collections import Counter


def pre_decouper(texte):
    return re.findall(r" ?\w+| ?[^\w\s]", texte)


def entrainer_bpe(texte, n_fusions):
    frequences = Counter(pre_decouper(texte))
    mots = {m: list(m) for m in frequences}
    fusions = []
    for _ in range(n_fusions):
        paires = Counter()
        for m, s in mots.items():
            for a, b in zip(s, s[1:]):
                paires[(a, b)] += frequences[m]
        if not paires:
            break
        (a, b), _ = paires.most_common(1)[0]
        fusions.append((a, b))
        for m, s in mots.items():
            i, sortie = 0, []
            while i < len(s):
                if i < len(s) - 1 and s[i] == a and s[i + 1] == b:
                    sortie.append(a + b)
                    i += 2
                else:
                    sortie.append(s[i])
                    i += 1
            mots[m] = sortie
    return fusions


def compter(texte, fusions):
    total = 0
    for mot in pre_decouper(texte):
        s = list(mot)
        for a, b in fusions:
            i, sortie = 0, []
            while i < len(s):
                if i < len(s) - 1 and s[i] == a and s[i + 1] == b:
                    sortie.append(a + b)
                    i += 2
                else:
                    sortie.append(s[i])
                    i += 1
            s = sortie
        total += len(s)
    return total


phrases = ["le client signale une panne de connexion depuis hier soir", "la facture du mois dernier comporte une erreur de montant",
           "le technicien doit intervenir pour remplacer le compteur", "le client souhaite résilier son contrat avant la fin",
           "une coupure de courant a touché tout le quartier hier", "le conseiller a promis un geste commercial sur la facture"]
entrainement = " ".join(phrases * 3)
nouveau = "le technicien signale une erreur sur le compteur du client depuis la coupure"
for n in [0, 25, 100, 250, 500]:
    fusions = entrainer_bpe(entrainement, n)
    print(f"{n:>4} fusions → {compter(nouveau, fusions):>3} jetons pour la phrase nouvelle")
print(f"Par mots : {len(pre_decouper(nouveau))} jetons")
```

Plus le vocabulaire est grand, plus les séquences sont courtes : dès 250 fusions, chaque mot de la phrase est un seul jeton, comme avec un découpage par mots. Mais un grand vocabulaire alourdit la couche d'embeddings et la couche de sortie du modèle, et chaque jeton rare y est vu moins souvent pendant l'entraînement. Les modèles actuels choisissent entre 32 000 et 200 000 jetons.

**Défi** : ajoutez à la phrase nouvelle un mot jamais vu, comme « débranchement ». Combien de jetons coûte-t-il selon le nombre de fusions ?

## Démonstration 2 : le surcoût d'une autre langue

On entraîne un BPE sur un corpus **français** et on compte les jetons de la même information en français, en anglais et en allemand.

```python-run
import re
from collections import Counter


def pre_decouper(texte):
    return re.findall(r" ?\w+| ?[^\w\s]", texte)


def bpe(texte, n_fusions):
    frequences = Counter(pre_decouper(texte))
    mots = {m: tuple(m) for m in frequences}
    fusions = []
    for _ in range(n_fusions):
        paires = Counter()
        for m, s in mots.items():
            for a, b in zip(s, s[1:]):
                paires[(a, b)] += frequences[m]
        if not paires:
            break
        (a, b), _ = paires.most_common(1)[0]
        fusions.append((a, b))
        mots = {m: tuple(appliquer(list(s), a, b)) for m, s in mots.items()}
    return fusions


def appliquer(s, a, b):
    i, sortie = 0, []
    while i < len(s):
        if i < len(s) - 1 and s[i] == a and s[i + 1] == b:
            sortie.append(a + b)
            i += 2
        else:
            sortie.append(s[i])
            i += 1
    return sortie


def compter(texte, fusions):
    total = 0
    for mot in pre_decouper(texte):
        s = list(mot)
        for a, b in fusions:
            s = appliquer(s, a, b)
        total += len(s)
    return total


corpus_fr = ("le client demande le remboursement de sa commande car le produit est arrivé cassé . "
             "le service client répond que la commande sera remboursée sous dix jours . "
             "la livraison de la nouvelle commande est prévue pour la semaine prochaine . ") * 5
fusions = bpe(corpus_fr, 300)
versions = {
    "français": "le client demande le remboursement de la commande car le produit est cassé .",
    "anglais": "the customer requests a refund for the order because the product is broken .",
    "allemand": "der Kunde verlangt eine Rückerstattung der Bestellung weil das Produkt kaputt ist .",
}
for langue, texte in versions.items():
    n = compter(texte, fusions)
    print(f"{langue:<9} : {len(texte):>3} caractères → {n:>3} jetons ({len(texte) / n:.1f} caractères par jeton)")
```

Le tokenizer, entraîné sur du français, découpe l'anglais et l'allemand en morceaux bien plus petits : la même information coûte quatre à cinq fois plus de jetons. Les grands tokenizers, entraînés surtout sur de l'anglais, font subir ce surcoût (en plus modéré) au français, et beaucoup plus fortement aux langues peu représentées : plus de coût, plus de latence, moins de contexte utile.

**Défi** : ajoutez quelques phrases anglaises au corpus d'entraînement. Que devient le nombre de jetons de la version anglaise ? et celui de la version française ?

## Démonstration 3 : la troncature silencieuse

```python-run
def tronquer(jetons, limite, strategie):
    if len(jetons) <= limite:
        return jetons
    if strategie == "fin":
        return jetons[:limite]                                     # le comportement par défaut de nombreux outils
    moitie = limite // 2
    return jetons[:moitie] + ["…"] + jetons[-(limite - moitie - 1):]   # garder le début et la fin


contrat = ("Article 1 objet du contrat . " * 6 + "Article 2 durée de trois ans . " * 6 +
           "Article 9 résiliation sans frais avec un préavis de un mois .").split()
print(f"Contrat : {len(contrat)} jetons")
for strategie in ["fin", "début et fin"]:
    garde = tronquer(contrat, 60, strategie)
    print(f"{strategie:<13} → {len(garde)} jetons, la clause de résiliation est-elle gardée ? {'préavis' in garde}")
```

Quand un texte dépasse la limite, beaucoup d'outils coupent **la fin**, sans erreur : la clause de résiliation, à la fin du contrat, disparaît, et le modèle répondra « le contrat ne prévoit pas de résiliation ». Vérifiez toujours la longueur avant l'envoi, et préférez découper le document en morceaux pertinents (module 8, chunking et RAG).

**Défi** : écrivez une stratégie qui garde en priorité les phrases contenant des mots-clés de la question posée.
