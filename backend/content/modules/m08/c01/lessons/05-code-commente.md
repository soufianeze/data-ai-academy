---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un modèle génératif complet, au niveau des caractères : il apprend sur une liste de communes françaises (fictive, inspirée des terminaisons courantes) et invente de nouveaux noms. On mesure ensuite ce que tout modèle génératif doit contrôler : la **plausibilité** de ce qu'il produit, sa **nouveauté** (crée-t-il ou recopie-t-il ?) et l'effet de la **température**.

```python-run
import numpy as np
from collections import Counter, defaultdict

rng = np.random.default_rng(3)
debuts = ["Saint-Ger", "Beau", "Roche", "Clair", "Font", "Lang", "Mar", "Brou", "Ver", "Pon", "Cha", "Sau",
          "Mou", "Bel", "Tour", "Lau", "Gour", "Pra", "Vil", "Cor"]
fins = ["ville", "court", "mont", "lieu", "fort", "champ", "ac", "ay", "ières", "elles", "euil", "ange", "ois", "ignac", "eron"]
communes = sorted({f"{rng.choice(debuts)}{rng.choice(fins)}" for _ in range(180)})   # 1. le corpus : 300 combinaisons possibles
print(f"{len(communes)} communes d'entraînement, par exemple {communes[:4]}")

ORDRE = 3
comptes = defaultdict(Counter)
for nom in communes:                                              # 2. comptes : 3 caractères → caractère suivant
    texte = "^" * ORDRE + nom + "$"                               # ^ marque le début, $ la fin
    for i in range(ORDRE, len(texte)):
        comptes[texte[i - ORDRE:i]][texte[i]] += 1


def generer(temperature=1.0, maxi=20):
    texte = "^" * ORDRE
    while len(texte) < maxi + ORDRE:
        suivants = comptes[texte[-ORDRE:]]
        caracteres = list(suivants)
        logits = np.log(np.array([suivants[c] for c in caracteres], dtype=float)) / temperature   # 3. température
        p = np.exp(logits - logits.max())
        c = caracteres[rng.choice(len(caracteres), p=p / p.sum())]
        if c == "$":                                              # 4. le modèle décide lui-même de s'arrêter
            break
        texte += c
    return texte[ORDRE:]


connus = set(communes)
for T in [0.5, 1.0, 2.0]:
    noms = [generer(T) for _ in range(300)]
    nouveaux = [n for n in noms if n not in connus]               # 5. nouveauté : absent du corpus
    plausibles = [n for n in nouveaux if any(n.startswith(d) and n[len(d):] in fins for d in debuts)]   # début + fin connus
    distincts = len(set(noms)) / len(noms)
    print(f"T = {T} : {len(nouveaux) / len(noms):.0%} nouveaux, dont {len(plausibles) / max(1, len(nouveaux)):.0%} bien formés"
          f" | {distincts:.0%} de noms distincts | exemples : {nouveaux[:4]}")
```

**Ce qu'il faut remarquer**

- À **basse température** (0,5), 82 % des noms produits sont **recopiés** du corpus : c'est la **mémorisation**, un risque réel des grands modèles, qui peuvent restituer mot pour mot des données personnelles ou des textes protégés. Seuls 41 % des noms sont distincts : le modèle répète ses favoris.
- En montant la température, la **nouveauté** augmente (41 % de noms nouveaux à 2,0) et la part de nouveaux noms bien formés aussi (15 %, comme « Corvillieu ») ; mais la majorité des créations restent mal formées (« Vilcourmontay »).
- Le modèle ne voit que **3 caractères** de contexte : après « Beau », il ne sait plus qu'il a déjà choisi un début, et enchaîne parfois deux débuts ou s'arrête trop tôt (« Font »). Un LLM, avec des milliers de jetons de contexte, garde la cohérence à grande échelle : c'est ce que l'attention apporte.
- La fin de séquence (`$`) est un caractère comme un autre : le modèle apprend aussi **quand s'arrêter**, comme un LLM apprend son jeton de fin.
- Mesurer **nouveauté** et **qualité** est la version miniature de l'évaluation d'un modèle génératif : une simple exactitude ne suffit pas, il faut juger ce qui est **créé**, et vérifier qu'il ne recopie pas ses données.
