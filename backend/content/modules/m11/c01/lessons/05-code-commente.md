---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

`MiniGit` reproduit le cœur de Git : une base d'objets adressés par leur SHA-1, un index, des commits qui pointent vers un arbre et leurs parents, des branches qui ne sont que des noms, et une fusion à trois voies qui détecte les conflits. On le fait vivre sur un scénario à deux branches, avec une fusion propre puis un conflit à résoudre.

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


# ---------------------------------------------------------------------------- 8. un scénario complet
depot = MiniGit()
depot.ecrire("README.md", "# Prévision des ventes\n")
depot.ecrire("app.py", "SEUIL = 0.5\nMODELE = 'regression'\nVERSION = 1\n")
print("statut :", depot.status())
depot.add()
print("après add :", depot.status())
depot.commit("Premier commit")

depot.branch("fonction/seuil")                                              # deux branches partent du même commit
depot.checkout("fonction/seuil")
depot.ecrire("app.py", "SEUIL = 0.7\nMODELE = 'regression'\nVERSION = 1\n")
depot.add("app.py")
depot.commit("Relève le seuil à 0.7")

depot.checkout("main")
depot.ecrire("app.py", "SEUIL = 0.5\nMODELE = 'regression'\nVERSION = 2\n")
depot.add("app.py")
depot.commit("Passe en version 2")
print("\nfusion de fonction/seuil :", depot.merge("fonction/seuil"))
print(depot.travail["app.py"])

depot.branch("fonction/modele")
depot.checkout("fonction/modele")
depot.ecrire("app.py", depot.travail["app.py"].replace("'regression'", "'foret'"))
depot.add()
depot.commit("Utilise une forêt aléatoire")
depot.checkout("main")
depot.ecrire("app.py", depot.travail["app.py"].replace("'regression'", "'boosting'"))
depot.add()
depot.commit("Utilise du boosting")
print("fusion de fonction/modele :", depot.merge("fonction/modele"))
print(depot.travail["app.py"])
try:
    depot.commit("Fusion")
except ErreurGit as e:
    print("commit refusé :", e)
depot.ecrire("app.py", "SEUIL = 0.7\nMODELE = 'boosting'\nVERSION = 2\n")   # on résout : l'équipe garde le boosting
depot.add("app.py")
depot.commit("Fusion de fonction/modele : garde le boosting")
print("\n".join(depot.log()))
print("objets stockés :", len(depot.objets), "| branches :", {b: (c or "")[:7] for b, c in depot.branches.items()})
```

## Lecture guidée

1. **`_stocker`** calcule l'identifiant comme Git (`type taille\0contenu`, puis SHA-1). Un même contenu n'est stocké qu'une fois.
2. **`add`** stocke le blob et note son identifiant dans l'index ; **`commit`** fige l'index dans un arbre, puis crée un commit qui pointe vers cet arbre et vers son ou ses parents, et déplace la branche courante.
3. **`checkout`** refuse de changer de branche s'il reste des modifications non validées : c'est ce que fait Git pour ne rien perdre (`git stash` permet de les mettre de côté).
4. **`base_de_fusion`** cherche l'ancêtre commun le plus récent. Si notre branche est cet ancêtre, la fusion est une simple **avance rapide** : on déplace le pointeur.
5. **`merge`** compare chaque fichier à la base ; un fichier modifié des deux côtés est fusionné ligne à ligne. La première fusion réussit (seuil d'un côté, version de l'autre) ; la seconde bute sur la même ligne modifiée différemment.
6. Tant que des marqueurs subsistent, **le commit est refusé**. Après résolution, le commit de fusion a **deux parents**.

Les mêmes étapes avec le vrai Git :

```bash
git switch -c fonction/modele
# ... modifier app.py, puis :
git commit -am "feat(modele): forêt aléatoire"
git switch main
git merge fonction/modele          # CONFLICT (content): Merge conflict in app.py
git status                         # both modified: app.py
# ... éditer app.py, retirer les marqueurs ...
git add app.py
git commit                         # message de fusion proposé
git log --oneline --graph --all
```
