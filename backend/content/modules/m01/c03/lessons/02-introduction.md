---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Pourquoi les fichiers et les erreurs vont ensemble

Dans un vrai projet data, les données ne sont pas tapées dans le code : elles arrivent sous forme de **fichiers** (exports CSV d'un ERP, fichiers JSON d'une API, journaux texte d'un serveur). Et ces fichiers sont rarement parfaits : ligne tronquée, séparateur inattendu, valeur « N/A » dans une colonne numérique, fichier absent le lundi matin…

Un programme professionnel doit donc savoir **lire et écrire** des fichiers, mais aussi **réagir aux erreurs** sans s'arrêter brutalement. C'est l'objet de ce chapitre.

## 2. Ouvrir un fichier : `open` et les modes

```python
fichier = open("notes.txt", mode="r", encoding="utf-8")
contenu = fichier.read()
fichier.close()
```

| Mode | Signification | Si le fichier existe | S'il n'existe pas |
|---|---|---|---|
| `"r"` | lecture (par défaut) | lu depuis le début | `FileNotFoundError` |
| `"w"` | écriture | **vidé** puis réécrit | créé |
| `"a"` | ajout (*append*) | écriture à la fin | créé |
| `"x"` | création exclusive | `FileExistsError` | créé |
| `"b"` | binaire (`"rb"`, `"wb"`) | octets bruts (images, Parquet…) | — |

> [!IMPORTANT]
> Précisez **toujours** `encoding="utf-8"` pour les fichiers texte. Sans lui, Python utilise l'encodage par défaut du système (souvent différent sous Windows) et les accents deviennent illisibles : « Fès » devient « FÃ¨s ».

## 3. `with` : le gestionnaire de contexte

Oublier `close()` (ou planter avant de l'atteindre) laisse le fichier ouvert : données non écrites, fichier verrouillé. L'instruction `with` ferme le fichier **automatiquement**, quoi qu'il arrive dans le bloc.

```python-run
with open("journal.txt", "w", encoding="utf-8") as f:
    f.write("Import démarré\n")
    f.write("120 lignes lues\n")

with open("journal.txt", "a", encoding="utf-8") as f:
    print("Import terminé", file=f)      # print sait aussi écrire dans un fichier

with open("journal.txt", encoding="utf-8") as f:
    for numero, ligne in enumerate(f, start=1):   # un fichier se parcourt ligne par ligne
        print(numero, ligne.rstrip("\n"))
```

Parcourir le fichier ligne par ligne (`for ligne in f`) ne charge qu'une ligne à la fois en mémoire : c'est la bonne méthode pour les gros fichiers. `f.read()` charge tout le contenu, `f.readlines()` renvoie la liste de toutes les lignes.

## 4. `pathlib` : des chemins indépendants du système

Windows sépare les dossiers par `\`, Linux et macOS par `/`. Le module `pathlib` gère ces différences pour vous : l'opérateur `/` assemble les morceaux d'un chemin.

```python-run
from pathlib import Path

dossier = Path("donnees") / "2026"
dossier.mkdir(parents=True, exist_ok=True)       # crée les dossiers manquants, sans erreur s'ils existent
chemin = dossier / "ventes_janvier.csv"
chemin.write_text("jour;montant\n01;1250\n02;980\n", encoding="utf-8")

print(chemin, chemin.exists())
print(chemin.name, chemin.stem, chemin.suffix, chemin.parent)
print(chemin.read_text(encoding="utf-8").splitlines())
print(sorted(p.name for p in Path("donnees").rglob("*.csv")))   # recherche récursive
```

## 5. Les formats CSV et JSON

**CSV** (*Comma-Separated Values*) : un tableau en texte, une ligne par enregistrement, des colonnes séparées par `,` ou `;` (fréquent en France et au Maroc, où la virgule est le séparateur décimal). Le module `csv` gère les séparateurs, les guillemets et les retours à la ligne dans les valeurs.

```python-run
import csv

lignes = [{"ville": "Rabat", "ca": 12500}, {"ville": "Fès", "ca": 8700}]
with open("ca.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["ville", "ca"], delimiter=";")
    writer.writeheader()
    writer.writerows(lignes)

with open("ca.csv", newline="", encoding="utf-8") as f:
    for ligne in csv.DictReader(f, delimiter=";"):
        print(ligne, type(ligne["ca"]))         # attention : tout est lu comme du texte
```

**JSON** (*JavaScript Object Notation*) : le format des API web et des fichiers de configuration. Il représente directement les dictionnaires, listes, textes, nombres, booléens et `null` (`None`).

```python-run
import json

config = {"source": "erp", "seuil_alerte": 0.8, "villes": ["Rabat", "Fès"], "actif": True, "contact": None}
texte = json.dumps(config, ensure_ascii=False, indent=2)    # objet Python -> texte JSON
print(texte)
with open("config.json", "w", encoding="utf-8") as f:
    json.dump(config, f, ensure_ascii=False, indent=2)       # objet Python -> fichier
with open("config.json", encoding="utf-8") as f:
    relu = json.load(f)                                       # fichier -> objet Python
print(relu == config, relu["villes"][1])
```

Retenez les quatre fonctions : `dump`/`load` pour les **fichiers**, `dumps`/`loads` pour les **chaînes** (le *s* signifie *string*).

## 6. Les exceptions

Quand Python rencontre une situation qu'il ne peut pas traiter, il **lève une exception** : un objet qui décrit l'erreur et interrompt le programme, sauf si quelqu'un l'**intercepte**.

| Exception | Cause typique |
|---|---|
| `ValueError` | `int("N/A")` : bon type, mauvaise valeur |
| `TypeError` | `"3" + 4` : types incompatibles |
| `KeyError` | clé absente d'un dictionnaire |
| `IndexError` | indice hors de la liste |
| `ZeroDivisionError` | division par zéro |
| `FileNotFoundError` | fichier introuvable |
| `json.JSONDecodeError` | texte JSON mal formé (sous-classe de `ValueError`) |

```python
try:
    ...                       # code qui peut échouer
except ValueError as erreur:  # traité seulement si l'erreur est une ValueError
    ...
except (KeyError, IndexError):
    ...
else:
    ...                       # exécuté seulement si aucune exception n'a été levée
finally:
    ...                       # exécuté dans tous les cas (fermeture, journalisation)
```

```python-run
def lire_montant(texte):
    try:
        montant = float(texte.replace(",", "."))
    except ValueError:
        print(f"  '{texte}' n'est pas un montant : ligne ignorée")
        return None
    else:
        return montant
    finally:
        print(f"  contrôle de '{texte}' terminé")

for saisie in ["12,5", "N/A"]:
    print(lire_montant(saisie))
```

## 7. Lever ses propres exceptions

`raise` signale une erreur que **votre** code détecte : une règle métier violée, une donnée impossible. On peut créer des exceptions **métier** en héritant d'une exception existante.

```python-run
class StockInsuffisant(Exception):
    """Levée quand une sortie dépasse le stock disponible."""

def sortir(stock, quantite):
    if quantite <= 0:
        raise ValueError(f"quantité invalide : {quantite}")
    if quantite > stock:
        raise StockInsuffisant(f"demande {quantite}, disponible {stock}")
    return stock - quantite

for q in [5, 50, -1]:
    try:
        print("Nouveau stock :", sortir(20, q))
    except StockInsuffisant as e:
        print("Refus métier :", e)
    except ValueError as e:
        print("Donnée invalide :", e)
```

## 8. Bonnes pratiques

- **Interceptez précisément** : `except ValueError`, jamais un `except:` nu qui masquerait aussi vos fautes de frappe (`NameError`) et l'interruption clavier.
- **Gardez le bloc `try` court** : seulement les lignes qui peuvent lever l'erreur attendue.
- **Ne cachez pas les erreurs** : une ligne écartée doit être comptée et signalée dans un rapport.
- **Demander pardon plutôt que permission** (*EAFP*) : en Python, on tente l'opération et on intercepte l'erreur, plutôt que de multiplier les tests préalables.

## À retenir

- `with open(chemin, mode, encoding="utf-8") as f:` est la façon standard d'ouvrir un fichier.
- `pathlib.Path` assemble les chemins avec `/` et offre `exists()`, `mkdir()`, `glob()`, `read_text()`, `write_text()`.
- `csv.DictReader` lit chaque ligne comme un dictionnaire de **textes** : convertissez les nombres vous-même.
- `json.dump`/`json.load` pour les fichiers, `json.dumps`/`json.loads` pour les chaînes.
- `try`/`except`/`else`/`finally` intercepte les erreurs ; `raise` les signale ; une classe qui hérite d'`Exception` crée une erreur métier.
