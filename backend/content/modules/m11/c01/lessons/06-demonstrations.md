---
title: Démonstrations pratiques
kind: demo
duration: 15
---

## Démonstration 1 : des identifiants qui garantissent l'historique

On vérifie que `MiniGit` calcule le même identifiant que `git hash-object`, puis on construit deux historiques identiques à un détail près : le message du premier commit.

```python-run
import difflib
import hashlib
import json
import re


class ErreurGit(Exception):
    pass


class MiniGit:
    """Un Git miniature : objets adressés par leur contenu, index, branches, fusion à trois voies."""

    def __init__(self):
        self.objets = {}                                                   # 1. la base d'objets : sha → (type, contenu)
        self.branches, self.HEAD = {"main": None}, "main"                  # une branche n'est qu'un nom qui pointe sur un commit
        self.travail, self.index = {}, {}                                  # copie de travail (fichier → texte), index (fichier → sha)
        self.fusion_en_cours, self.horloge = None, 0

    def _stocker(self, type_objet, contenu):                               # 2. le sha-1 est calculé comme le vrai Git
        donnees = f"{type_objet} {len(contenu.encode())}\0{contenu}".encode()
        sha = hashlib.sha1(donnees).hexdigest()
        self.objets[sha] = (type_objet, contenu)
        return sha

    def _lire(self, sha):
        return self.objets[sha][1]

    def commit_courant(self):
        return self.branches[self.HEAD]

    def arbre(self, commit):                                               # fichier → sha du blob, pour un commit
        if commit is None:
            return {}
        return json.loads(self._lire(json.loads(self._lire(commit))["arbre"]))

    def ecrire(self, fichier, texte):
        self.travail[fichier] = texte

    def supprimer(self, fichier):
        self.travail.pop(fichier, None)

    def add(self, *fichiers):                                              # 3. indexer : stocker le blob, noter son sha
        for f in fichiers or list(self.travail) + [f for f in self.index if f not in self.travail]:
            if f in self.travail:
                self.index[f] = self._stocker("blob", self.travail[f])
            else:
                self.index.pop(f, None)

    def status(self):
        dernier = self.arbre(self.commit_courant())
        sha_travail = {f: hashlib.sha1(f"blob {len(t.encode())}\0{t}".encode()).hexdigest() for f, t in self.travail.items()}
        return {"indexés": sorted(f for f in set(self.index) | set(dernier) if self.index.get(f) != dernier.get(f)),
                "modifiés": sorted(f for f in self.index if f in sha_travail and sha_travail[f] != self.index[f]
                                   or f not in self.travail),
                "non suivis": sorted(f for f in self.travail if f not in self.index)}

    def commit(self, message, auteur="Ana"):                               # 4. un commit : un arbre, des parents, un message
        if self.fusion_en_cours and any("<<<<<<<" in self.travail.get(f, "") for f in self.index):
            raise ErreurGit("conflits non résolus")
        parents = [p for p in [self.commit_courant(), self.fusion_en_cours] if p]
        if not self.fusion_en_cours and self.index == self.arbre(self.commit_courant()):
            raise ErreurGit("rien à valider")
        self.horloge += 1
        arbre = self._stocker("tree", json.dumps(self.index, sort_keys=True))
        sha = self._stocker("commit", json.dumps({"arbre": arbre, "parents": parents, "auteur": auteur,
                                                  "date": self.horloge, "message": message}, ensure_ascii=False))
        self.branches[self.HEAD], self.fusion_en_cours = sha, None
        return sha

    def info(self, commit):
        return json.loads(self._lire(commit))

    def log(self):
        commit, lignes = self.commit_courant(), []
        while commit:
            c = self.info(commit)
            lignes.append(f"{commit[:7]} {c['message']}" + (" (fusion)" if len(c["parents"]) > 1 else ""))
            commit = c["parents"][0] if c["parents"] else None
        return lignes

    def branch(self, nom):
        if nom in self.branches:
            raise ErreurGit(f"la branche {nom} existe déjà")
        self.branches[nom] = self.commit_courant()

    def checkout(self, nom):                                               # 5. changer de branche : restaurer l'arbre du commit
        st = self.status()
        if st["indexés"] or st["modifiés"]:
            raise ErreurGit("modifications non validées : validez-les ou mettez-les de côté")
        self.HEAD = nom
        self.index = self.arbre(self.branches[nom])
        self.travail = {f: self._lire(sha) for f, sha in self.index.items()}

    def ancetres(self, commit):
        vus, pile = set(), [commit]
        while pile:
            c = pile.pop()
            if c and c not in vus:
                vus.add(c)
                pile.extend(self.info(c)["parents"])
        return vus

    def base_de_fusion(self, a, b):                                        # 6. l'ancêtre commun le plus récent
        communs = self.ancetres(a) & self.ancetres(b)
        return max(communs, key=lambda c: self.info(c)["date"]) if communs else None

    def diff(self, avant, apres, nom="fichier"):
        return "".join(difflib.unified_diff(avant.splitlines(True), apres.splitlines(True), f"a/{nom}", f"b/{nom}"))

    def merge(self, branche):                                              # 7. fusion : avance rapide ou fusion à trois voies
        ours, theirs = self.commit_courant(), self.branches[branche]
        base = self.base_de_fusion(ours, theirs)
        if base == theirs:
            return "déjà à jour"
        if base == ours:
            self.branches[self.HEAD] = theirs
            self.index = self.arbre(theirs)
            self.travail = {f: self._lire(s) for f, s in self.index.items()}
            return "avance rapide"
        A, O, T = self.arbre(base), self.arbre(ours), self.arbre(theirs)
        conflits = []
        for f in sorted(set(A) | set(O) | set(T)):
            a, o, t = A.get(f), O.get(f), T.get(f)
            if o == t or t == a:
                choix = o
            elif o == a:
                choix = t
            else:                                                          # modifié des deux côtés : fusion ligne à ligne
                texte, conflit = fusion_lignes(self._lire(a) if a else "", self._lire(o) if o else "",
                                               self._lire(t) if t else "", branche)
                choix = self._stocker("blob", texte)
                if conflit:
                    conflits.append(f)
            if choix is None:
                self.index.pop(f, None)
                self.travail.pop(f, None)
            else:
                self.index[f] = choix
                self.travail[f] = self._lire(choix)
        self.fusion_en_cours = theirs
        if conflits:
            return f"conflit dans : {', '.join(conflits)}"
        self.commit(f"Fusion de la branche {branche}")
        return "fusion réussie"


def fusion_lignes(base, ours, theirs, nom_branche):
    """Fusion à trois voies par blocs (à la manière de diff3) : chaque côté est comparé à la base."""
    b, o, t = base.splitlines(), ours.splitlines(), theirs.splitlines()

    def blocs(autre, cote):                                                # les zones de la base modifiées par un côté
        return [(i1, i2, autre[j1:j2], cote) for op, i1, i2, j1, j2
                in difflib.SequenceMatcher(None, b, autre, autojunk=False).get_opcodes() if op != "equal"]

    def version(groupe, cote, debut, fin):                                 # la zone [debut, fin) de la base, vue par un côté
        sortie, p = [], debut
        for i1, i2, remplacement, c in groupe:
            if c == cote:
                sortie += b[p:i1] + remplacement
                p = i2
        return sortie + b[p:fin]

    tous = sorted(blocs(o, "o") + blocs(t, "t"), key=lambda h: (h[0], h[1]))
    sortie, conflit, pos, k = [], False, 0, 0
    while k < len(tous):
        debut, fin, groupe = tous[k][0], tous[k][1], [tous[k]]
        k += 1
        while k < len(tous) and (tous[k][0] < fin or tous[k][0] == debut):  # zones qui se chevauchent : on les traite ensemble
            fin = max(fin, tous[k][1])
            groupe.append(tous[k])
            k += 1
        sortie += b[pos:debut]
        zb, zo, zt = b[debut:fin], version(groupe, "o", debut, fin), version(groupe, "t", debut, fin)
        if zo == zt or zt == zb:
            sortie += zo
        elif zo == zb:
            sortie += zt
        else:
            sortie += ["<<<<<<< HEAD", *zo, "=======", *zt, f">>>>>>> {nom_branche}"]
            conflit = True
        pos = fin
    sortie += b[pos:]
    return ("\n".join(sortie) + "\n" if sortie else ""), conflit


# ---------------------------------------------------------------------------- 1. le même sha-1 que le vrai Git
d = MiniGit()
print("blob 'hello\\n' :", d._stocker("blob", "hello\n"))
print("attendu (git hash-object) : ce013625030ba8dba906f756967f9e9ca394464a")
print("même contenu, même objet :", d._stocker("blob", "hello\n") == d._stocker("blob", "hello\n"), "| objets :", len(d.objets))


# ---------------------------------------------------------------------------- 2. réécrire l'histoire change tous les identifiants suivants
def construire(premier_message):
    r = MiniGit()
    for i, message in enumerate([premier_message, "Ajoute les tests", "Corrige le calcul"]):
        r.ecrire("app.py", f"VERSION = {i}\n")
        r.add()
        r.commit(message)
    return r.log()


original, reecrit = construire("Premier commit"), construire("Premier commit (corrigé)")
for a, b in zip(original, reecrit):
    print(f"{a:<32} → {b}")
```

