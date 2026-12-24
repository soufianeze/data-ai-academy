# Rédiger et publier du contenu

Deux voies complémentaires :

- **Fichiers versionnés** (recommandé pour les chapitres complets) : `backend/content/`, puis `python -m app.cli load-content`.
- **Espace administrateur** (`/admin/contenus`) : création et modification directes, idéal pour les ajustements, l'ajout de vidéos originales et les quiz.

## Structure d'un chapitre

```
backend/content/
  curriculum.yaml                 # modules, chapitres, projets majeurs
  modules/m01/c01/
    chapter.yaml                  # vidéos, exercices, quiz, TP, projet
    lessons/01-objectifs.md       # une leçon par fichier, dans l'ordre
```

Dans `curriculum.yaml`, ajoutez `content: modules/mXX/cYY` au chapitre : il sera chargé et publié.

### Leçons (Markdown)

````markdown
---
title: Introduction théorique
kind: theorie          # objectifs, theorie, explications, videos, code, demo, exercices, quiz, tp, correction, projet, evaluation
duration: 40           # minutes
required: true         # false pour l'évaluation finale
---
Texte en Markdown (tableaux, formules $x^2$).

```python-run
print("Bloc exécutable dans le navigateur")
```

> [!TIP]
> Encadrés : NOTE, TIP, WARNING, IMPORTANT.
````

Les sections `videos`, `exercices`, `quiz`, `tp`, `correction`, `projet` et `evaluation` affichent automatiquement, sous leur texte, les éléments correspondants de `chapter.yaml`.

### Exercices

```yaml
exercises:
  - key: ex01-fiche-produit        # clé stable : conserve la progression lors d'un rechargement
    title: Fiche produit
    difficulty: facile             # facile | intermediaire | avance
    objective: ...
    statement: |                   # Markdown
    starter_code: |
    hints: [indice général, indice plus précis, indice presque complet]
    solution: |
    explanations: {1: "explication de la ligne 1", 2: "..."}   # chaque ligne non vide
    check: |                       # exécuté après le code de l'apprenant
      assert total == 45.15, "message affiché à l'apprenant"
    dataset_url: /api/static/datasets/fichier.csv
    dataset_name: fichier.csv
```

Dans `check`, `_sortie_` contient l'affichage produit et `_code_` le code soumis. Les tests de `backend/tests/contenu/` vérifient automatiquement que la solution passe les tests, que le code de départ ne les passe pas et que chaque ligne de la solution est expliquée.

Les blocs `python-run` s'exécutent dans Pyodide : bibliothèque standard, NumPy, pandas, SciPy, scikit-learn, Matplotlib et SQLite, sans accès réseau. Chaque bloc est autonome. Le code qui exige un serveur, un GPU ou une clé se présente dans un bloc simple (`python`, `bash`, `yaml`), et sa version exécutable est une simulation annoncée dans la note technique du chapitre.

### Quiz

```yaml
quizzes:
  - kind: final                    # validation (formatif) | final (bloquant)
    title: Évaluation finale du chapitre
    questions:
      - type: single               # single | multiple | truefalse
        prompt: Qu'affiche ce programme ?
        code: |
          print(7 // 2)
        choices:
          - {text: "`3`", correct: true}
          - {text: "`3.5`"}
        explanation: "..."
        review: theorie            # section proposée en cas d'erreur
```

## Vidéos : règle de vérification

Aucun lien vidéo n'est ajouté sans vérification. Pour chaque vidéo YouTube : ouvrir la page, contrôler le titre, la chaîne, la langue (français) et la disponibilité publique, puis renseigner `verified_at`. Dans l'interface d'administration, la case « J'ai vérifié que la vidéo est accessible et en français » remplit cette date. Les vidéos originales s'importent comme fichiers (MP4, WebM, MOV) ou remplacent l'emplacement réservé.

## Recharger le contenu

```bash
python -m app.cli load-content          # ajoute les nouveaux chapitres, ne touche pas aux chapitres existants
python -m app.cli load-content --force  # réécrit les chapitres déclarés dans les fichiers
```

`--force` met à jour les leçons, exercices et TP par leur clé : les sections déjà terminées par les apprenants restent cochées. Les tentatives de quiz passées conservent leur score.
