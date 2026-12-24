---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : les barrières de qualité bloquent la fusion

On rejoue la même pull request dans quatre situations : tout va bien, trois erreurs de style, un test qui n'échoue que sous Python 3.11, une couverture tombée à 74 %. Puis on compare le comportement de la matrice avec et sans `fail-fast`.

```python-run
# Un moteur de workflows miniature, sur le modèle de GitHub Actions : déclencheurs, jobs, dépendances (needs),
# matrices, conditions, cache, secrets masqués. Les workflows sont des dictionnaires (ce que donnerait le YAML),
# et les commandes sont simulées par des fonctions Python.
import fnmatch
import itertools
import re


def declenche(workflow, evenement):
    """evenement = {"type": "push" | "pull_request" | "tag", "branche": ..., "fichiers": [...], "tag": ...}."""
    regles = workflow["on"].get(evenement["type"])
    if regles is None:
        return False
    if "branches" in regles and not any(fnmatch.fnmatch(evenement.get("branche", ""), b) for b in regles["branches"]):
        return False
    if "tags" in regles and not any(fnmatch.fnmatch(evenement.get("tag", ""), t) for t in regles["tags"]):
        return False
    if "paths" in regles and not any(fnmatch.fnmatch(f, p) for f in evenement["fichiers"] for p in regles["paths"]):
        return False
    return True


def ordre_jobs(jobs):
    ordre, faits = [], set()
    while len(ordre) < len(jobs):
        prets = [j for j in sorted(jobs) if j not in faits and all(d in faits for d in jobs[j].get("needs", []))]
        if not prets:
            raise ValueError("dépendances circulaires entre jobs")
        ordre += prets
        faits |= set(prets)
    return ordre


def developper_matrice(job):
    matrice = job.get("strategy", {}).get("matrix")
    if not matrice:
        return [{}]
    cles = [k for k in matrice if k not in ("include", "exclude")]
    combinaisons = [dict(zip(cles, valeurs)) for valeurs in itertools.product(*(matrice[k] for k in cles))]
    combinaisons = [c for c in combinaisons if not any(all(c.get(k) == v for k, v in e.items()) for e in matrice.get("exclude", []))]
    return combinaisons + list(matrice.get("include", []))


def substituer(texte, contexte):
    def valeur(m):
        chemin = m.group(1).strip().split(".")
        v = contexte
        for cle in chemin:
            v = v.get(cle, "") if isinstance(v, dict) else ""
        return str(v)
    return re.sub(r"\$\{\{\s*([\w.\-]+)\s*\}\}", valeur, texte)


def evaluer_condition(condition, contexte):
    if condition in (None, ""):
        return True
    texte = substituer(condition.replace("${{", "").replace("}}", ""), contexte)
    m = re.fullmatch(r"\s*([\w.]+)\s*(==|!=)\s*'([^']*)'\s*", texte)
    if not m:
        raise ValueError(f"condition non prise en charge : {condition}")
    cle, op, attendu = m.groups()
    v = contexte
    for morceau in cle.split("."):
        v = v.get(morceau, "") if isinstance(v, dict) else ""
    return (str(v) == attendu) == (op == "==")


class Executeur:
    """Exécute un workflow déclenché : commandes simulées, cache, secrets masqués dans les journaux."""

    def __init__(self, commandes, secrets=None, cache=None):
        self.commandes, self.secrets = commandes, secrets or {}
        self.cache = cache if cache is not None else {}
        self.journal, self.duree = [], 0.0

    def _ecrire(self, ligne):
        for s in self.secrets.values():
            ligne = ligne.replace(s, "***")
        self.journal.append(ligne)

    def lancer(self, workflow, evenement):
        if not declenche(workflow, evenement):
            return {"declenche": False}
        resultats, contexte_base = {}, {"github": {"event_name": evenement["type"], "ref_name": evenement.get("branche") or evenement.get("tag", ""),
                                                    "sha": evenement.get("sha", "0000000")}, "secrets": self.secrets}
        for nom in ordre_jobs(workflow["jobs"]):
            job = workflow["jobs"][nom]
            if any(resultats[d] != "succès" for d in job.get("needs", [])):
                resultats[nom] = "ignoré"
                self._ecrire(f"[{nom}] ignoré : une dépendance a échoué")
                continue
            if not evaluer_condition(job.get("if"), contexte_base):
                resultats[nom] = "ignoré"
                self._ecrire(f"[{nom}] ignoré : condition fausse")
                continue
            statuts = []
            fail_fast = job.get("strategy", {}).get("fail-fast", True)
            for combinaison in developper_matrice(job):
                if fail_fast and "échec" in statuts:
                    statuts.append("annulé")
                    continue
                statuts.append(self._executer_job(nom, job, dict(contexte_base, matrix=combinaison)))
            resultats[nom] = "succès" if all(s == "succès" for s in statuts) else "échec"
        return {"declenche": True, "jobs": resultats, "duree": round(self.duree, 1)}

    def _executer_job(self, nom, job, contexte):
        etiquette = nom + (" (" + ", ".join(f"{k}={v}" for k, v in contexte["matrix"].items()) + ")" if contexte["matrix"] else "")
        for etape in job["steps"]:
            if "uses" in etape and etape["uses"].startswith("actions/cache"):
                cle = substituer(etape["with"]["key"], contexte)
                touche = cle in self.cache
                self.cache[cle] = True
                contexte = dict(contexte, cache_touche=touche)
                self._ecrire(f"[{etiquette}] cache {'trouvé' if touche else 'absent'} : {cle}")
                continue
            if "uses" in etape:
                self.duree += 1
                continue
            commande = substituer(etape["run"], contexte)
            outil = commande.split()[0]
            code, sortie, duree = self.commandes[outil](commande, contexte)
            self.duree += duree
            self._ecrire(f"[{etiquette}] $ {commande} → {sortie}")
            if code != 0:
                self._ecrire(f"[{etiquette}] échec (code {code})")
                return "échec"
        return "succès"


# ---------------------------------------------------------------------------- un dépôt, ses commandes simulées et son workflow
ETAT = {"tests_qui_echouent": {}, "erreurs_ruff": 0, "couverture": 87}

def pip(commande, ctx):
    if "-r" not in commande:
        return 0, "outil installé", 3
    return 0, "dépendances installées" + (" (depuis le cache)" if ctx.get("cache_touche") else ""), 4 if ctx.get("cache_touche") else 48

def ruff(commande, ctx):
    n = ETAT["erreurs_ruff"]
    return (1, f"{n} problèmes", 2) if n else (0, "aucun problème", 2)

def pytest(commande, ctx):
    version = ctx["matrix"].get("python", "3.12")
    echecs = ETAT["tests_qui_echouent"].get(version, 0)
    if echecs:
        return 1, f"{echecs} test(s) en échec sur 142 (python {version})", 35
    if "--cov-fail-under" in commande:
        seuil = int(re.search(r"--cov-fail-under=(\d+)", commande).group(1))
        if ETAT["couverture"] < seuil:
            return 1, f"142 réussis, couverture {ETAT['couverture']} % < {seuil} %", 35
    return 0, f"142 réussis, couverture {ETAT['couverture']} %", 35

def docker(commande, ctx):
    action = commande.split()[1]
    if action == "login":
        return 0, "connecté au registre", 2
    image = re.search(r"(ghcr\.io/\S+)", commande).group(1)
    return (0, f"image {image} construite", 60) if action == "build" else (0, f"image {image} publiée", 15)

COMMANDES = {"pip": pip, "ruff": ruff, "pytest": pytest, "docker": docker}

WORKFLOW = {
    "name": "ci",
    "on": {"pull_request": {"branches": ["main"]}, "push": {"branches": ["main"], "paths": ["app/**", "tests/**", "requirements.txt", "Dockerfile"]}},
    "jobs": {
        "qualite": {"runs-on": "ubuntu-latest", "steps": [
            {"uses": "actions/checkout@v4"}, {"run": "pip install ruff"}, {"run": "ruff check ."}]},
        "tests": {"runs-on": "ubuntu-latest", "needs": ["qualite"], "strategy": {"matrix": {"python": ["3.11", "3.12"]}},
                  "steps": [{"uses": "actions/checkout@v4"},
                            {"uses": "actions/cache@v4", "with": {"key": "pip-${{ matrix.python }}-a1b2c3"}},
                            {"run": "pip install -r requirements.txt"},
                            {"run": "pytest --cov=app --cov-fail-under=80"}]},
        "image": {"runs-on": "ubuntu-latest", "needs": ["tests"], "if": "github.event_name == 'push'", "steps": [
            {"uses": "actions/checkout@v4"},
            {"run": "docker login ghcr.io -u ci -p ${{ secrets.GHCR_TOKEN }}"},
            {"run": "docker build -t ghcr.io/equipe/prevision-api:${{ github.sha }} ."},
            {"run": "docker push ghcr.io/equipe/prevision-api:${{ github.sha }}"}]},
    },
}
SECRETS = {"GHCR_TOKEN": "ghp_8f3k2LmQ9x"}
cache = {}

def scenario(titre, evenement):
    ex = Executeur(COMMANDES, SECRETS, cache)
    r = ex.lancer(WORKFLOW, evenement)
    print(f"\n=== {titre}")
    if not r["declenche"]:
        print("workflow non déclenché")
        return r
    for ligne in ex.journal:
        print(" ", ligne)
    print("  résultat :", r["jobs"], f"— {r['duree']} s")
    return r

scenario("pull request vers main", {"type": "pull_request", "branche": "main", "fichiers": ["app/api.py"], "sha": "9c1e4f2"})
scenario("push sur main (fusion de la PR)", {"type": "push", "branche": "main", "fichiers": ["app/api.py"], "sha": "9c1e4f2"})
scenario("push sur main qui ne touche que la documentation", {"type": "push", "branche": "main", "fichiers": ["README.md"], "sha": "77ab001"})


# ---------------------------------------------------------------------------- les barrières de qualité bloquent la fusion
def statut_pr(evenement):
    ex = Executeur(COMMANDES, SECRETS, cache)
    r = ex.lancer(WORKFLOW, evenement)
    echecs = [l for l in ex.journal if "→" in l and ("en échec" in l or "problèmes" in l or "<" in l)]
    fusion = "autorisée" if all(v in ("succès", "ignoré") for v in r["jobs"].values()) else "bloquée"
    return r["jobs"], fusion, echecs

PR = {"type": "pull_request", "branche": "main", "fichiers": ["app/api.py"], "sha": "b7d0e11"}
for titre, etat in [("tout va bien", {}),
                    ("trois erreurs de style", {"erreurs_ruff": 3}),
                    ("un test échoue sous python 3.11 seulement", {"tests_qui_echouent": {"3.11": 1}}),
                    ("couverture tombée à 74 %", {"couverture": 74})]:
    ETAT.update({"tests_qui_echouent": {}, "erreurs_ruff": 0, "couverture": 87}, **etat)
    jobs, fusion, echecs = statut_pr(PR)
    print(f"{titre:<44} {jobs} → fusion {fusion}")
    for e in echecs:
        print("    ", e)

# fail-fast : par défaut, le premier échec de la matrice annule les combinaisons restantes
ETAT.update({"tests_qui_echouent": {"3.11": 2}, "erreurs_ruff": 0, "couverture": 87})
for fail_fast in (True, False):
    WORKFLOW["jobs"]["tests"]["strategy"]["fail-fast"] = fail_fast
    ex = Executeur(COMMANDES, SECRETS, cache)
    ex.lancer(WORKFLOW, PR)
    print(f"fail-fast={fail_fast} :", [l.split("]")[0] + "]" for l in ex.journal if "pytest" in l] or "aucun pytest")
WORKFLOW["jobs"]["tests"]["strategy"]["fail-fast"] = True
```

