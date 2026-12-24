---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : l'identifiant d'un fichier

```python-run
import hashlib

def hash_objet(contenu):
    donnees = f"blob {len(contenu.encode())}\0{contenu}".encode()
    return hashlib.sha1(donnees).hexdigest()

for texte in ["hello\n", "hello\n", "Hello\n"]:
    print(repr(texte), "→", hash_objet(texte))
```

Le résultat pour `"hello\n"` est celui que donne `git hash-object` sur un fichier contenant ce texte. Le moindre changement (une majuscule) donne un identifiant sans rapport : c'est ce qui permet à Git de détecter toute modification et de ne stocker qu'une fois un contenu présent dans plusieurs commits.

## Exemple 2 : lire un diff

```python-run
import difflib

avant = "SEUIL = 0.5\nMODELE = 'regression'\nVERSION = 1\n"
apres = "SEUIL = 0.7\nMODELE = 'regression'\nVERSION = 1\n"
print("".join(difflib.unified_diff(avant.splitlines(True), apres.splitlines(True), "a/app.py", "b/app.py")))
```

C'est le format de `git diff` : les lignes `-` sont retirées, les lignes `+` ajoutées, les autres servent de contexte. L'en-tête `@@ -1,3 +1,3 @@` indique la position des lignes dans l'ancienne et la nouvelle version. En revue de code, on lit des diffs toute la journée : des commits petits les rendent lisibles.

## Exemple 3 : la fusion à trois voies d'une ligne

```python-run
def fusionner(base, nous, eux):
    if nous == eux or eux == base:
        return nous
    if nous == base:
        return eux
    return f"CONFLIT ({nous!r} / {eux!r})"

cas = [("0.5", "0.5", "0.7"), ("0.5", "0.6", "0.5"), ("0.5", "0.7", "0.7"), ("0.5", "0.6", "0.7")]
for base, nous, eux in cas:
    print(f"base {base}  nous {nous}  eux {eux}  →  {fusionner(base, nous, eux)}")
```

Sans la base, impossible de savoir qui a changé quoi : comparer seulement « nous » et « eux » dirait « différent » dans trois cas sur quatre. Avec la base, seul le dernier cas, où les deux ont changé la même ligne différemment, demande un arbitrage humain.
