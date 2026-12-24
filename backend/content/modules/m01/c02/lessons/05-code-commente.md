---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne. Lisez chaque commentaire, prédisez l'affichage, puis exécutez.

## Programme 1 : une boîte à outils statistique en fonctions

Objectif : regrouper des calculs réutilisables (moyenne, médiane, écart-type, résumé) et les appliquer à plusieurs séries.

```python-run
def moyenne(valeurs):                                   # une fonction = un calcul
    """Moyenne arithmétique d'une liste non vide."""
    return sum(valeurs) / len(valeurs)                  # renvoie le résultat sans l'afficher


def mediane(valeurs):
    """Valeur centrale : la moitié des valeurs est au-dessous, l'autre au-dessus."""
    tries = sorted(valeurs)                             # sorted() renvoie une copie triée
    n = len(tries)
    milieu = n // 2                                     # indice du milieu (division entière)
    if n % 2 == 1:                                      # effectif impair : une seule valeur centrale
        return tries[milieu]
    return (tries[milieu - 1] + tries[milieu]) / 2      # effectif pair : moyenne des deux centrales


def ecart_type(valeurs):
    """Écart-type de population : dispersion moyenne autour de la moyenne."""
    m = moyenne(valeurs)                                # on réutilise la fonction déjà écrite
    variance = sum((x - m) ** 2 for x in valeurs) / len(valeurs)
    return variance ** 0.5                              # racine carrée via l'exposant 0.5


def resume(nom, valeurs, decimales=1):                  # paramètre optionnel pour l'arrondi
    """Renvoie un dictionnaire d'indicateurs prêt à afficher."""
    return {
        "série": nom,
        "n": len(valeurs),
        "moyenne": round(moyenne(valeurs), decimales),
        "médiane": round(mediane(valeurs), decimales),
        "écart-type": round(ecart_type(valeurs), decimales),
    }


series = {                                              # plusieurs séries, même traitement
    "temps de livraison (h)": [24, 36, 22, 48, 30, 26, 72],
    "panier moyen (MAD)": [180, 220, 195, 410, 205, 230],
}
for nom, valeurs in series.items():                     # le programme principal orchestre et affiche
    r = resume(nom, valeurs)
    print(f"{r['série']:<24} n={r['n']}  moyenne={r['moyenne']:>6}  "
          f"médiane={r['médiane']:>6}  écart-type={r['écart-type']:>6}")
```

**Ce qu'il faut remarquer**

- `ecart_type` appelle `moyenne` : on construit des fonctions de plus haut niveau à partir de fonctions simples.
- La médiane résiste aux valeurs extrêmes (72 h, 410 MAD) bien mieux que la moyenne : comparez les deux colonnes.
- `resume` renvoie un dictionnaire ; seul le programme principal décide de la mise en forme.

## Programme 2 : une petite hiérarchie de classes pour des moyens de paiement

Objectif : calculer les frais de différents moyens de paiement sans écrire une cascade de `if`.

```python-run
class MoyenPaiement:                                    # classe parent (générique)
    """Comportement commun à tous les moyens de paiement."""

    nom = "générique"                                   # attribut de classe, partagé par toutes les instances

    def __init__(self, titulaire):
        self.titulaire = titulaire                      # attribut d'instance
        self.operations = []                            # chaque objet a sa propre liste

    def frais(self, montant):                           # comportement par défaut : aucun frais
        return 0.0

    def payer(self, montant):
        total = round(montant + self.frais(montant), 2) # frais() sera celui de la classe réelle
        self.operations.append(total)                   # on garde une trace de l'opération
        return total

    def __repr__(self):
        return f"{self.nom} de {self.titulaire}"


class Carte(MoyenPaiement):                             # Carte hérite de MoyenPaiement
    nom = "carte bancaire"

    def frais(self, montant):                           # redéfinition : 1,5 % du montant
        return montant * 0.015


class Virement(MoyenPaiement):
    nom = "virement"

    def frais(self, montant):                           # frais fixes de 5 MAD
        return 5.0


class Portefeuille(MoyenPaiement):
    nom = "portefeuille mobile"

    def __init__(self, titulaire, solde):
        super().__init__(titulaire)                     # on initialise d'abord la partie commune
        self.solde = solde                              # puis l'attribut spécifique

    def payer(self, montant):                           # on enrichit la méthode du parent
        if montant > self.solde:
            return None                                 # paiement refusé : solde insuffisant
        self.solde -= montant
        return super().payer(montant)                   # le reste du traitement est hérité


moyens = [Carte("Sara"), Virement("Mehdi"), Portefeuille("Ines", solde=300)]
for moyen in moyens:                                    # polymorphisme : même appel, règles différentes
    print(f"{str(moyen):<34} paie 250 MAD -> {moyen.payer(250)}")
print("Second paiement du portefeuille :", moyens[2].payer(100))   # refusé : solde de 50
```

**Ce qu'il faut remarquer**

- Ajouter un nouveau moyen de paiement revient à écrire une nouvelle classe : le code de la boucle ne change pas.
- `super()` permet d'**étendre** une méthode du parent au lieu de la réécrire entièrement.
- `nom` est un **attribut de classe** : il est défini une fois pour toutes les instances, et chaque sous-classe le redéfinit.
