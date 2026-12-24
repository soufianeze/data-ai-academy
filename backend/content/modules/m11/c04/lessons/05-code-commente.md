---
title: Code source commenté ligne par ligne
kind: code
duration: 20
---

Un moteur de workflows miniature : il décide si un événement déclenche le workflow, ordonne les jobs selon `needs`, développe les matrices, évalue les conditions `if`, gère le cache et masque les secrets dans les journaux. Les commandes (`pip`, `ruff`, `pytest`, `docker`) sont simulées. On joue trois événements : une pull request, la fusion sur `main`, et un push qui ne touche que la documentation.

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
```

## Lecture guidée

1. **`declenche`** applique les filtres `branches`, `tags` et `paths` avec des motifs (`app/**`). Le troisième événement ne modifie que `README.md` : aucun job ne tourne.
2. **`ordre_jobs`** range les jobs par vagues : `qualite`, puis `tests` (qui en dépend), puis `image`. Dans GitHub Actions, les jobs d'une même vague et les combinaisons d'une matrice tournent **en parallèle** ; le simulateur les additionne, donc ses durées sont pessimistes.
3. **Le job `image`** a la condition `github.event_name == 'push'` : sur la pull request, il est ignoré ; on ne publie une image qu'après la fusion.
4. **Le cache** : à la première exécution, la clé `pip-3.11-a1b2c3` est absente et l'installation prend 48 s ; à la suivante, elle est trouvée et prend 4 s.
5. **Le secret** apparaît dans la commande `docker login`, mais le journal affiche `***`. Dans un vrai workflow, on utilise `docker/login-action`, qui ne fait jamais apparaître le mot de passe dans une ligne de commande.
