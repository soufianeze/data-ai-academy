---
title: Explications et exemples concrets
kind: explications
duration: 20
---

## Exemple 1 : une fenêtre glissante dans un budget de jetons

```python-run
def jetons(texte):
    return max(1, round(len(texte) / 4))                          # environ 4 caractères par jeton


def fenetre(messages, budget):
    garde, total = [], 0
    for message in reversed(messages):                            # on part des plus récents
        if total + jetons(message) > budget:
            break
        garde.insert(0, message)
        total += jetons(message)
    return garde, total


messages = [f"Message {i} : " + "contenu " * (3 + i % 4) for i in range(1, 13)]
for budget in [40, 80, 160]:
    garde, total = fenetre(messages, budget)
    print(f"budget {budget:>3} : {len(garde):>2} messages gardés ({total} jetons), du {garde[0].split(' :')[0]} au {garde[-1].split(' :')[0]}")
```

On garde les messages les plus **récents** qui tiennent dans le budget. Tout ce qui sort de la fenêtre est perdu, à moins d'avoir été résumé ou mémorisé : c'est le rôle des deux autres mécanismes.

## Exemple 2 : le score de rappel d'un souvenir

```python-run
import numpy as np

souvenirs = [("Allergique aux arachides", 0.9, 120, 0.05), ("Préfère les réunions le matin", 0.5, 5, 0.62),
             ("A demandé le bilan des ventes de mars", 0.3, 2, 0.70), ("Travaille au service achats", 0.6, 200, 0.10)]
# texte, importance, âge (en interactions), similarité avec la demande « planifie une réunion pour lundi »
print(f"{'souvenir':<40} {'sim.':>5} {'imp.':>5} {'réc.':>5} {'score':>6}")
for texte, importance, age, sim in souvenirs:
    recence = np.exp(-age / 50)
    score = 0.7 * sim + 0.2 * importance + 0.1 * recence
    print(f"{texte:<40} {sim:>5.2f} {importance:>5.2f} {recence:>5.2f} {score:>6.3f}")
```

La **similarité** domine le score, l'**importance** et la **récence** départagent. Le souvenir le plus récent (le bilan des ventes) obtient ici le meilleur score, alors qu'il ne sert à rien pour planifier une réunion : la similarité par mots est trompeuse (« réunion », « demande »…). C'est pourquoi on fixe un **seuil**, on limite le nombre de souvenirs rappelés, et on évalue le rappel sur des exemples. Quant à l'allergie, faible en similarité, elle doit être fournie par le **profil**.

## Exemple 3 : confiner les chemins de fichiers

```python-run
import posixpath

RACINE = "/espace/nora"


def chemin_sur(relatif):
    complet = posixpath.normpath(posixpath.join(RACINE, relatif))
    return complet if complet == RACINE or complet.startswith(RACINE + "/") else None


for p in ["notes.md", "projets/../notes.md", "../paul/notes.md", "/etc/passwd", "projets/./2026/plan.md", "/espace/nora2/x"]:
    print(f"{p:<24} → {chemin_sur(p) or 'REFUSÉ'}")
```

`normpath` résout les `..` et les `.` **avant** la vérification ; sans cela, `projets/../../paul/notes.md` commence bien par la racine mais en sort. Le test `startswith(RACINE + "/")` (avec la barre oblique) évite qu'un dossier voisin comme `/espace/nora2` passe pour un sous-dossier. En production, on ajoute la résolution des liens symboliques et l'on exécute l'agent dans un conteneur aux droits minimaux (module 11).