- Une erreur de style arrête tout dès le premier job : les tests ne tournent même pas (inutile de payer 80 s de tests si la PR doit de toute façon être corrigée).
- Le test qui échoue seulement sous 3.11 montre l'intérêt de la matrice : en local, sous 3.12, tout passait.
- La couverture insuffisante fait échouer `pytest` grâce à `--cov-fail-under=80`.
- Avec `fail-fast: true`, la combinaison 3.12 est annulée dès l'échec de 3.11 : on économise des minutes, mais on ignore si 3.12 passe. Pendant un débogage, `fail-fast: false` donne le tableau complet.

## Démonstration 2 : publier une version

Les étiquettes d'image selon l'événement, une clé de cache dérivée du contenu de `requirements.txt`, et les limites du masquage des secrets.

```python-run
# Un moteur de workflows miniature, sur le modèle de GitHub Actions : déclencheurs, jobs, dépendances (needs),
# matrices, conditions, cache, secrets masqués. Les workflows sont des dictionnaires (ce que donnerait le YAML),
# et les commandes sont simulées par des fonctions Python.
import fnmatch
import itertools
import re


def declenche(workflow, evenement):
    """evenement = {"type": "push" | "pull_request" | "tag", "branche": ..., "fichiers": [...], "tag": ...}."""
    regles = workflow["on"].get(evenement["type"])
    if regles is None:
        return False
    if "branches" in regles and not any(fnmatch.fnmatch(evenement.get("branche", ""), b) for b in regles["branches"]):
        return False
    if "tags" in regles and not any(fnmatch.fnmatch(evenement.get("tag", ""), t) for t in regles["tags"]):
        return False
    if "paths" in regles and not any(fnmatch.fnmatch(f, p) for f in evenement["fichiers"] for p in regles["paths"]):
        return False
    return True


def ordre_jobs(jobs):
    ordre, faits = [], set()
    while len(ordre) < len(jobs):
        prets = [j for j in sorted(jobs) if j not in faits and all(d in faits for d in jobs[j].get("needs", []))]
        if not prets:
            raise ValueError("dépendances circulaires entre jobs")
        ordre += prets
        faits |= set(prets)
    return ordre


def developper_matrice(job):
    matrice = job.get("strategy", {}).get("matrix")
    if not matrice:
        return [{}]
    cles = [k for k in matrice if k not in ("include", "exclude")]
    combinaisons = [dict(zip(cles, valeurs)) for valeurs in itertools.product(*(matrice[k] for k in cles))]
    combinaisons = [c for c in combinaisons if not any(all(c.get(k) == v for k, v in e.items()) for e in matrice.get("exclude", []))]
    return combinaisons + list(matrice.get("include", []))


def substituer(texte, contexte):
    def valeur(m):
        chemin = m.group(1).strip().split(".")
        v = contexte
        for cle in chemin:
            v = v.get(cle, "") if isinstance(v, dict) else ""
        return str(v)
    return re.sub(r"\$\{\{\s*([\w.\-]+)\s*\}\}", valeur, texte)


def evaluer_condition(condition, contexte):
    if condition in (None, ""):
        return True
    texte = substituer(condition.replace("${{", "").replace("}}", ""), contexte)
    m = re.fullmatch(r"\s*([\w.]+)\s*(==|!=)\s*'([^']*)'\s*", texte)
    if not m:
        raise ValueError(f"condition non prise en charge : {condition}")
    cle, op, attendu = m.groups()
    v = contexte
    for morceau in cle.split("."):
        v = v.get(morceau, "") if isinstance(v, dict) else ""
    return (str(v) == attendu) == (op == "==")


class Executeur:
    """Exécute un workflow déclenché : commandes simulées, cache, secrets masqués dans les journaux."""

    def __init__(self, commandes, secrets=None, cache=None):
        self.commandes, self.secrets = commandes, secrets or {}
        self.cache = cache if cache is not None else {}
        self.journal, self.duree = [], 0.0

    def _ecrire(self, ligne):
        for s in self.secrets.values():
            ligne = ligne.replace(s, "***")
        self.journal.append(ligne)

    def lancer(self, workflow, evenement):
        if not declenche(workflow, evenement):
            return {"declenche": False}
        resultats, contexte_base = {}, {"github": {"event_name": evenement["type"], "ref_name": evenement.get("branche") or evenement.get("tag", ""),
                                                    "sha": evenement.get("sha", "0000000")}, "secrets": self.secrets}
        for nom in ordre_jobs(workflow["jobs"]):
            job = workflow["jobs"][nom]
            if any(resultats[d] != "succès" for d in job.get("needs", [])):
                resultats[nom] = "ignoré"
                self._ecrire(f"[{nom}] ignoré : une dépendance a échoué")
                continue
            if not evaluer_condition(job.get("if"), contexte_base):
                resultats[nom] = "ignoré"
                self._ecrire(f"[{nom}] ignoré : condition fausse")
                continue
            statuts = []
            fail_fast = job.get("strategy", {}).get("fail-fast", True)
            for combinaison in developper_matrice(job):
                if fail_fast and "échec" in statuts:
                    statuts.append("annulé")
                    continue
                statuts.append(self._executer_job(nom, job, dict(contexte_base, matrix=combinaison)))
            resultats[nom] = "succès" if all(s == "succès" for s in statuts) else "échec"
        return {"declenche": True, "jobs": resultats, "duree": round(self.duree, 1)}

    def _executer_job(self, nom, job, contexte):
        etiquette = nom + (" (" + ", ".join(f"{k}={v}" for k, v in contexte["matrix"].items()) + ")" if contexte["matrix"] else "")
        for etape in job["steps"]:
            if "uses" in etape and etape["uses"].startswith("actions/cache"):
                cle = substituer(etape["with"]["key"], contexte)
                touche = cle in self.cache
                self.cache[cle] = True
                contexte = dict(contexte, cache_touche=touche)
                self._ecrire(f"[{etiquette}] cache {'trouvé' if touche else 'absent'} : {cle}")
                continue
            if "uses" in etape:
                self.duree += 1
                continue
            commande = substituer(etape["run"], contexte)
            outil = commande.split()[0]
            code, sortie, duree = self.commandes[outil](commande, contexte)
            self.duree += duree
            self._ecrire(f"[{etiquette}] $ {commande} → {sortie}")
            if code != 0:
                self._ecrire(f"[{etiquette}] échec (code {code})")
                return "échec"
        return "succès"


# ---------------------------------------------------------------------------- un dépôt, ses commandes simulées et son workflow
ETAT = {"tests_qui_echouent": {}, "erreurs_ruff": 0, "couverture": 87}

def pip(commande, ctx):
    if "-r" not in commande:
        return 0, "outil installé", 3
    return 0, "dépendances installées" + (" (depuis le cache)" if ctx.get("cache_touche") else ""), 4 if ctx.get("cache_touche") else 48

def ruff(commande, ctx):
    n = ETAT["erreurs_ruff"]
    return (1, f"{n} problèmes", 2) if n else (0, "aucun problème", 2)

def pytest(commande, ctx):
    version = ctx["matrix"].get("python", "3.12")
    echecs = ETAT["tests_qui_echouent"].get(version, 0)
    if echecs:
        return 1, f"{echecs} test(s) en échec sur 142 (python {version})", 35
    if "--cov-fail-under" in commande:
        seuil = int(re.search(r"--cov-fail-under=(\d+)", commande).group(1))
        if ETAT["couverture"] < seuil:
            return 1, f"142 réussis, couverture {ETAT['couverture']} % < {seuil} %", 35
    return 0, f"142 réussis, couverture {ETAT['couverture']} %", 35

def docker(commande, ctx):
    action = commande.split()[1]
    if action == "login":
        return 0, "connecté au registre", 2
    image = re.search(r"(ghcr\.io/\S+)", commande).group(1)
    return (0, f"image {image} construite", 60) if action == "build" else (0, f"image {image} publiée", 15)

COMMANDES = {"pip": pip, "ruff": ruff, "pytest": pytest, "docker": docker}

WORKFLOW = {
    "name": "ci",
    "on": {"pull_request": {"branches": ["main"]}, "push": {"branches": ["main"], "paths": ["app/**", "tests/**", "requirements.txt", "Dockerfile"]}},
    "jobs": {
        "qualite": {"runs-on": "ubuntu-latest", "steps": [
            {"uses": "actions/checkout@v4"}, {"run": "pip install ruff"}, {"run": "ruff check ."}]},
        "tests": {"runs-on": "ubuntu-latest", "needs": ["qualite"], "strategy": {"matrix": {"python": ["3.11", "3.12"]}},
                  "steps": [{"uses": "actions/checkout@v4"},
                            {"uses": "actions/cache@v4", "with": {"key": "pip-${{ matrix.python }}-a1b2c3"}},
                            {"run": "pip install -r requirements.txt"},
                            {"run": "pytest --cov=app --cov-fail-under=80"}]},
        "image": {"runs-on": "ubuntu-latest", "needs": ["tests"], "if": "github.event_name == 'push'", "steps": [
            {"uses": "actions/checkout@v4"},
            {"run": "docker login ghcr.io -u ci -p ${{ secrets.GHCR_TOKEN }}"},
            {"run": "docker build -t ghcr.io/equipe/prevision-api:${{ github.sha }} ."},
            {"run": "docker push ghcr.io/equipe/prevision-api:${{ github.sha }}"}]},
    },
}
SECRETS = {"GHCR_TOKEN": "ghp_8f3k2LmQ9x"}
cache = {}

def scenario(titre, evenement):
    ex = Executeur(COMMANDES, SECRETS, cache)
    r = ex.lancer(WORKFLOW, evenement)
    print(f"\n=== {titre}")
    if not r["declenche"]:
        print("workflow non déclenché")
        return r
    for ligne in ex.journal:
        print(" ", ligne)
    print("  résultat :", r["jobs"], f"— {r['duree']} s")
    return r

scenario("pull request vers main", {"type": "pull_request", "branche": "main", "fichiers": ["app/api.py"], "sha": "9c1e4f2"})
scenario("push sur main (fusion de la PR)", {"type": "push", "branche": "main", "fichiers": ["app/api.py"], "sha": "9c1e4f2"})
scenario("push sur main qui ne touche que la documentation", {"type": "push", "branche": "main", "fichiers": ["README.md"], "sha": "77ab001"})


# ---------------------------------------------------------------------------- publier une version : étiquettes d'image et clé de cache
import hashlib

def etiquettes(evenement, image="ghcr.io/equipe/prevision-api"):
    """La stratégie habituelle : le commit toujours ; sur une étiquette Git vX.Y.Z, X.Y.Z, X.Y et latest."""
    tags = [f"sha-{evenement['sha'][:7]}"]
    m = re.fullmatch(r"v(\d+)\.(\d+)\.(\d+)", evenement.get("tag", ""))
    if m:
        majeur, mineur, correctif = m.groups()
        tags += [f"{majeur}.{mineur}.{correctif}", f"{majeur}.{mineur}", "latest"]
    elif evenement.get("branche") == "main":
        tags.append("main")
    return [f"{image}:{t}" for t in tags]

for ev in [{"type": "push", "branche": "main", "sha": "9c1e4f2a7"}, {"type": "tag", "tag": "v1.4.2", "sha": "c03d9b1e5"},
           {"type": "tag", "tag": "essai", "sha": "aa00bb11c"}]:
    print(ev.get("tag") or ev["branche"], "→", etiquettes(ev))

def hash_files(fichiers):                                                  # l'équivalent de hashFiles('requirements.txt')
    return hashlib.sha256("".join(fichiers[f] for f in sorted(fichiers)).encode()).hexdigest()[:8]

v1 = {"requirements.txt": "fastapi==0.115\npandas==2.2\n"}
v2 = {"requirements.txt": "fastapi==0.115\npandas==2.3\n"}
print("clé de cache :", f"pip-3.12-{hash_files(v1)}", "→ après mise à jour de pandas :", f"pip-3.12-{hash_files(v2)}")

# un secret affiché par erreur est masqué, mais une version transformée du secret ne l'est pas
ex = Executeur(COMMANDES, SECRETS)
ex._ecrire("jeton utilisé : " + SECRETS["GHCR_TOKEN"])
ex._ecrire("jeton à l'envers : " + SECRETS["GHCR_TOKEN"][::-1])
print("\n".join(ex.journal))
```

- Sur `main`, l'image reçoit `sha-…` et `main` ; sur l'étiquette `v1.4.2`, elle reçoit aussi `1.4.2`, `1.4` et `latest`. Une étiquette Git qui ne suit pas le format sémantique ne produit que l'étiquette du commit.
- La clé de cache change dès qu'une dépendance change : le cache ne sert jamais des paquets obsolètes. C'est ce que fait `hashFiles('requirements.txt')`.
- Le secret affiché tel quel est masqué ; inversé, il apparaît en clair. Le masquage est un filet de sécurité, pas une protection : un secret ne doit jamais être affiché.
