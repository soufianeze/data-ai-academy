---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : fusionner des exports mensuels

```python-run
import csv
from pathlib import Path

dossier = Path("exports_mensuels")
dossier.mkdir(exist_ok=True)
donnees = {"2026-10": [("Rabat", 1200), ("Fès", 800)],
           "2026-11": [("Rabat", 1500), ("Agadir", 600)],
           "2026-12": [("Fès", 950), ("Rabat", 1700)]}
for mois, lignes in donnees.items():
    with (dossier / f"ventes_{mois}.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["ville", "montant"])
        w.writerows(lignes)

consolide = []
for chemin in sorted(dossier.glob("ventes_*.csv")):
    mois = chemin.stem.removeprefix("ventes_")
    with chemin.open(newline="", encoding="utf-8") as f:
        for ligne in csv.DictReader(f, delimiter=";"):
            consolide.append({"mois": mois, "ville": ligne["ville"], "montant": int(ligne["montant"])})
print(len(consolide), "lignes consolidées")
print(consolide[:3])
```

**Défi** : écrivez le tableau consolidé dans `consolide.csv` avec `csv.DictWriter`.

## Démonstration 2 : un fichier de configuration avec valeurs par défaut

```python-run
import json
from pathlib import Path

DEFAUTS = {"separateur": ";", "encodage": "utf-8", "seuil_alerte": 1000}

def charger_parametres(chemin):
    chemin = Path(chemin)
    try:
        utilisateur = json.loads(chemin.read_text(encoding="utf-8"))
    except FileNotFoundError:
        print(f"{chemin.name} absent : paramètres par défaut")
        utilisateur = {}
    return {**DEFAUTS, **utilisateur}      # les valeurs de l'utilisateur écrasent les défauts

Path("parametres.json").write_text('{"seuil_alerte": 1500}', encoding="utf-8")
print(charger_parametres("parametres.json"))
print(charger_parametres("inexistant.json"))
```

**Défi** : interceptez aussi `json.JSONDecodeError` pour revenir aux paramètres par défaut si le fichier est corrompu.

## Démonstration 3 : réessayer une opération fragile

Les accès réseau ou disque échouent parfois de façon passagère. On réessaie quelques fois avant d'abandonner.

```python-run
import random

random.seed(7)

def telecharger():
    if random.random() < 0.6:
        raise ConnectionError("serveur indisponible")
    return "données reçues"

def avec_reessais(fonction, tentatives=4):
    for essai in range(1, tentatives + 1):
        try:
            resultat = fonction()
        except ConnectionError as e:
            print(f"Tentative {essai} échouée : {e}")
        else:
            print(f"Réussite à la tentative {essai}")
            return resultat
    raise ConnectionError(f"échec après {tentatives} tentatives")

print(avec_reessais(telecharger))
```

**Défi** : changez la graine (`random.seed`) jusqu'à obtenir un échec définitif, puis interceptez-le dans le programme principal.

## Démonstration 4 : un gestionnaire de contexte maison

`with` fonctionne avec tout objet qui définit `__enter__` et `__exit__`. On peut s'en servir pour chronométrer un traitement ou garantir une action finale.

```python-run
import time

class Chrono:
    def __init__(self, etape):
        self.etape = etape

    def __enter__(self):
        self.debut = time.perf_counter()
        return self

    def __exit__(self, type_erreur, erreur, trace):
        duree = (time.perf_counter() - self.debut) * 1000
        statut = "échec" if erreur else "succès"
        print(f"[{self.etape}] {statut} en {duree:.1f} ms")
        return False          # False : une éventuelle erreur continue sa remontée

with Chrono("somme"):
    total = sum(range(200_000))

try:
    with Chrono("conversion"):
        int("N/A")
except ValueError:
    print("Erreur interceptée après le chronométrage")
```

**Défi** : faites renvoyer `True` à `__exit__` et observez la différence : l'erreur est alors « avalée ».
