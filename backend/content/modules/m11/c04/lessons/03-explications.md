---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : quand un workflow se déclenche-t-il ?

```python-run
import fnmatch

def declenche(regles, branche, fichiers):
    if not any(fnmatch.fnmatch(branche, b) for b in regles["branches"]):
        return False
    return "paths" not in regles or any(fnmatch.fnmatch(f, p) for f in fichiers for p in regles["paths"])

regles = {"branches": ["main", "release/*"], "paths": ["app/**", "requirements.txt"]}
for branche, fichiers in [("main", ["app/api.py"]), ("main", ["README.md"]), ("release/1.4", ["requirements.txt"]), ("dev", ["app/api.py"])]:
    print(f"{branche:<12} {fichiers} → {declenche(regles, branche, fichiers)}")
```

Le filtre `paths` évite de relancer toute la chaîne pour une correction de documentation. Attention : un job obligatoire qui ne s'exécute pas bloque la PR ; pour les jobs obligatoires, préférez filtrer **dans** le job.

## Exemple 2 : développer une matrice

```python-run
import itertools

matrice = {"python": ["3.11", "3.12"], "os": ["ubuntu", "windows"],
           "exclude": [{"python": "3.11", "os": "windows"}], "include": [{"python": "3.13", "os": "ubuntu"}]}
cles = [k for k in matrice if k not in ("include", "exclude")]
combinaisons = [dict(zip(cles, v)) for v in itertools.product(*(matrice[k] for k in cles))]
combinaisons = [c for c in combinaisons if c not in matrice["exclude"]] + matrice["include"]
for c in combinaisons:
    print(c)
```

Quatre combinaisons, moins une exclue, plus une ajoutée : quatre jobs, exécutés en parallèle.

## Exemple 3 : un seuil de couverture

```python-run
lignes = {"app/api.py": (120, 108), "app/modele.py": (80, 70), "app/outils.py": (40, 12)}   # (lignes, lignes testées)
total = sum(l for l, _ in lignes.values())
testees = sum(t for _, t in lignes.values())
couverture = 100 * testees / total
print(f"couverture : {couverture:.1f} %", "→ OK" if couverture >= 80 else "→ échec (--cov-fail-under=80)")
for f, (l, t) in lignes.items():
    print(f"  {f:<15} {100 * t / l:5.1f} %")
```

La couverture globale (79,2 %) échoue au seuil de 80 % à cause d'un seul fichier. Le seuil n'est pas une fin en soi : 100 % de couverture ne garantit pas des tests pertinents, mais une baisse soudaine signale du code ajouté sans test.
