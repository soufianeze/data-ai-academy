---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Un constructeur d'images simulé : il lit un Dockerfile, applique le `.dockerignore`, calcule pour chaque instruction une **clé de cache** (couche parente, instruction, fichiers copiés) et réutilise les couches déjà construites. Les tailles et durées viennent d'un modèle simplifié des paquets. On compare un Dockerfile naïf et un Dockerfile optimisé pour la même API, puis on reconstruit après avoir modifié une ligne de code.

```python-run
import fnmatch
import hashlib
import re

IMAGES_DE_BASE = {"python:3.12": 1020, "python:3.12-slim": 130, "python:3.12-alpine": 52}          # tailles en Mo
PAQUETS_PIP = {"fastapi": 14, "uvicorn": 8, "pydantic": 9, "pandas": 72, "numpy": 38, "scikit-learn": 46, "scipy": 105,
               "joblib": 2, "requests": 2, "pytest": 6, "black": 12, "mlflow": 160}
PAQUETS_APT = {"build-essential": 240, "curl": 6, "git": 45, "libpq-dev": 12, "gcc": 160}


def lire_dockerfile(texte):                                                # 1. les instructions, continuations de ligne comprises
    instructions, courante = [], ""
    for ligne in texte.splitlines():
        ligne = ligne.strip()
        if not ligne or ligne.startswith("#"):
            continue
        if ligne.endswith("\\"):
            courante += ligne[:-1] + " "
            continue
        courante += ligne
        mot, _, reste = courante.partition(" ")
        instructions.append((mot.upper(), " ".join(reste.split())))
        courante = ""
    return instructions


def fichiers_copies(source, contexte, ignores=()):                        # COPY : les fichiers concernés, hors .dockerignore
    retenus = {}
    for chemin, contenu in contexte.items():
        if any(fnmatch.fnmatch(chemin, m) or chemin.startswith(m.rstrip("/") + "/") for m in ignores):
            continue
        if source == "." or chemin == source or fnmatch.fnmatch(chemin, source) or chemin.startswith(source.rstrip("/") + "/"):
            retenus[chemin] = contenu
    return retenus


def cout_run(commande, contexte_pip):                                      # 2. un modèle simple de la taille et de la durée d'un RUN
    taille = 0
    if "pip install" in commande:
        paquets = re.findall(r"[a-z][a-z0-9-]*", contexte_pip) if "-r " in commande else []
        paquets += [p for p in re.findall(r"[a-z][a-z0-9-]*", commande.split("pip install", 1)[1]) if p in PAQUETS_PIP]
        taille += sum(PAQUETS_PIP.get(p, 3) for p in set(paquets) if p in PAQUETS_PIP)
        if "--no-cache-dir" not in commande:
            taille *= 1.4                                                  # le cache de pip reste dans la couche
    if "apt-get install" in commande:
        paquets = re.findall(r"[a-z][a-z0-9-]*", commande.split("apt-get install", 1)[1])
        taille += sum(PAQUETS_APT.get(p, 0) for p in paquets) + (0 if "rm -rf /var/lib/apt/lists" in commande else 40)
    return round(taille), round(taille / 8 + 1, 1)                         # Mo, secondes


class Constructeur:
    """Construit des images couche par couche, avec un cache : une couche est réutilisée si sa clé n'a pas changé."""

    def __init__(self):
        self.cache = {}                                                    # clé de couche → (taille, durée)

    def construire(self, dockerfile, contexte, ignores=()):
        etapes, nom_etape, couches, parent, journal = {}, None, [], "", []
        for instruction, args in lire_dockerfile(dockerfile):
            if instruction == "FROM":                                      # 3. FROM démarre une étape (multi-étapes)
                image, _, alias = args.partition(" AS ")
                nom_etape, parent = alias.strip() or f"etape{len(etapes)}", image
                couches = [("FROM", image, IMAGES_DE_BASE.get(image, 0), 0.0, True)] if image not in etapes else list(etapes[image])
                etapes[nom_etape] = couches
                continue
            contenu = ""
            if instruction == "COPY":
                options = dict(re.findall(r"--(\w+)=(\S+)", args))
                source = re.sub(r"--\w+=\S+\s*", "", args).split()[0]
                if "from" in options:                                      # COPY --from : seulement les paquets installés à l'autre étape
                    contenu = f"artefacts de {options['from']}"
                    taille, duree = sum(c[2] for c in etapes[options["from"]][1:] if c[0] == "RUN" and "pip install" in c[1]), 0.5
                else:
                    copies = fichiers_copies(source, contexte, ignores)
                    contenu = "".join(f"{k}:{v}" for k, v in sorted(copies.items()))
                    taille, duree = round(sum(len(v) for v in copies.values()) / 1e6, 1), 0.2
            elif instruction == "RUN":
                taille, duree = cout_run(args, contexte.get("requirements.txt", ""))
            else:
                taille, duree = 0, 0.0
            cle = hashlib.sha256(f"{parent}|{instruction} {args}|{contenu}".encode()).hexdigest()[:12]
            en_cache = cle in self.cache                                   # 4. le cache : même parent, même instruction, mêmes fichiers
            if en_cache:
                taille, duree_reelle = self.cache[cle][0], 0.0
            else:
                self.cache[cle], duree_reelle = (taille, duree), duree
            couches.append((instruction, args, taille, duree_reelle, en_cache))
            parent = cle
        finale = etapes[nom_etape]
        return {"couches": finale, "taille": round(sum(c[2] for c in finale)), "duree": round(sum(c[3] for e in etapes.values() for c in e[1:]), 1)}


def afficher(resultat):
    for instruction, args, taille, duree, en_cache in resultat["couches"]:
        etat = "cache" if en_cache and instruction != "FROM" else f"{duree:>4.1f} s" if instruction != "FROM" else "base"
        print(f"   {instruction:<7} {args[:48]:<48} {taille:>7.1f} Mo  {etat}")
    print(f"   → image de {resultat['taille']} Mo, construite en {resultat['duree']} s")


# ---------------------------------------------------------------------------- 5. deux Dockerfile pour la même API
CONTEXTE = {"requirements.txt": "fastapi\nuvicorn\npandas\nscikit-learn\njoblib\n",
            "app/main.py": "from fastapi import FastAPI\napp = FastAPI()\n" + "# code\n" * 200,
            "app/modele.joblib": "x" * 3_000_000, "tests/test_api.py": "def test(): ...\n",
            "data/ventes.csv": "x" * 80_000_000, ".git/objects/pack": "x" * 40_000_000, ".env": "SECRET=..."}

NAIF = """
FROM python:3.12
COPY . /app
WORKDIR /app
RUN pip install -r requirements.txt
CMD uvicorn app.main:app --host 0.0.0.0
"""
OPTIMISE = """
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ app/
USER 1000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
"""
DOCKERIGNORE = [".git", "data/", "tests/", ".env", "*.pyc"]

for nom, dockerfile, ignores in [("naïf", NAIF, ()), ("optimisé", OPTIMISE, DOCKERIGNORE)]:
    c = Constructeur()
    print(f"\nDockerfile {nom} : première construction")
    afficher(c.construire(dockerfile, CONTEXTE, ignores))
    modifie = dict(CONTEXTE, **{"app/main.py": CONTEXTE["app/main.py"] + "# correctif\n"})
    print(f"Dockerfile {nom} : reconstruction après une ligne modifiée dans app/main.py")
    afficher(c.construire(dockerfile, modifie, ignores))
```

## Lecture guidée

1. **`lire_dockerfile`** gère les commentaires et les continuations de ligne (`\`), comme le vrai analyseur.
2. **La clé de cache** combine la couche parente, le texte de l'instruction et, pour `COPY`, le contenu des fichiers copiés : c'est le principe de Docker (qui hache les fichiers et leurs métadonnées).
3. **Le Dockerfile naïf** part d'une image complète d'un gigaoctet et copie tout le contexte : 80 Mo de données, 40 Mo d'historique Git et le fichier `.env` finissent dans l'image. Une ligne de code modifiée invalide `COPY . /app`, donc l'installation des dépendances : 26 secondes à chaque modification.
4. **Le Dockerfile optimisé** part de `python:3.12-slim`, copie d'abord `requirements.txt`, installe sans garder le cache de pip, puis copie le code. Après une modification, seule la dernière copie est refaite : 0,2 seconde.
5. **`USER 1000`** et la **forme JSON** de `CMD` ne changent pas la taille, mais la sécurité et l'arrêt propre du conteneur.

Avec le vrai Docker, `docker build` affiche `CACHED` devant chaque étape réutilisée, et `docker history` donne la taille de chaque couche.
