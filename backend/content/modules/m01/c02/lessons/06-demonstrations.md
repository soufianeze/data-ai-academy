---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : un validateur de données réutilisable

Un fichier client contient des e-mails et des téléphones à contrôler. Chaque règle est une petite fonction ; une fonction d'orchestration les applique toutes.

```python-run
def email_valide(email):
    return email.count("@") == 1 and "." in email.split("@")[1]

def telephone_valide(tel):
    chiffres = tel.replace(" ", "").replace("+212", "0")
    return chiffres.isdigit() and len(chiffres) == 10

def valider(client, regles):
    """Renvoie la liste des champs invalides selon le dictionnaire champ -> fonction."""
    return [champ for champ, regle in regles.items() if not regle(client[champ])]

REGLES = {"email": email_valide, "telephone": telephone_valide}
clients = [
    {"nom": "Sara", "email": "sara@mail.ma", "telephone": "06 12 34 56 78"},
    {"nom": "Karim", "email": "karim.mail.ma", "telephone": "+212 6 11 22 33 44"},
    {"nom": "Salma", "email": "salma@mail", "telephone": "0612"},
]
for c in clients:
    erreurs = valider(c, REGLES)
    print(f"{c['nom']:<6}", "OK" if not erreurs else f"à corriger : {', '.join(erreurs)}")
```

**Défi** : ajoutez une règle `nom_valide` (au moins deux lettres) dans `REGLES` sans toucher à la fonction `valider`.

## Démonstration 2 : composer des transformations

Un pipeline de nettoyage applique une suite de fonctions à chaque valeur. La liste des étapes est une simple liste de fonctions.

```python-run
def sans_espaces(texte):
    return texte.strip()

def minuscules(texte):
    return texte.lower()

def sans_accents(texte):
    table = str.maketrans("éèêàâîïôûç", "eeeaaiiouc")
    return texte.translate(table)

def appliquer(valeur, etapes):
    for etape in etapes:
        valeur = etape(valeur)          # la sortie d'une étape devient l'entrée de la suivante
    return valeur

PIPELINE = [sans_espaces, minuscules, sans_accents]
villes = ["  Fès", "FÈS ", "Salé", " salé", "Meknès"]
propres = [appliquer(v, PIPELINE) for v in villes]
print(propres)
print(sorted(set(propres)))
```

**Défi** : ajoutez une étape qui met en majuscule la première lettre (`str.capitalize`) : remarquez qu'une méthode peut être passée comme une fonction.

## Démonstration 3 : une file d'attente de tickets en POO

```python-run
class Ticket:
    PRIORITES = {"haute": 1, "normale": 2, "basse": 3}

    def __init__(self, numero, sujet, priorite="normale"):
        self.numero = numero
        self.sujet = sujet
        self.priorite = priorite

    def __repr__(self):
        return f"#{self.numero} [{self.priorite}] {self.sujet}"


class FileSupport:
    def __init__(self):
        self.tickets = []

    def ouvrir(self, sujet, priorite="normale"):
        ticket = Ticket(len(self.tickets) + 1, sujet, priorite)
        self.tickets.append(ticket)
        return ticket

    def suivant(self):
        """Retire et renvoie le ticket le plus prioritaire (le plus ancien en cas d'égalité)."""
        if not self.tickets:
            return None
        ticket = min(self.tickets, key=lambda t: (Ticket.PRIORITES[t.priorite], t.numero))
        self.tickets.remove(ticket)
        return ticket

file = FileSupport()
file.ouvrir("Facture en double")
file.ouvrir("Site inaccessible", "haute")
file.ouvrir("Changer d'adresse", "basse")
file.ouvrir("Paiement refusé", "haute")
while (t := file.suivant()) is not None:
    print("Traitement de", t)
```

**Défi** : ajoutez une méthode `__len__` à `FileSupport` et affichez le nombre de tickets restants après chaque traitement.

## Démonstration 4 : des `dataclass` pour un mini-catalogue

```python-run
from dataclasses import dataclass

@dataclass
class Livre:
    titre: str
    auteur: str
    annee: int
    prix: float

    def est_ancien(self, reference=2000):
        return self.annee < reference

catalogue = [
    Livre("L'Alchimiste", "Paulo Coelho", 1988, 79.0),
    Livre("Sapiens", "Yuval Noah Harari", 2011, 129.0),
    Livre("Le Petit Prince", "Antoine de Saint-Exupéry", 1943, 45.0),
]
anciens = [l.titre for l in catalogue if l.est_ancien()]
plus_cher = max(catalogue, key=lambda l: l.prix)
print(anciens)
print(plus_cher)
print(Livre("Test", "X", 2020, 1.0) == Livre("Test", "X", 2020, 1.0))
```

**Défi** : triez le catalogue par année croissante, puis ajoutez un champ `stock: int = 0` (une valeur par défaut doit être placée après les champs sans défaut).
