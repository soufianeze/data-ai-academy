---
title: Explications et exemples concrets
kind: explications
duration: 15
---

## Exemple 1 : quand le cache est-il invalidé ?

```python-run
import hashlib

def cle(parent, instruction, fichiers=""):
    return hashlib.sha256(f"{parent}|{instruction}|{fichiers}".encode()).hexdigest()[:8]

def construire(instructions, fichiers):
    parent, cles = "python:3.12-slim", []
    for instr in instructions:
        contenu = "".join(fichiers[f] for f in sorted(fichiers) if instr.startswith("COPY") and (". " in instr or f in instr))
        parent = cle(parent, instr, contenu)
        cles.append(parent)
    return cles

ordre_naif = ["COPY . .", "RUN pip install -r requirements.txt"]
ordre_bon = ["COPY requirements.txt .", "RUN pip install -r requirements.txt", "COPY app.py ."]
v1 = {"requirements.txt": "pandas", "app.py": "print(1)"}
v2 = {"requirements.txt": "pandas", "app.py": "print(2)"}             # seul le code change
for nom, ordre in [("naïf", ordre_naif), ("bon ordre", ordre_bon)]:
    avant, apres = construire(ordre, v1), construire(ordre, v2)
    print(nom, ["cache" if a == b else "reconstruit" for a, b in zip(avant, apres)])
```

Dans l'ordre naïf, modifier une ligne de code invalide la copie **et donc** l'installation des dépendances, qui est l'étape la plus longue. Dans le bon ordre, seule la dernière couche est reconstruite.

## Exemple 2 : la forme JSON de CMD

```python-run
import shlex

forme_shell = "uvicorn app.main:app --host 0.0.0.0"
forme_json = ["uvicorn", "app.main:app", "--host", "0.0.0.0"]
print("forme shell → processus 1 :", ["/bin/sh", "-c", forme_shell])
print("forme JSON  → processus 1 :", forme_json)
print("découpage équivalent :", shlex.split(forme_shell) == forme_json)
```

En forme shell, le processus principal du conteneur est `/bin/sh`, qui ne transmet pas le signal d'arrêt (`SIGTERM`) à `uvicorn` : `docker stop` attend dix secondes puis tue brutalement l'application, sans fermer proprement les connexions. En forme JSON, `uvicorn` est le processus principal et s'arrête proprement.

## Exemple 3 : l'interpolation des variables de compose

```python-run
import re

def interpoler(valeur, env):
    def remplacer(m):
        nom, op, arg = m.group(1), m.group(2), m.group(3)
        if env.get(nom):
            return env[nom]
        if op == ":-":
            return arg
        if op == ":?":
            raise ValueError(f"{nom} : {arg}")
        return ""
    return re.sub(r"\$\{(\w+)(?:(:-|:\?)([^}]*))?\}", remplacer, valeur)

print(interpoler("niveau ${LOG_LEVEL:-info}", {}))
print(interpoler("niveau ${LOG_LEVEL:-info}", {"LOG_LEVEL": "debug"}))
try:
    interpoler("postgresql://app:${DB_PASSWORD:?à définir}@db/ventes", {})
except ValueError as e:
    print("erreur :", e)
```

`${VAR:-défaut}` fournit une valeur par défaut ; `${VAR:?message}` arrête le démarrage si la variable manque. Pour un mot de passe, c'est préférable à une valeur par défaut qui finirait en production.
