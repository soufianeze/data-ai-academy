---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne. Lisez chaque commentaire, prédisez l'affichage, puis exécutez.

## Programme 1 : convertir un CSV en JSON en écartant les lignes invalides

```python-run
import csv                                              # lecture et écriture de CSV
import json                                             # sérialisation JSON
from pathlib import Path                                # chemins portables

source = Path("clients.csv")                            # le fichier à convertir
source.write_text(                                      # on le crée pour la démonstration
    "id;nom;ville;ca\n"
    "1;Sara;Rabat;12500\n"
    "2;Mehdi;Fès;huit mille\n"                          # montant illisible
    "3;Ines;;15200\n"                                   # ville manquante
    "4;Karim;Agadir;8700\n",
    encoding="utf-8",
)

valides, rejets = [], []                                # deux listes, déclarées en une ligne
with source.open(newline="", encoding="utf-8") as f:    # newline="" : recommandé par le module csv
    for numero, ligne in enumerate(csv.DictReader(f, delimiter=";"), start=2):   # ligne 1 = en-tête
        try:
            ligne["ca"] = float(ligne["ca"])            # peut lever ValueError
            if not ligne["ville"]:                      # texte vide = valeur manquante
                raise ValueError("ville manquante")     # on lève notre propre erreur
        except ValueError as erreur:                    # même traitement pour les deux cas
            rejets.append({"ligne": numero, "motif": str(erreur)})
        else:                                           # aucune erreur : la ligne est gardée
            valides.append(ligne)

cible = Path("clients.json")
cible.write_text(json.dumps(valides, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"{len(valides)} clients exportés vers {cible.name}")
for r in rejets:                                        # le rapport d'erreurs est indispensable
    print(f"  ligne {r['ligne']} rejetée : {r['motif']}")
print(json.loads(cible.read_text(encoding="utf-8"))[0])   # relecture de contrôle
```

**Ce qu'il faut remarquer**

- `enumerate(..., start=2)` donne le numéro de ligne réel du fichier, utile dans le rapport d'erreurs.
- `str(erreur)` récupère le message de l'exception, qu'elle vienne de `float()` ou de notre `raise`.
- Le fichier JSON n'est écrit qu'une fois toutes les lignes traitées.

## Programme 2 : une classe d'import réutilisable avec journal

```python-run
import json
from pathlib import Path


class ErreurImport(Exception):                          # exception métier du module
    """Erreur bloquante : l'import ne peut pas continuer."""


class ImportJSONL:
    """Importe un fichier JSON Lines : un objet JSON par ligne."""

    CHAMPS = ("capteur", "valeur")                      # champs obligatoires (attribut de classe)

    def __init__(self, chemin):
        self.chemin = Path(chemin)                      # accepte un texte ou un Path
        self.enregistrements = []
        self.journal = []                               # messages d'anomalie

    def _lire_ligne(self, numero, texte):               # préfixe _ : méthode interne
        donnee = json.loads(texte)                      # peut lever json.JSONDecodeError
        manquants = [c for c in self.CHAMPS if c not in donnee]
        if manquants:
            raise KeyError(", ".join(manquants))
        return donnee

    def executer(self):
        if not self.chemin.exists():                    # erreur bloquante : on la signale
            raise ErreurImport(f"fichier introuvable : {self.chemin}")
        with self.chemin.open(encoding="utf-8") as f:
            for numero, texte in enumerate(f, start=1):
                if not texte.strip():                   # ligne vide : simplement ignorée
                    continue
                try:
                    self.enregistrements.append(self._lire_ligne(numero, texte))
                except json.JSONDecodeError:
                    self.journal.append(f"ligne {numero} : JSON invalide")
                except KeyError as e:
                    self.journal.append(f"ligne {numero} : champ manquant ({e.args[0]})")
        return len(self.enregistrements)


Path("mesures.jsonl").write_text(
    '{"capteur": "T1", "valeur": 21.5}\n'
    '{"capteur": "T2", "valeur": 19.0}\n'
    '{"capteur": "T1", "valeur": \n'                    # JSON tronqué
    '\n'
    '{"capteur": "T3"}\n'                               # champ manquant
    '{"capteur": "T2", "valeur": 20.5}\n',
    encoding="utf-8",
)

for fichier in ["mesures.jsonl", "absent.jsonl"]:
    try:
        imp = ImportJSONL(fichier)
        print(f"{fichier} : {imp.executer()} enregistrements importés")
        print("  anomalies :", imp.journal)
    except ErreurImport as e:
        print("Import impossible :", e)
```

**Ce qu'il faut remarquer**

- Deux niveaux d'erreur : les anomalies de **ligne** sont journalisées et le traitement continue ; l'erreur **bloquante** (fichier absent) est levée et traitée par l'appelant.
- `e.args[0]` récupère le premier argument passé à l'exception (ici la liste des champs manquants).
- La classe sépare la lecture d'une ligne (`_lire_ligne`) de l'orchestration (`executer`) : chaque méthode reste courte.
