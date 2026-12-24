---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : multi-étapes et linter

Une application dont les dépendances se compilent a besoin d'outils de construction (`build-essential`). On compare une image à une étape et une image multi-étapes, puis on passe deux Dockerfile au crible d'un petit linter, inspiré de l'outil `hadolint`.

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


# ---------------------------------------------------------------------------- multi-étapes : les outils de compilation restent dehors
CONTEXTE = {"requirements.txt": "fastapi\nuvicorn\npandas\nscipy\n", "app/main.py": "app = ...\n"}
UNE_ETAPE = """
FROM python:3.12-slim
RUN apt-get update && apt-get install -y build-essential libpq-dev
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ app/
"""
MULTI_ETAPES = """
FROM python:3.12-slim AS construction
RUN apt-get update && apt-get install -y build-essential libpq-dev && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

FROM python:3.12-slim
COPY --from=construction /install /usr/local
COPY app/ app/
USER 1000
"""
for nom, dockerfile in [("une étape", UNE_ETAPE), ("multi-étapes", MULTI_ETAPES)]:
    print(f"\n{nom} :")
    afficher(Constructeur().construire(dockerfile, CONTEXTE))


# ---------------------------------------------------------------------------- un linter de Dockerfile
def lint(dockerfile):
    instructions, remarques = lire_dockerfile(dockerfile), []
    images = [a.split()[0] for i, a in instructions if i == "FROM"]
    if any(":" not in im or im.endswith(":latest") for im in images):
        remarques.append("image de base sans version précise (évitez latest)")
    for i, a in instructions:
        if i == "RUN" and "apt-get update" in a and "apt-get install" not in a:
            remarques.append("apt-get update seul dans un RUN : son cache deviendra obsolète")
        if i == "RUN" and "pip install" in a and "--no-cache-dir" not in a:
            remarques.append("pip install sans --no-cache-dir")
        if i in ("ENV", "ARG") and re.search(r"(PASSWORD|SECRET|TOKEN|API_KEY)\s*=?\s*\S+", a, re.I):
            remarques.append(f"secret dans {i} : il restera visible dans l'image")
        if i == "CMD" and not a.startswith("["):
            remarques.append("CMD en forme shell : préférez la forme JSON (signaux transmis au processus)")
    noms = [i for i, _ in instructions]
    if "USER" not in noms:
        remarques.append("aucun USER : le conteneur tourne en root")
    if "COPY" in noms and "RUN" in noms and noms.index("COPY") < noms.index("RUN") and any(a.startswith(". ") for i, a in instructions if i == "COPY"):
        remarques.append("COPY . avant l'installation des dépendances : le cache sera invalidé à chaque modification")
    return remarques or ["rien à signaler"]


MAUVAIS = """
FROM python
ENV API_KEY=sk-abc123
COPY . /app
RUN apt-get update
RUN pip install -r /app/requirements.txt
CMD python /app/main.py
"""
for nom, d in [("mauvais", MAUVAIS), ("optimisé", MULTI_ETAPES)]:
    print(f"\nlint du Dockerfile {nom} :")
    for r in lint(d):
        print("  -", r)
