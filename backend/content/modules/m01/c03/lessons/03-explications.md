---
title: Explications et exemples concrets
kind: explications
duration: 50
---

Chaque notion est illustrée par un cas de la vie d'un data analyst. Exécutez les blocs, puis modifiez-les.

## Lire un fichier ligne par ligne et compter

Un serveur web écrit une ligne par requête dans un journal. On compte les erreurs (codes 4xx et 5xx).

```python-run
journal = """2026-12-01 10:02:11 GET /produits 200
2026-12-01 10:02:15 GET /panier 200
2026-12-01 10:03:01 POST /commande 500
2026-12-01 10:04:22 GET /produit/999 404
2026-12-01 10:05:40 GET /produits 200
"""
with open("acces.log", "w", encoding="utf-8") as f:
    f.write(journal)

erreurs = {}
with open("acces.log", encoding="utf-8") as f:
    for ligne in f:
        code = int(ligne.split()[-1])           # le dernier mot de la ligne est le code HTTP
        if code >= 400:
            erreurs[code] = erreurs.get(code, 0) + 1
print(erreurs)
```

## Écrire un rapport texte

```python-run
from pathlib import Path

resultats = {"Rabat": 12500.0, "Fès": 8700.5, "Agadir": 5400.0}
rapport = Path("rapport.txt")
with rapport.open("w", encoding="utf-8") as f:
    f.write("Chiffre d'affaires par ville\n")
    for ville, ca in sorted(resultats.items(), key=lambda p: p[1], reverse=True):
        f.write(f"{ville:<10}{ca:>12.2f} MAD\n")
print(rapport.read_text(encoding="utf-8"))
print(rapport.stat().st_size, "octets")
```

## Lister et filtrer des fichiers avec `glob`

```python-run
from pathlib import Path

entrepot = Path("exports")
entrepot.mkdir(exist_ok=True)
for nom in ["ventes_2026-01.csv", "ventes_2026-02.csv", "clients.json", "notes.txt"]:
    (entrepot / nom).write_text("test", encoding="utf-8")

print(sorted(p.name for p in entrepot.glob("ventes_*.csv")))   # motif avec joker *
print(sorted(p.suffix for p in entrepot.iterdir()))              # tous les fichiers du dossier
```

## Lire un CSV avec séparateur point-virgule et décimales à virgule

```python-run
import csv
import io

contenu = """date;agence;montant
2026-12-01;Rabat;1250,50
2026-12-01;Fès;980
2026-12-02;Rabat;1430,25
"""
# io.StringIO fait passer une chaîne pour un fichier : pratique pour tester
lecteur = csv.DictReader(io.StringIO(contenu), delimiter=";")
total = 0.0
for ligne in lecteur:
    total += float(ligne["montant"].replace(",", "."))
print(f"Total : {total:.2f}")
print(lecteur.fieldnames)
```

## JSON imbriqué : une réponse d'API

```python-run
import json

reponse = '''{"page": 1, "resultats": [
  {"id": 17, "ville": "Rabat", "meteo": {"temp": 21.5, "humidite": 64}},
  {"id": 18, "ville": "Fès", "meteo": {"temp": 27.0, "humidite": 38}}
]}'''
donnees = json.loads(reponse)                      # texte -> dictionnaire
for r in donnees["resultats"]:
    print(r["ville"], r["meteo"]["temp"], "°C")
plus_chaude = max(donnees["resultats"], key=lambda r: r["meteo"]["temp"])
print(json.dumps(plus_chaude, ensure_ascii=False))
```

## Intercepter précisément

```python-run
stocks = {"thé": 12, "amlou": 0}
demandes = [("thé", "3"), ("café", "2"), ("amlou", "deux"), ("thé", "4")]

for produit, quantite in demandes:
    try:
        q = int(quantite)
        reste = stocks[produit] - q
    except KeyError:
        print(f"{produit} : produit inconnu")
    except ValueError:
        print(f"{produit} : quantité illisible ({quantite!r})")
    else:
        stocks[produit] = reste
        print(f"{produit} : sortie de {q}, reste {reste}")
print(stocks)
```

Chaque erreur reçoit un traitement adapté, et le bloc `else` ne s'exécute que lorsque la lecture et le calcul ont réussi.

## `finally` : toujours exécuté

```python-run
def traiter(lignes):
    traitees = 0
    try:
        for ligne in lignes:
            if ligne is None:
                raise ValueError("ligne vide rencontrée")
            traitees += 1
    except ValueError as e:
        print("Arrêt :", e)
    finally:
        print(f"Bilan : {traitees} ligne(s) traitée(s)")   # exécuté avec ou sans erreur

traiter(["a", "b"])
traiter(["a", None, "c"])
```

## Laisser remonter, puis attraper plus haut

Une fonction de bas niveau ne sait pas toujours comment réagir à une erreur. Elle la **laisse remonter** (ou la lève elle-même) ; c'est le programme principal qui décide.

```python-run
import json

def charger_config(texte):
    config = json.loads(texte)                      # peut lever json.JSONDecodeError
    if "seuil" not in config:
        raise KeyError("paramètre obligatoire manquant : seuil")
    return config

for texte in ['{"seuil": 0.8}', '{"seuil": 0.8', '{"mode": "test"}']:
    try:
        print("Configuration :", charger_config(texte))
    except json.JSONDecodeError as e:
        print(f"JSON invalide (ligne {e.lineno}, colonne {e.colno})")
    except KeyError as e:
        print("Configuration incomplète :", e)
```

## Exception métier avec des informations utiles

```python-run
class LigneInvalide(ValueError):
    def __init__(self, numero, motif):
        super().__init__(f"ligne {numero} : {motif}")
        self.numero = numero
        self.motif = motif

def verifier(numero, ligne):
    if not ligne.get("id"):
        raise LigneInvalide(numero, "identifiant manquant")
    if float(ligne["montant"]) < 0:
        raise LigneInvalide(numero, "montant négatif")

rejets = []
for i, ligne in enumerate([{"id": "A1", "montant": "10"}, {"id": "", "montant": "5"},
                           {"id": "A3", "montant": "-2"}], start=1):
    try:
        verifier(i, ligne)
    except LigneInvalide as e:
        rejets.append((e.numero, e.motif))
print(rejets)
print(issubclass(LigneInvalide, ValueError))
```

Hériter de `ValueError` permet à un code qui intercepte déjà `ValueError` de traiter aussi `LigneInvalide`, tout en offrant des attributs précis (`numero`, `motif`).
