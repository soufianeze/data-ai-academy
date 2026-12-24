---
title: Introduction théorique
kind: theorie
duration: 30
---

## 1. Intégration et livraison continues

- **Intégration continue (CI)** : à chaque modification proposée, une machine propre installe le projet, vérifie le style, exécute les tests. Une erreur est détectée en quelques minutes, par la personne qui vient de l'introduire, avant la fusion.
- **Livraison continue (CD)** : une fois la modification fusionnée, le même pipeline construit un artefact (une image Docker, un paquet, un modèle) et le publie, prêt à être déployé ; le **déploiement continu** va jusqu'à la mise en production automatique.

L'intérêt n'est pas seulement de gagner du temps : la CI rend les règles de l'équipe **exécutables** (« pas de fusion si un test échoue », « couverture d'au moins 80 % ») au lieu de les laisser à la bonne volonté de chacun.

## 2. Anatomie d'un workflow GitHub Actions

Un workflow est un fichier YAML dans `.github/workflows/`.

```yaml
name: ci
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
    paths: ["app/**", "tests/**", "requirements.txt", "Dockerfile"]

permissions:
  contents: read                      # le minimum par défaut

jobs:
  qualite:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: {python-version: "3.12"}
      - run: pip install ruff
      - run: ruff check . && ruff format --check .

  tests:
    needs: qualite
    runs-on: ubuntu-latest
    strategy:
      matrix:
        python: ["3.11", "3.12"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: ${{ matrix.python }}
          cache: pip                    # cache des paquets, clé dérivée de requirements.txt
      - run: pip install -r requirements.txt
      - run: pytest --cov=app --cov-fail-under=80
```

- **`on`** : les événements déclencheurs, filtrés par branche, étiquette ou chemin.
- **`jobs`** : chaque job s'exécute sur une machine neuve (`runs-on`) ; les jobs sont **parallèles** sauf si `needs` crée une dépendance.
- **`steps`** : des commandes (`run`) ou des actions réutilisables (`uses`), à **épingler** sur une version (`@v4`, ou mieux un SHA de commit pour les actions tierces).
- **`strategy.matrix`** : le même job pour plusieurs combinaisons (versions de Python, systèmes) ; `fail-fast` (vrai par défaut) annule les autres combinaisons au premier échec.
- **`if`** : une condition, par exemple `github.event_name == 'push'`.

## 3. Les barrières de qualité

Pour qu'elles protègent vraiment `main`, on active la **protection de branche** : fusion uniquement par pull request, jobs `qualite` et `tests` obligatoires et verts, au moins une relecture. Les contrôles typiques d'un projet data :

- linter et formatage (`ruff`), vérification des types (`mypy`) ;
- tests unitaires et d'intégration (`pytest`), seuil de couverture ;
- tests sur les données : schéma, valeurs manquantes, tests de régression du modèle sur un petit jeu de référence ;
- analyse de sécurité : dépendances vulnérables (`pip-audit`, Dependabot), secrets commités (`gitleaks`), image (`trivy`).

## 4. Construire et publier une image

```yaml
  image:
    needs: tests
    if: github.event_name == 'push' || startsWith(github.ref, 'refs/tags/v')
    runs-on: ubuntu-latest
    permissions: {contents: read, packages: write}
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with: {registry: ghcr.io, username: "${{ github.actor }}", password: "${{ secrets.GITHUB_TOKEN }}"}
      - uses: docker/metadata-action@v5
        id: meta
        with:
          images: ghcr.io/${{ github.repository }}
          tags: |
            type=sha
            type=semver,pattern={{version}}
            type=semver,pattern={{major}}.{{minor}}
      - uses: docker/build-push-action@v6
        with: {push: true, tags: "${{ steps.meta.outputs.tags }}", cache-from: type=gha, cache-to: "type=gha,mode=max"}
```

Chaque image porte l'**empreinte du commit** (traçabilité) ; une étiquette Git `v1.4.2` ajoute `1.4.2`, `1.4` et éventuellement `latest`. Le déploiement (chapitre 5) référence une étiquette **immuable** (`1.4.2` ou `sha-…`), jamais `latest`.

## 5. Les secrets

- Les secrets se déclarent dans les paramètres du dépôt ou d'un **environnement** (`production`, avec approbation obligatoire), et s'utilisent par `${{ secrets.NOM }}`.
- GitHub masque leur valeur exacte dans les journaux, mais **pas une valeur transformée** (encodée, inversée, découpée) : n'affichez jamais un secret.
- Les workflows déclenchés par la PR d'un dépôt dérivé (*fork*) n'ont pas accès aux secrets ; ne contournez pas cette protection avec `pull_request_target` sans comprendre le risque.
- Pour le cloud, préférez la **fédération OIDC** (le workflow obtient un jeton temporaire) à une clé d'accès stockée.
- `permissions:` donne au jeton `GITHUB_TOKEN` le minimum nécessaire.

## À retenir

- CI à chaque PR, CD après la fusion : les règles de l'équipe deviennent exécutables.
- Workflow = déclencheurs + jobs (parallèles sauf `needs`) + étapes ; matrices, conditions, cache.
- Protection de branche : jobs obligatoires, relecture.
- Images étiquetées par commit et par version sémantique ; déploiement sur une étiquette immuable.
- Secrets : jamais affichés, permissions minimales, OIDC pour le cloud.