```

L'image multi-étapes ne contient ni compilateur ni en-têtes : elle est plus légère et offre moins de surface d'attaque (aucun `gcc` disponible pour un intrus). Le Dockerfile « mauvais » cumule sept défauts courants, dont un secret dans `ENV`, lisible par quiconque obtient l'image (`docker history`, `docker inspect`).

## Démonstration 2 : docker compose

Quatre services : une API, PostgreSQL (avec un contrôle de santé), Redis et un worker. On calcule l'ordre de démarrage, on tente un démarrage sans le mot de passe obligatoire, puis on démarre, on écrit dans la base, on arrête et on redémarre.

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


# ---------------------------------------------------------------------------- 6. docker compose, simulé
def interpoler(valeur, env):                                               # ${VAR}, ${VAR:-défaut}, ${VAR:?message}
    def remplacer(m):
        nom, op, arg = m.group(1), m.group(2), m.group(3)
        if env.get(nom):
            return env[nom]
        if op == ":-":
            return arg
        if op == ":?":
            raise ValueError(f"variable {nom} obligatoire : {arg}")
        return ""
    return re.sub(r"\$\{(\w+)(?:(:-|:\?)([^}]*))?\}", remplacer, valeur)


def ordre_demarrage(services):                                             # tri topologique sur depends_on
    ordre, etat = [], {}

    def visiter(nom, chemin):
        if etat.get(nom) == "fait":
            return
        if etat.get(nom) == "en cours":
            raise ValueError("dépendance circulaire : " + " → ".join(chemin + [nom]))
        etat[nom] = "en cours"
        for dep in sorted(services[nom].get("depends_on", {})):
            visiter(dep, chemin + [nom])
        etat[nom] = "fait"
        ordre.append(nom)

    for nom in sorted(services):
        visiter(nom, [])
    return ordre


def masquer(cle, valeur):                                                  # on n'affiche jamais un secret dans les journaux
    if re.search(r"PASSWORD|SECRET|TOKEN", cle):
        return "***"
    return re.sub(r"://([^:/@]+):[^@]+@", r"://\1:***@", valeur)


class Moteur:
    """Démarre des services dans l'ordre, attend les healthchecks, garde les volumes nommés entre deux redémarrages."""

    def __init__(self, delais_sante):
        self.volumes, self.delais_sante, self.t = {}, delais_sante, 0

    def up(self, services, env):
        conteneurs, self.t = {}, 0
        for nom in ordre_demarrage(services):
            s = services[nom]
            for dep, condition in s.get("depends_on", {}).items():
                if condition == "service_healthy":
                    self.t = max(self.t, conteneurs[dep]["sain_a"])        # on attend que la dépendance soit saine
            environnement = {k: interpoler(v, env) for k, v in s.get("environment", {}).items()}
            for montage in s.get("volumes", []):
                volume = montage.split(":")[0]
                self.volumes.setdefault(volume, {})
            conteneurs[nom] = {"demarre_a": self.t, "sain_a": self.t + self.delais_sante.get(nom, 0), "env": environnement}
            visible = " ".join(f"{k}={masquer(k, v)}" for k, v in environnement.items())
            print(f"  t={self.t:>3} s  démarre {nom:<7} {visible}")
            self.t += 1
        return conteneurs


SERVICES = {
    "api": {"build": ".", "ports": ["8000:8000"], "depends_on": {"db": "service_healthy", "cache": "service_started"},
            "environment": {"DATABASE_URL": "postgresql://app:${DB_PASSWORD:?à définir dans .env}@db:5432/ventes",
                            "LOG_LEVEL": "${LOG_LEVEL:-info}", "REDIS_URL": "redis://cache:6379"}},
    "db": {"image": "postgres:16", "volumes": ["donnees-pg:/var/lib/postgresql/data"],
           "environment": {"POSTGRES_PASSWORD": "${DB_PASSWORD:?à définir dans .env}"},
           "healthcheck": {"test": ["CMD", "pg_isready"], "interval": "5s"}},
    "cache": {"image": "redis:7"},
    "worker": {"build": ".", "command": "python -m app.worker", "depends_on": {"api": "service_started"}},
}
print("ordre de démarrage :", ordre_demarrage(SERVICES))
moteur = Moteur(delais_sante={"db": 12})
try:
    moteur.up(SERVICES, env={})
except ValueError as e:
    print("refus :", e)
conteneurs = moteur.up(SERVICES, env={"DB_PASSWORD": "s3cret-local"})
moteur.volumes["donnees-pg"]["ventes"] = "1 200 lignes"                    # la base écrit dans son volume
conteneurs = None                                                          # docker compose down : les conteneurs disparaissent
print("après down puis up :")
conteneurs = moteur.up(SERVICES, env={"DB_PASSWORD": "s3cret-local", "LOG_LEVEL": "debug"})
print("volume nommé conservé :", moteur.volumes)
try:
    ordre_demarrage({"a": {"depends_on": {"b": "service_started"}}, "b": {"depends_on": {"a": "service_started"}}})
except ValueError as e:
    print(e)
```

- L'API attend que la base soit **saine** (12 secondes ici), pas seulement démarrée : sans cela, sa première connexion échouerait.
- `${DB_PASSWORD:?…}` empêche de démarrer avec un mot de passe vide, et les journaux **masquent** les secrets.
- Après `down` puis `up`, les conteneurs sont neufs, mais le **volume nommé** a conservé les données. `docker compose down -v` supprimerait aussi les volumes : à utiliser en connaissance de cause.
- Une dépendance circulaire est détectée avant tout démarrage.
