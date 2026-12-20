---
title: Explications et exemples concrets
kind: explications
duration: 60
---

Chaque notion est illustrée par un cas de la vie d'un data analyst. Exécutez les blocs, puis modifiez-les.

## Variables et types : décrire un produit

```python-run
nom_produit = "Thé à la menthe"     # str   : texte
prix_unitaire = 18.5                # float : nombre à virgule (en dirhams)
quantite_en_stock = 42              # int   : nombre entier
en_promotion = False                # bool  : vrai ou faux
fournisseur = None                  # None  : absence de valeur

valeur_stock = prix_unitaire * quantite_en_stock
print(type(prix_unitaire), type(quantite_en_stock), type(en_promotion))
print(f"{nom_produit} : {valeur_stock:.2f} MAD en stock")
```

Les cinq types de base suffisent à décrire la plupart des informations d'une ligne de données : un identifiant (`int`), un libellé (`str`), un montant (`float`), un indicateur (`bool`) et une valeur manquante (`None`).

## Convertir d'un type à l'autre

Les données arrivent souvent sous forme de texte (fichiers, formulaires, API). Il faut les convertir avant de calculer.

```python-run
print(int("42") + 1)                   # texte -> entier
print(float("3,5".replace(",", ".")))  # virgule française -> point décimal
print(str(2026) + " est une année")    # entier -> texte
print(int(3.99), round(3.99))          # int() tronque, round() arrondit
print(bool(0), bool(""), bool("0"))    # seuls les « vides » sont faux
```

> [!WARNING]
> `int("3.5")` échoue : il faut d'abord passer par `float("3.5")`. Et `float("3,5")` échoue aussi tant que la virgule n'est pas remplacée par un point.

## Chaînes de caractères : nettoyer et formater du texte

```python-run
ville_brute = "  casablanca "
ville = ville_brute.strip().title()        # retire les espaces, majuscule initiale
print(f"[{ville}]")

ligne = "2026-03-02;Thé vert;3;45.0"
date, produit, quantite, prix = ligne.split(";")   # découpe sur le séparateur
print(produit, int(quantite) * float(prix))

print(ville[0], ville[-1], ville[0:4])     # premier, dernier, tranche [0, 4[
print("blanca" in ville, len(ville))
```

Les **f-strings** (préfixe `f`) insèrent des valeurs dans un texte et les mettent en forme :

| Format | Exemple | Affichage |
|---|---|---|
| 2 décimales | `f"{1234.5678:.2f}"` | `1234.57` |
| Séparateur de milliers | `f"{1234567:,}"` | `1,234,567` |
| Pourcentage | `f"{0.256:.1%}"` | `25.6%` |
| Largeur fixe | `f"{'Rabat':<10}|"` | `Rabat     |` |

## Listes : une série de valeurs ordonnées

```python-run
ventes = [120, 95, 210, 180, 75]

print(ventes[0], ventes[-1])        # indices : 0 = premier, -1 = dernier
print(ventes[1:3])                  # tranche : indices 1 et 2
print(len(ventes), sum(ventes), min(ventes), max(ventes))
print(sum(ventes) / len(ventes))    # moyenne
print(sorted(ventes, reverse=True)) # copie triée, la liste d'origine ne change pas

ventes.append(130)                  # ajout en fin de liste (la liste est modifiée)
print(ventes, 210 in ventes)
```

## Tuples : des valeurs groupées qui ne changent pas

```python-run
casablanca = (33.57, -7.59)          # latitude, longitude
latitude, longitude = casablanca     # « déballage » en deux variables
print(f"Latitude {latitude}, longitude {longitude}")
```

## Dictionnaires : associer des clés à des valeurs

Un dictionnaire associe une **clé** unique à une **valeur**. C'est la structure idéale pour décrire un enregistrement ou compter des occurrences.

```python-run
produit = {"nom": "Thé vert", "prix": 45.0, "stock": 120}

print(produit["prix"])                   # accès par la clé
print(produit.get("remise", 0))          # get : valeur par défaut si la clé manque
produit["stock"] -= 3                    # modification
produit["categorie"] = "Épicerie"        # ajout d'une clé
for cle, valeur in produit.items():      # parcours des paires clé-valeur
    print(f"{cle:>10} : {valeur}")
```

Une **liste de dictionnaires** représente une table : chaque dictionnaire est une ligne, chaque clé une colonne. C'est exactement ce que pandas manipulera plus tard, en beaucoup plus rapide.

```python-run
clients = [
    {"nom": "Amal", "ville": "Rabat", "achats": 1250.0},
    {"nom": "Driss", "ville": "Fès", "achats": 430.0},
    {"nom": "Hind", "ville": "Rabat", "achats": 2890.5},
]
print(clients[2]["nom"], clients[2]["achats"])
```

