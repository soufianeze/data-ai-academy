---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi des fonctions ?

Au chapitre 1, vos programmes s'exécutaient de haut en bas, en un seul bloc. Dès qu'un calcul revient plusieurs fois (convertir un prix, nettoyer un texte, calculer une moyenne), copier-coller le code devient dangereux : une correction doit être reportée partout, et un oubli crée des résultats incohérents.

Une **fonction** donne un nom à un traitement. Elle reçoit des **paramètres**, exécute son corps et **renvoie** un résultat. Trois bénéfices :

- **Réutilisation** : on écrit le traitement une fois et on l'appelle autant de fois que nécessaire.
- **Lisibilité** : `prix_ttc = calculer_ttc(prix_ht)` se lit comme une phrase.
- **Testabilité** : une fonction qui reçoit des entrées et renvoie une sortie se vérifie isolément, avec des `assert`.

```python-run
def calculer_ttc(prix_ht, taux_tva=0.20):
    """Renvoie le prix toutes taxes comprises, arrondi au centime."""
    return round(prix_ht * (1 + taux_tva), 2)

print(calculer_ttc(100))          # taux par défaut : 20 %
print(calculer_ttc(100, 0.10))    # taux réduit passé en position
print(calculer_ttc(taux_tva=0.07, prix_ht=50))   # arguments nommés : l'ordre n'importe plus
```

## 2. Anatomie d'une fonction

```python
def nom_de_la_fonction(param1, param2=valeur_par_defaut):
    """Docstring : ce que fait la fonction, ce qu'elle reçoit, ce qu'elle renvoie."""
    # corps indenté
    return resultat
```

