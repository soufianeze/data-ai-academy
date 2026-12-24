---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne. Lisez chaque commentaire, prédisez l'affichage, puis exécutez.

## Programme 1 : bulletin de notes vectorisé

```python-run
import numpy as np                                          # convention universelle : np

etudiants = np.array(["Sara", "Mehdi", "Ines", "Karim", "Salma"])
matieres = np.array(["Python", "SQL", "Stats", "Anglais"])
notes = np.array([[15.5, 12.0, 14.0, 16.0],                 # une ligne par étudiant
                  [9.0, 11.5, 8.0, 12.0],                   # une colonne par matière
                  [18.0, 16.5, 17.0, 15.0],
                  [11.0, 7.5, 10.0, 9.5],
                  [13.0, 14.0, 12.5, 18.0]])
coefficients = np.array([3, 2, 2, 1])                       # un coefficient par matière

moyennes = (notes * coefficients).sum(axis=1) / coefficients.sum()   # broadcasting puis somme par ligne
print("Moyennes :", dict(zip(etudiants, moyennes.round(2))))

admis = moyennes >= 10                                      # masque booléen, un par étudiant
print("Admis :", etudiants[admis])                          # sélection des noms par le masque
print(f"Taux de réussite : {admis.mean():.0%}")             # la moyenne d'un masque est une proportion

moyennes_matieres = notes.mean(axis=0)                      # une moyenne par colonne
print("Matière la plus difficile :", matieres[moyennes_matieres.argmin()])

sous_10 = (notes < 10).sum(axis=0)                          # nombre de notes < 10 par matière
print("Notes sous 10 par matière :", dict(zip(matieres, sous_10)))

mentions = np.select(                                       # plusieurs conditions, plusieurs résultats
    [moyennes >= 16, moyennes >= 14, moyennes >= 12, moyennes >= 10],
    ["Très bien", "Bien", "Assez bien", "Passable"],
    default="Ajourné",                                      # valeur si aucune condition n'est vraie
)
classement = np.argsort(-moyennes)                          # indices par moyenne décroissante
for rang, i in enumerate(classement, start=1):
    print(f"{rang}. {etudiants[i]:<6} {moyennes[i]:5.2f}  {mentions[i]}")
```

**Ce qu'il faut remarquer**

- Aucune boucle pour les calculs : seulement pour l'affichage final.
- `np.select` généralise `np.where` à plusieurs conditions, évaluées dans l'ordre.
- `np.argsort(-moyennes)` trie par ordre décroissant en inversant le signe des valeurs.

## Programme 2 : simulation de Monte-Carlo d'un délai de livraison

Une commande passe par trois étapes aux durées incertaines. Quelle est la probabilité de livrer en moins de 5 jours ?

```python-run
import numpy as np

rng = np.random.default_rng(2026)                           # graine : résultats reproductibles
n = 100_000                                                 # nombre de scénarios simulés

preparation = rng.uniform(0.5, 1.5, size=n)                 # entre 12 h et 36 h, uniformément
transport = rng.normal(loc=2.5, scale=0.6, size=n)          # 2,5 jours en moyenne
transport = np.clip(transport, 1, None)                     # jamais moins d'un jour
derniere_etape = rng.exponential(scale=0.7, size=n)         # souvent rapide, parfois très long

total = preparation + transport + derniere_etape            # addition élément par élément des 3 tableaux

print(f"Délai moyen : {total.mean():.2f} jours")
print(f"Médiane : {np.median(total):.2f} | 95e centile : {np.percentile(total, 95):.2f}")
print(f"P(délai < 5 jours) = {(total < 5).mean():.1%}")     # proportion de scénarios favorables
compteurs, bornes = np.histogram(total, bins=[0, 3, 4, 5, 6, 8, 20])
for effectif, debut, fin in zip(compteurs, bornes[:-1], bornes[1:]):
    print(f"  {debut:>2}-{fin:<2} j : {effectif / n:6.1%} " + "#" * int(effectif / n * 60))
```

**Ce qu'il faut remarquer**

- Cent mille scénarios sont simulés en une fraction de seconde, sans aucune boucle.
- `np.clip` borne des valeurs ; `np.percentile` donne le seuil sous lequel tombent 95 % des cas.
- `np.histogram` compte les valeurs par intervalle : l'histogramme textuel vous prépare au chapitre sur la visualisation.
