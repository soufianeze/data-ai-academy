---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Discriminant ou génératif

```python-run
import numpy as np

rng = np.random.default_rng(0)
# deux populations de clients : (panier moyen en euros, visites par mois)
occasionnels = rng.normal([35, 2], [10, 0.8], size=(300, 2))
fideles = rng.normal([80, 9], [15, 2.0], size=(300, 2))

# modèle génératif : une loi normale par groupe, estimée sur les données
modeles = {nom: (x.mean(axis=0), x.std(axis=0)) for nom, x in [("occasionnel", occasionnels), ("fidèle", fideles)]}
for nom, (moyenne, ecart) in modeles.items():
    nouveaux = rng.normal(moyenne, ecart, size=(3, 2))          # on peut ÉCHANTILLONNER de nouveaux clients
    print(f"Clients {nom}s générés :", np.round(nouveaux, 1).tolist())


def densite(x, moyenne, ecart):
    return np.prod(np.exp(-0.5 * ((x - moyenne) / ecart) ** 2) / ecart)


client = np.array([60, 5])
scores = {nom: densite(client, *p) for nom, p in modeles.items()}
total = sum(scores.values())
print("Client (60 €, 5 visites) :", {nom: round(float(s / total), 3) for nom, s in scores.items()})
```

Le même modèle sert à **générer** des clients plausibles et à **classer** un client (par la règle de Bayes). Un modèle discriminant (régression logistique) ne saurait que classer. Les LLM sont des modèles génératifs de texte : ils estiment $P(\text{jeton suivant} \mid \text{contexte})$ et en échantillonnent.

## Une hallucination en miniature

```python-run
import random
from collections import defaultdict

faits = ["Marie Curie est née à Varsovie", "Victor Hugo est né à Besançon", "Louis Pasteur est né à Dole",
         "Claude Monet est né à Paris", "Hector Berlioz est né à La Côte-Saint-André", "Jules Verne est né à Nantes"]
suivants = defaultdict(list)
for f in faits:
    mots = f.split()
    for i in range(len(mots) - 1):
        suivants[mots[i]].append(mots[i + 1])             # modèle bigramme : le mot suivant selon le mot courant


def completer(debut, graine):
    hasard = random.Random(graine)
    mots = debut.split()
    while mots[-1] in suivants:
        mots.append(hasard.choice(suivants[mots[-1]]))
    return " ".join(mots)


for graine in range(4):
    print(completer("Gustave Eiffel est", graine))
```

Le modèle n'a jamais rien appris sur Gustave Eiffel, mais après « est » il a appris que vient « né » ou « née », puis « à », puis une ville : il en choisit une, et la phrase est fluide (avec même, une fois, l'accord féminin appris de « Marie Curie est née »). Gustave Eiffel est en réalité né à Dijon, une ville absente de ce petit corpus. C'est le mécanisme de l'hallucination : la **forme** est apprise bien plus facilement que les **faits**, et rien dans la génération ne distingue ce qui est su de ce qui est inventé. Un vrai LLM est infiniment plus riche, mais sur une question dont il ignore la réponse, il peut faire exactement la même chose.

## Une grille de choix pondérée

```python-run
import pandas as pd

candidats = pd.DataFrame({
    "modele": ["grand modèle par API", "petit modèle par API", "modèle ouvert hébergé en interne"],
    "qualite": [9, 7, 7],
    "cout": [4, 8, 6],
    "latence": [5, 9, 7],
    "confidentialite": [5, 5, 10],
}).set_index("modele")
for cas, poids in {"assistant juridique interne": {"qualite": 0.4, "cout": 0.1, "latence": 0.1, "confidentialite": 0.4},
                   "tri de 3 millions de tickets": {"qualite": 0.3, "cout": 0.4, "latence": 0.2, "confidentialite": 0.1}}.items():
    score = sum(candidats[critere] * p for critere, p in poids.items())
    print(f"{cas:<28} → {score.idxmax()} ({score.max():.1f}/10)")
```

Les notes (de 1 à 10) viennent de mesures sur vos propres exemples et des tarifs ; les **poids** traduisent les priorités du projet. Le même catalogue donne deux choix différents selon le cas d'usage. Une contrainte éliminatoire (« les données ne sortent pas de l'entreprise ») s'applique **avant** la pondération.
