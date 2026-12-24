---
title: Explications et exemples concrets
kind: explications
duration: 55
---

Chaque notion est illustrée par un cas de la vie d'un data analyst. Exécutez les blocs, puis modifiez-les.

## `print` ou `return` : la confusion la plus fréquente

```python-run
def moyenne_affichee(valeurs):
    print(sum(valeurs) / len(valeurs))      # affiche, mais ne renvoie rien

def moyenne(valeurs):
    return sum(valeurs) / len(valeurs)      # renvoie une valeur réutilisable

resultat = moyenne_affichee([10, 20])
print("Valeur récupérée :", resultat)       # None !
print("Écart à 12 :", moyenne([10, 20]) - 12)
```

Une fonction qui se contente d'afficher ne peut pas être combinée avec d'autres calculs. Règle simple : les fonctions **calculent et renvoient**, le programme principal **affiche**.

## Une fonction de nettoyage réutilisable

```python-run
def nettoyer_montant(texte):
    """Convertit '1 250,50 MAD' en 1250.5. Renvoie None si la conversion échoue."""
    propre = texte.replace("MAD", "").replace(" ", "").replace(",", ".")
    if propre.replace(".", "", 1).isdigit():
        return float(propre)
    return None

for saisie in ["1 250,50 MAD", "89", " 12,5 ", "N/A"]:
    print(repr(saisie), "->", nettoyer_montant(saisie))
```

La même fonction servira dans le TP sur des centaines de lignes : on la teste une fois, ici, sur des cas représentatifs (format normal, entier, espaces, valeur invalide).

## Valeurs par défaut et arguments nommés

```python-run
def remise(montant, taux=0.10, seuil=500):
    """Applique taux de remise si le montant atteint le seuil."""
    if montant >= seuil:
        return round(montant * (1 - taux), 2)
    return montant

print(remise(800))                    # 720.0 : valeurs par défaut
print(remise(800, taux=0.25))         # seul le taux change
print(remise(300, seuil=200))         # seul le seuil change
```

Les arguments nommés rendent l'appel **auto-documenté** : `remise(800, taux=0.25)` se comprend sans relire la définition.

## Le piège de la valeur par défaut modifiable

```python-run
def ajouter_mauvais(element, panier=[]):
    panier.append(element)
    return panier

print(ajouter_mauvais("thé"))
print(ajouter_mauvais("savon"))     # ['thé', 'savon'] : la liste a survécu à l'appel précédent !

def ajouter(element, panier=None):
    if panier is None:
        panier = []                 # une nouvelle liste à chaque appel
    panier.append(element)
    return panier

print(ajouter("thé"), ajouter("savon"))
```

La valeur par défaut est évaluée **une seule fois**, à la définition de la fonction. Avec une liste, tous les appels partagent donc le même objet.

## Annotations de type et docstrings

```python-run
def taux_conversion(visiteurs: int, acheteurs: int) -> float:
    """Part des visiteurs ayant acheté.

    Args:
        visiteurs: nombre de visiteurs uniques (> 0).
        acheteurs: nombre de visiteurs ayant passé commande.

    Returns:
        Le taux entre 0 et 1.
    """
    return acheteurs / visiteurs

print(taux_conversion(1200, 54))
help(taux_conversion)
```

Les annotations (`: int`, `-> float`) ne sont pas vérifiées à l'exécution : elles documentent et permettent aux éditeurs et à des outils comme *mypy* de détecter des erreurs.

## Trier avec une clé

```python-run
clients = [
    {"nom": "Sara", "ville": "Rabat", "ca": 12500},
    {"nom": "Mehdi", "ville": "Fès", "ca": 8700},
    {"nom": "Ines", "ville": "Rabat", "ca": 15200},
    {"nom": "Karim", "ville": "Agadir", "ca": 8700},
]
par_ca = sorted(clients, key=lambda c: c["ca"], reverse=True)
print([c["nom"] for c in par_ca])

# Tri sur deux critères : CA décroissant puis nom croissant
par_ca_puis_nom = sorted(clients, key=lambda c: (-c["ca"], c["nom"]))
print([c["nom"] for c in par_ca_puis_nom])
```

Un tuple comme clé trie d'abord sur le premier élément, puis sur le second en cas d'égalité. Le signe moins inverse l'ordre d'un critère numérique.

## Une classe pour un compte client

```python-run
class CompteFidelite:
    """Points de fidélité d'un client : 1 point pour 10 MAD dépensés."""

    def __init__(self, client):
        self.client = client
        self.points = 0
        self.historique = []

    def enregistrer_achat(self, montant):
        gagnes = int(montant // 10)
        self.points += gagnes
        self.historique.append(("achat", montant, gagnes))
        return gagnes

    def utiliser(self, points):
        if points > self.points:
            return False                    # refus : solde insuffisant
        self.points -= points
        self.historique.append(("utilisation", 0, -points))
        return True

compte = CompteFidelite("Salma")
compte.enregistrer_achat(254.0)
compte.enregistrer_achat(99.0)
print(compte.points, compte.utiliser(50), compte.utiliser(20), compte.points)
print(compte.historique)
```

L'objet garantit la cohérence de ses données : on ne modifie pas `points` directement, on passe par des méthodes qui appliquent les règles métier.

## `@property` : un attribut calculé

```python-run
class Article:
    def __init__(self, prix_ht, taux_tva=0.20):
        self.prix_ht = prix_ht
        self.taux_tva = taux_tva

    @property
    def prix_ttc(self):                     # se lit comme un attribut, sans parenthèses
        return round(self.prix_ht * (1 + self.taux_tva), 2)

a = Article(100)
print(a.prix_ttc)
a.prix_ht = 150                             # le prix TTC suit automatiquement
print(a.prix_ttc)
```

## Méthodes spéciales : rendre ses objets naturels

```python-run
class Panier:
    def __init__(self):
        self.lignes = []

    def ajouter(self, produit, prix, quantite=1):
        self.lignes.append((produit, prix, quantite))

    def __len__(self):                      # appelée par len(panier)
        return sum(q for _, _, q in self.lignes)

    def __repr__(self):                     # appelée par print(panier)
        return f"Panier({len(self)} articles, {self.total():.2f} MAD)"

    def total(self):
        return sum(p * q for _, p, q in self.lignes)

p = Panier()
p.ajouter("Thé", 45.0, 2)
p.ajouter("Amlou", 85.0)
print(len(p), p)
```

## Héritage : spécialiser sans dupliquer

```python-run
class Capteur:
    def __init__(self, identifiant):
        self.identifiant = identifiant
        self.mesures = []

    def ajouter(self, valeur):
        self.mesures.append(valeur)

    def alerte(self):
        return False

    def __repr__(self):
        return f"{type(self).__name__}({self.identifiant})"


class CapteurTemperature(Capteur):
    SEUIL = 40

    def alerte(self):                       # comportement spécialisé
        return any(m > self.SEUIL for m in self.mesures)


class CapteurHumidite(Capteur):
    def alerte(self):
        return bool(self.mesures) and sum(self.mesures) / len(self.mesures) > 80

t = CapteurTemperature("T-01"); t.ajouter(35); t.ajouter(42)
h = CapteurHumidite("H-07"); h.ajouter(60); h.ajouter(70)
for capteur in [t, h]:
    print(capteur, "alerte" if capteur.alerte() else "normal")
print(isinstance(t, Capteur), isinstance(t, CapteurHumidite))
```

Le code qui parcourt `[t, h]` ne se soucie pas du type exact : il appelle `alerte()` et chaque classe répond à sa manière. C'est le **polymorphisme**.
