---
title: Introduction théorique
kind: theorie
duration: 30
---

## 1. Pourquoi versionner

Un projet de données change sans cesse : code de préparation, notebooks, configuration, requêtes. Git garde **chaque version validée**, permet de revenir en arrière, de travailler à plusieurs sans s'écraser et de savoir **qui a changé quoi et pourquoi**. GitHub (ou GitLab) héberge le dépôt partagé et ajoute la revue de code, les tickets et l'automatisation.

## 2. Les trois zones

```
copie de travail ──git add──► index (staging) ──git commit──► dépôt (historique)
       ▲                                                          │
       └──────────────── git checkout / git restore ◄─────────────┘
```

```bash
git init                         # crée le dépôt (.git)
git status                       # ce qui est modifié, indexé, non suivi
git add app.py                   # indexe une modification
git commit -m "feat: seuil configurable"
git log --oneline --graph        # l'historique
git diff                         # copie de travail vs index ; git diff --staged : index vs dernier commit
git restore app.py               # abandonne une modification non indexée
```

L'**index** permet de composer un commit précis : on n'y met que ce qui forme une modification cohérente.

## 3. Ce que Git stocke vraiment

- Un **blob** par contenu de fichier, un **arbre** (*tree*) par dossier, un **commit** qui pointe vers un arbre, ses parents, un auteur et un message.
- Chaque objet est identifié par le **SHA-1 de son contenu** : même contenu, même identifiant ; modifier un ancien commit change l'identifiant de tous ses descendants (l'historique est infalsifiable).
- Une **branche** n'est qu'un fichier qui contient l'identifiant d'un commit ; `HEAD` indique la branche courante. Créer une branche ne coûte rien.

## 4. Branches et fusions

```bash
git switch -c fonction/seuil     # crée la branche et s'y place
# ... commits ...
git switch main
git merge fonction/seuil         # avance rapide ou commit de fusion
```

La fusion cherche l'**ancêtre commun** (la base de fusion) et compare les deux branches à cette base, fichier par fichier, ligne par ligne :

| Base | Notre branche | Leur branche | Résultat |
|---|---|---|---|
| A | A | B | B (seuls eux ont changé) |
| A | B | A | B (seuls nous avons changé) |
| A | B | B | B (même changement) |
| A | B | C | **conflit** |

Un conflit apparaît avec des marqueurs :

```
<<<<<<< HEAD
MODELE = 'boosting'
=======
MODELE = 'foret'
>>>>>>> fonction/modele
```

On édite le fichier pour garder la bonne version (souvent après discussion), on retire les marqueurs, puis `git add` et `git commit`. Le **rebase** (`git rebase main`) rejoue nos commits au-dessus de `main` pour un historique linéaire ; il réécrit les identifiants, donc **on ne rebase jamais une branche déjà partagée**.

## 5. GitHub et les pull requests

1. On crée une branche courte par fonctionnalité ou correction.
2. On pousse (`git push -u origin fonction/seuil`) et l'on ouvre une **pull request** : description, lien vers le ticket, captures si besoin.
3. Des contrôles automatiques s'exécutent (tests, qualité, sécurité : chapitre 4) et un collègue **relit** : lisibilité, tests, cas limites.
4. On corrige, puis on fusionne (commit de fusion, *squash* ou *rebase*), et l'on supprime la branche.

**Bonnes pratiques** : des commits petits et cohérents ; des messages au format **Conventional Commits** (`feat:`, `fix:`, `docs:`, `test:`…) ; des pull requests de quelques centaines de lignes au plus ; une branche `main` protégée (pas de push direct, revue et tests obligatoires).

## 6. Spécificités des projets de données

- **Jamais de secrets** dans le dépôt (`.env`, clés d'API) : ils restent dans l'historique même après suppression. Utilisez des variables d'environnement et un `.gitignore`.
- **Pas de données volumineuses ni de modèles entraînés** : stockage d'objets, DVC ou registre de modèles (chapitre 3).
- **Notebooks** : videz les sorties avant de valider (`nbstripout`) pour des différences lisibles.

```gitignore
.env
__pycache__/
.venv/
data/
*.parquet
models/*.joblib
mlruns/
.ipynb_checkpoints/
```

## À retenir

- Copie de travail, index, dépôt : `add` compose, `commit` valide.
- Les objets sont identifiés par le SHA-1 de leur contenu ; une branche est un simple pointeur.
- La fusion compare chaque branche à l'ancêtre commun ; un conflit naît quand les deux ont changé la même ligne.
- Pull requests courtes, revues et testées ; messages conventionnels ; `main` protégée.
- Ni secrets, ni données, ni modèles dans Git.