## Conditions : décider selon les données

```python-run
temperature = 27

if temperature < 10:
    categorie = "froid"
elif temperature < 20:         # testé seulement si la condition précédente est fausse
    categorie = "doux"
elif temperature < 30:
    categorie = "chaud"
else:
    categorie = "très chaud"
print(categorie)

stock, seuil = 4, 5
if stock == 0:
    print("Rupture")
elif 0 < stock <= seuil:       # comparaison chaînée, très lisible
    print("Réapprovisionner")

statut = "disponible" if stock > 0 else "épuisé"   # expression conditionnelle
print(statut)
```

Les branches sont testées **dans l'ordre** et seule la première vraie est exécutée. L'ordre des `elif` compte donc : placez les conditions les plus restrictives en premier.

En Python, toute valeur peut servir de condition. Sont considérés comme **faux** : `False`, `0`, `0.0`, `""`, `[]`, `{}` et `None`. Tout le reste est **vrai**. On écrit donc `if clients:` plutôt que `if len(clients) > 0:`.

## Boucles `for` : traiter chaque élément

```python-run
ventes = [120, 95, 210, 180, 75]

total = 0                              # motif « accumulateur »
for montant in ventes:
    total += montant
print("Total :", total)

for i in range(3):                     # range(3) produit 0, 1, 2
    print("Itération", i)

villes = ["Rabat", "Fès", "Tanger"]
for rang, ville in enumerate(villes, start=1):   # numéro + élément
    print(rang, ville)

produits = ["Thé", "Café"]
prix = [45.0, 60.0]
for nom, p in zip(produits, prix):     # parcourt deux listes en parallèle
    print(f"{nom} : {p} MAD")
```

Trois motifs reviennent sans cesse en analyse de données :

```python-run
notes = [12, 8, 15, 19, 9, 14]

admis = []                             # motif « filtre »
for n in notes:
    if n >= 10:
        admis.append(n)

effectifs = {}                         # motif « compteur »
for n in notes:
    tranche = "≥ 10" if n >= 10 else "< 10"
    effectifs[tranche] = effectifs.get(tranche, 0) + 1

meilleure = notes[0]                   # motif « recherche du maximum »
for n in notes:
    if n > meilleure:
        meilleure = n

print(admis, effectifs, meilleure)
```

Les **compréhensions de liste** écrivent le motif filtre-transformation en une ligne :

```python-run
ventes = [120, 95, 210, 180, 75]
ttc = [v * 1.2 for v in ventes]                 # transformation
grosses = [v for v in ventes if v >= 150]       # filtre
print(ttc, grosses)
```

## Boucles `while` : répéter tant qu'une condition est vraie

On utilise `while` quand on ne connaît pas à l'avance le nombre de répétitions.

```python-run
epargne = 10_000          # les _ rendent les grands nombres lisibles
objectif = 15_000
annees = 0
while epargne < objectif:
    epargne *= 1.04       # +4 % par an
    annees += 1
print(f"{annees} ans pour atteindre {epargne:,.0f} MAD")
```

`break` arrête immédiatement la boucle ; `continue` passe directement à l'itération suivante.

```python-run
commandes = [250, 0, 410, -5, 980, 120]
for montant in commandes:
    if montant < 0:
        print("Montant négatif : arrêt du traitement")
        break
    if montant == 0:
        continue          # on ignore les commandes vides
    print("Traitement de", montant)
```

> [!WARNING]
> Une boucle `while` dont la condition ne devient jamais fausse tourne indéfiniment. Vérifiez toujours qu'une variable de la condition évolue dans le corps de la boucle. Dans l'éditeur de la plateforme, une exécution trop longue est interrompue automatiquement.

## Lire une erreur sans paniquer

Une erreur affiche une *trace* (traceback). Lisez-la **en partant de la dernière ligne** : elle donne le type d'erreur et un message.

| Erreur | Cause habituelle | Exemple |
|---|---|---|
| `SyntaxError` | code mal écrit (`:` oublié, parenthèse non fermée, `=` au lieu de `==`) | `if x = 3:` |
| `IndentationError` | bloc mal aligné | 3 espaces au lieu de 4 |
| `NameError` | nom inconnu (faute de frappe, variable non définie) | `prnt("ok")` |
| `TypeError` | opération entre types incompatibles | `"3" + 4` |
| `IndexError` | indice hors de la liste | `[1, 2][5]` |
| `KeyError` | clé absente d'un dictionnaire | `{"a": 1}["b"]` |
| `ZeroDivisionError` | division par zéro | `total / 0` |

```python-run
stock = {"thé": 12}
print(stock["café"])   # lisez la dernière ligne de l'erreur, puis corrigez avec .get()
```
