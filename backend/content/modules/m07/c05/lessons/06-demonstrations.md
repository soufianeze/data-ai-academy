---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations sur les mécanismes qui font la différence en production : la formation des lots, le regroupement des entités nommées et la troncature des textes longs.

## Démonstration 1 : le coût du padding

```python-run
import numpy as np

rng = np.random.default_rng(5)
longueurs = np.clip(rng.lognormal(mean=3.5, sigma=0.8, size=2000).astype(int), 3, 512)   # longueurs en jetons


def jetons_calcules(longueurs, taille_lot):
    total = 0
    for debut in range(0, len(longueurs), taille_lot):
        lot = longueurs[debut:debut + taille_lot]
        total += lot.max() * len(lot)                       # chaque lot est complété jusqu'à son plus long texte
    return total


utiles = longueurs.sum()
for nom, ordre in [("ordre d'arrivée", longueurs), ("trié par longueur", np.sort(longueurs))]:
    total = jetons_calcules(ordre, 32)
    print(f"{nom:<18} : {total:>9,} jetons calculés, dont {1 - utiles / total:.0%} de padding")
```

Dans l'ordre d'arrivée, chaque lot est complété jusqu'au plus long de ses 32 textes : 75 % des calculs portent sur du padding. Trier par longueur avant de former les lots divise le travail par plus de trois (6 % de padding seulement), sans rien changer aux résultats. Les pipelines et le `Trainer` de Hugging Face proposent ce regroupement (`group_by_length=True`).

**Défi** : comparez des lots de 8, 32 et 128 textes. Comment évolue le gain du tri ?

## Démonstration 2 : regrouper les entités nommées

Un modèle de reconnaissance d'entités prédit une étiquette **par jeton** au format BIO : `B-` début d'entité, `I-` suite, `O` hors entité. Le pipeline regroupe ensuite ces étiquettes en entités (`aggregation_strategy="simple"`).

```python-run
jetons = ["Mme", "Claire", "Dupont", "a", "commandé", "chez", "Meubles", "du", "Nord", "à", "Lille", "le", "3", "mars"]
etiquettes = ["O", "B-PER", "I-PER", "O", "O", "O", "B-ORG", "I-ORG", "I-ORG", "O", "B-LOC", "O", "B-DATE", "I-DATE"]
scores = [0.99, 0.98, 0.97, 0.99, 0.99, 0.99, 0.91, 0.62, 0.88, 0.99, 0.95, 0.99, 0.81, 0.86]


def regrouper(jetons, etiquettes, scores):
    entites, courante = [], None
    for jeton, etiquette, score in zip(jetons, etiquettes, scores):
        if etiquette.startswith("B-") or (etiquette.startswith("I-") and (courante is None or courante["type"] != etiquette[2:])):
            if courante:
                entites.append(courante)
            courante = {"type": etiquette[2:], "mots": [jeton], "scores": [score]}
        elif etiquette.startswith("I-"):
            courante["mots"].append(jeton)
            courante["scores"].append(score)
        else:
            if courante:
                entites.append(courante)
            courante = None
    if courante:
        entites.append(courante)
    return [{"entite": e["type"], "texte": " ".join(e["mots"]), "score": round(sum(e["scores"]) / len(e["scores"]), 2)} for e in entites]


for e in regrouper(jetons, etiquettes, scores):
    print(e)
```

Le score d'une entité est la moyenne de ceux de ses jetons : « Meubles du Nord » obtient 0,80 car le modèle a hésité sur « du ». Un `I-` qui ne suit pas une entité du même type ouvre une nouvelle entité, comme le fait la stratégie `simple`. Avec des sous-mots, il faut aussi recoller les morceaux d'un même mot avant de regrouper : c'est ce que font les stratégies `first`, `average` et `max`.

**Défi** : remplacez l'étiquette de « du » par `O`. Que devient l'entité ?

## Démonstration 3 : ce que la troncature fait perdre

Un modèle de type BERT lit au plus 512 jetons. Sur un fonds de courriels de réclamation, où se trouve la demande réelle ?

```python-run
import numpy as np

rng = np.random.default_rng(8)
longueurs = np.clip(rng.lognormal(mean=5.6, sigma=0.6, size=5000).astype(int), 40, 4000)
position_demande = (rng.beta(5, 2, size=5000) * longueurs).astype(int)     # la demande arrive plutôt en fin de message

for limite in [128, 256, 512, 1024]:
    tronques = (longueurs > limite).mean()
    perdus = (position_demande >= limite).mean()
    print(f"Limite {limite:>4} jetons : {tronques:.0%} des courriels tronqués, demande perdue dans {perdus:.0%} des cas")
print(f"Longueur médiane : {np.median(longueurs):.0f} jetons")
```

Avec la limite de 512 jetons, 14 % des courriels sont coupés et la demande, souvent formulée à la fin, disparaît dans 6 % des cas : peu en apparence, mais ce sont justement les réclamations les plus longues, souvent les plus importantes. Avec un modèle limité à 256 jetons, la perte monte à près d'un tiers. Trois parades : garder la **fin** plutôt que le début quand la structure du texte s'y prête, découper en **fenêtres glissantes** et agréger les prédictions (le projet de ce chapitre), ou choisir un modèle à contexte plus long.

**Défi** : si l'on garde les 256 premiers et les 256 derniers jetons, quelle part des demandes est perdue ?