| Élément | Rôle |
|---|---|
| `def` | mot-clé qui **définit** la fonction (rien n'est exécuté à ce moment) |
| paramètres | noms locaux qui recevront les valeurs passées à l'appel |
| valeur par défaut | utilisée quand l'argument est omis ; les paramètres avec défaut viennent **après** les autres |
| docstring | chaîne de documentation, lue par `help()` et par les éditeurs |
| `return` | renvoie une valeur et **termine** la fonction ; sans `return`, la fonction renvoie `None` |

Une fonction peut renvoyer plusieurs valeurs : Python les regroupe dans un **tuple**, que l'on peut « déballer ».

```python-run
def min_max_moyenne(valeurs):
    return min(valeurs), max(valeurs), sum(valeurs) / len(valeurs)

bas, haut, moyenne = min_max_moyenne([12, 15, 9, 18])
print(bas, haut, moyenne)
```

## 3. Paramètres : positionnels, nommés, `*args`, `**kwargs`

- **Positionnels** : associés dans l'ordre (`calculer_ttc(100, 0.1)`).
- **Nommés** : associés par leur nom (`calculer_ttc(prix_ht=100)`), plus lisibles pour les options.
- **`*args`** : collecte un nombre variable d'arguments positionnels dans un tuple.
- **`**kwargs`** : collecte des arguments nommés supplémentaires dans un dictionnaire.

```python-run
def total(*montants, devise="MAD"):
    return f"{sum(montants):.2f} {devise}"

def fiche(nom, **infos):
    details = ", ".join(f"{cle}={valeur}" for cle, valeur in infos.items())
    return f"{nom} ({details})"

print(total(120, 80.5, 45))
print(total(10, 20, devise="EUR"))
print(fiche("Nadia", ville="Rabat", poste="analyste"))
```

> [!WARNING]
> Ne jamais utiliser un objet **modifiable** (liste, dictionnaire) comme valeur par défaut : `def ajouter(x, liste=[])` partage la **même** liste entre tous les appels. Utilisez `liste=None`, puis `if liste is None: liste = []` dans le corps.

## 4. Portée des variables

Une variable créée dans une fonction est **locale** : elle n'existe que pendant l'appel. Python cherche un nom dans l'ordre **L**ocal, **E**nglobant, **G**lobal, **B**uilt-in (règle LEGB).

```python-run
taux = 0.20                     # variable globale

def prix_ttc(prix):
    montant = prix * (1 + taux) # taux est lu dans la portée globale
    return montant

print(prix_ttc(50))
# print(montant)  -> NameError : montant n'existe que dans la fonction
```

Une fonction peut **lire** une variable globale, mais l'affecter crée une variable locale. Le mot-clé `global` existe, mais une bonne pratique est de tout passer en paramètre et de tout renvoyer avec `return` : la fonction devient **pure** (même entrée, même sortie, aucun effet de bord), donc prévisible et testable.

## 5. Les fonctions sont des valeurs

En Python, une fonction est un objet comme un autre : on peut la ranger dans une variable, la passer en argument ou la renvoyer. Les **lambdas** sont des fonctions anonymes d'une seule expression, idéales comme clé de tri.

```python-run
produits = [("Thé", 45.0), ("Amlou", 85.0), ("Savon", 25.0)]
par_prix = sorted(produits, key=lambda p: p[1], reverse=True)
print(par_prix)

prix_ttc = list(map(lambda p: round(p[1] * 1.2, 2), produits))
chers = list(filter(lambda p: p[1] > 40, produits))
print(prix_ttc, chers)
```

Les compréhensions de liste (`[f(x) for x in ... if ...]`) remplacent souvent `map` et `filter` avec plus de lisibilité.

## 6. La programmation orientée objet

Quand des données et les traitements qui les concernent vont toujours ensemble, on les regroupe dans une **classe**. Une classe est un **plan** ; chaque **objet** (ou **instance**) construit à partir de ce plan possède ses propres **attributs** (données) et partage les **méthodes** (fonctions) de la classe.

```python-run
class Produit:
    """Un produit vendu en boutique."""

    def __init__(self, nom, prix, stock=0):    # constructeur, appelé à la création
        self.nom = nom                          # attributs propres à chaque objet
        self.prix = prix
        self.stock = stock

    def valeur_stock(self):                     # méthode : une fonction attachée à l'objet
        return self.prix * self.stock

    def __repr__(self):                         # représentation lisible de l'objet
        return f"Produit({self.nom!r}, {self.prix}, stock={self.stock})"

the = Produit("Thé vert", 45.0, 12)
savon = Produit("Savon noir", 25.0)
print(the, the.valeur_stock())
print(savon.stock)
```

- `self` désigne l'objet sur lequel la méthode est appelée : `the.valeur_stock()` équivaut à `Produit.valeur_stock(the)`.
- Les méthodes dont le nom est entouré de doubles tirets bas (`__init__`, `__repr__`, `__len__`, `__eq__`…) sont des **méthodes spéciales** : Python les appelle automatiquement dans certaines situations (création, affichage, `len()`, `==`).

## 7. Les quatre piliers de la POO

| Pilier | Idée | En Python |
|---|---|---|
| Encapsulation | regrouper données et comportements, contrôler l'accès | attributs, méthodes, convention `_prive`, `@property` |
| Abstraction | exposer une interface simple, cacher les détails | méthodes publiques bien nommées |
| Héritage | une classe enfant réutilise et spécialise une classe parent | `class Enfant(Parent):`, `super()` |
| Polymorphisme | des objets différents répondent au même message | même nom de méthode, comportement propre à chaque classe |

```python-run
class Employe:
    def __init__(self, nom, salaire_mensuel):
        self.nom = nom
        self.salaire_mensuel = salaire_mensuel

    def cout_annuel(self):
        return self.salaire_mensuel * 12


class Manager(Employe):                         # Manager hérite d'Employe
    def __init__(self, nom, salaire_mensuel, prime):
        super().__init__(nom, salaire_mensuel)  # réutilise le constructeur du parent
        self.prime = prime

    def cout_annuel(self):                      # redéfinition (polymorphisme)
        return super().cout_annuel() + self.prime


equipe = [Employe("Sara", 9000), Manager("Karim", 15000, 20000)]
for personne in equipe:
    print(personne.nom, personne.cout_annuel())   # chaque objet applique sa propre règle
```

## 8. Les classes de données

Beaucoup de classes servent surtout à porter des données. Le décorateur `@dataclass` écrit pour vous `__init__`, `__repr__` et `__eq__` à partir des annotations de type.

```python-run
from dataclasses import dataclass, field

@dataclass
class Commande:
    client: str
    montant: float
    articles: list = field(default_factory=list)   # défaut modifiable : via default_factory

c1 = Commande("Ines", 320.0, ["thé", "amlou"])
c2 = Commande("Ines", 320.0, ["thé", "amlou"])
print(c1)
print(c1 == c2)        # __eq__ compare les champs
```

## À retenir

- Une fonction a **une** responsabilité, un nom qui la décrit (verbe à l'infinitif) et une docstring.
- `return` renvoie une valeur ; `print` ne fait qu'afficher. Une fonction de calcul **renvoie**, le programme principal **affiche**.
- Préférez les fonctions pures et les paramètres explicites aux variables globales.
- Une classe regroupe des données (attributs) et des comportements (méthodes) ; `self` désigne l'objet courant.
- L'héritage évite la duplication ; le polymorphisme permet de traiter des objets différents de façon uniforme.