Changer un seul caractère dans le premier commit change **son** identifiant, donc celui de son enfant (qui contient l'identifiant de son parent), et ainsi de suite jusqu'au dernier. C'est pourquoi réécrire un historique déjà partagé (`rebase`, `commit --amend`, `push --force`) casse le travail des collègues : leurs commits pointent vers des identifiants qui n'existent plus dans la nouvelle version.

## Démonstration 2 : les contrôles automatiques d'une pull request

Avant même la revue humaine, des contrôles simples écartent les problèmes courants : messages non conventionnels, pull request trop grosse, secrets, données versionnées, absence de tests.

```python-run
import re


# ---------------------------------------------------------------------------- 3. les contrôles d'une pull request
TYPES = r"(feat|fix|docs|test|refactor|chore|perf|ci)"
SECRETS = re.compile(r"(api[_-]?key|secret|password|mot_de_passe)\s*[=:]\s*['\"]?[A-Za-z0-9_\-]{8,}|sk-[A-Za-z0-9]{10,}", re.I)


def controler_pr(commits, fichiers, max_lignes=400):
    """commits : messages ; fichiers : nom → (lignes ajoutées, contenu ajouté)."""
    problemes = []
    for m in commits:
        if not re.fullmatch(TYPES + r"(\([a-z0-9-]+\))?: .{5,72}", m):
            problemes.append(f"message non conventionnel : « {m} »")
    total = sum(n for n, _ in fichiers.values())
    if total > max_lignes:
        problemes.append(f"pull request trop grosse : {total} lignes (découpez-la)")
    for nom, (_, contenu) in fichiers.items():
        if nom.endswith((".env", ".pem", ".key")) or SECRETS.search(contenu):
            problemes.append(f"secret probable dans {nom}")
        if nom.endswith((".csv", ".parquet", ".pkl", ".joblib")):
            problemes.append(f"données ou modèle versionné : {nom} (utilisez un stockage d'artefacts)")
    if not any(n.startswith("tests/") for n in fichiers):
        problemes.append("aucun test ajouté ou modifié")
    return problemes or ["prête pour la revue"]


PR = {"PR 12 : seuil configurable": (["feat(api): seuil de décision configurable", "test: cas limites du seuil"],
                                     {"app/config.py": (25, "SEUIL = float(os.environ.get('SEUIL', 0.5))"), "tests/test_config.py": (40, "def test_seuil(): ...")}),
      "PR 13 : divers": (["wip", "correction", "maj"],
                         {"app/main.py": (380, "API_KEY = 'sk-abcdef1234567890'"), "data/clients.csv": (120, "id,nom\n1,Ana"), ".env": (3, "DB_PASSWORD=motdepasse123")})}
for titre, (commits, fichiers) in PR.items():
    print(f"\n{titre}")
    for p in controler_pr(commits, fichiers):
        print("  -", p)
```

La PR 13 cumule les défauts : une clé d'API dans le code et un fichier `.env` (à révoquer immédiatement, car ils resteront dans l'historique), un fichier de données clients, aucun test et des messages qui ne disent rien. Sur GitHub, ces contrôles tournent dans un workflow (chapitre 4) et un outil comme `pre-commit` les exécute même avant le commit, sur le poste du développeur.
