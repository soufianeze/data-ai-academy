# DATA & AI ENGINEERING ACADEMY

Plateforme web de bootcamp intensif (12 semaines, 12 modules) en Data Science, Machine Learning, Deep Learning et AI Engineering, entièrement en français, avec progression verrouillée chapitre par chapitre.

**Version 2** : les **81 chapitres** des 12 modules sont rédigés au format complet, avec 12 projets majeurs et un espace administrateur. L'accès est **gratuit** : la plateforme ne contient ni paiement, ni offre, ni abonnement.

![Tableau de bord apprenant](docs/captures/tableau-de-bord.png)

Autres captures : [accueil](docs/captures/accueil.png), [chapitre](docs/captures/chapitre.png), [mobile](docs/captures/mobile-chapitre.png), [administration en mode sombre](docs/captures/administration-sombre.png).

## Ce que fait la plateforme

| Domaine | Fonctionnalités |
|---|---|
| Comptes | Inscription, connexion, déconnexion, rôles apprenant et administrateur, cookie de session httpOnly, limitation des tentatives de connexion |
| Parcours | 12 modules, barre latérale en « rail » de progression, cadenas, coches, barres de progression, score et date de validation |
| Déblocage | Premier chapitre ouvert à l'inscription ; les suivants s'ouvrent quand toutes les sections sont terminées **et** l'évaluation finale réussie (80 % par défaut) ; nouvelles tentatives illimitées par défaut ; historique conservé |
| 81 chapitres complets | Chacun en 12 sections : objectifs, théorie, explications, vidéos, code commenté, démonstrations exécutables, 8 exercices progressifs, quiz formatif (6 questions), TP, correction ligne par ligne, mini-projet, évaluation finale (12 questions). Au total : 648 exercices, 1 458 questions, 81 TP et 81 mini-projets |
| Vidéos | 4 vidéos francophones vérifiées (chapitre 1) ; **un emplacement réservé par chapitre**, à remplir depuis l'administration |
| Pratique | Éditeur Python dans le navigateur (Pyodide dans un Web Worker), tests automatiques, indices progressifs, 7 jeux de données téléchargeables |
| Tableau de bord | Progression globale, modules terminés, chapitres validés, temps de formation, série de jours, prochain chapitre, derniers résultats, graphiques d'activité et de scores, badges, projets, certificat |
| Administration | Statistiques et exports CSV, règles de validation (seuil, tentatives, délai, affichage des corrections, déblocage séquentiel), seuil par chapitre, déblocage manuel, gestion des modules, chapitres, leçons, vidéos (YouTube ou fichier importé), exercices, quiz, TP et projets, correction des rendus, journal d'administration |
| Certificat | PDF généré côté serveur, code de vérification public (`/certificats/verifier/<code>`) |
| Interface | Responsive (ordinateur, tablette, mobile), mode clair et sombre, accessibilité clavier |

## Démarrage rapide avec Docker

```bash
cp .env.example .env          # facultatif : adaptez mots de passe et SECRET_KEY
docker compose up --build
```

- Interface : http://localhost:3000
- Documentation de l'API : http://localhost:8000/api/docs

## Mise en ligne gratuite

Render (application) et Neon (PostgreSQL) hébergent la plateforme sans frais : le `Dockerfile` à la
racine réunit l'interface et l'API dans un seul conteneur, et `render.yaml` décrit le service. Trois
valeurs sont à saisir dans Render : la chaîne de connexion Neon, l'e-mail et le mot de passe de
l'administrateur. Pas à pas, limites des plans gratuits et dépannage : [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).

## Installation locale sans Docker

Prérequis : **Python 3.12+**, **Node.js 20.9+**, **PostgreSQL 14+** (ou SQLite pour un essai rapide).

### 1. Base de données PostgreSQL

```bash
psql -U postgres -c "CREATE USER academy WITH PASSWORD 'academy';"
psql -U postgres -c "CREATE DATABASE academy OWNER academy;"
```

### 2. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows : .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                 # SQLite possible : DATABASE_URL=sqlite:///./academy.db
python -m app.cli init               # migrations + programme + admin + apprenants de démonstration
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend (Next.js)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev                          # http://localhost:3000
```

Le frontend relaie `/api/*` vers le backend (`API_URL`, par défaut `http://localhost:8000`) : le navigateur ne parle qu'à une seule origine et le cookie de session reste `httpOnly` et `SameSite=Lax`.

## Comptes de démonstration

| Rôle | E-mail | Mot de passe | Situation |
|---|---|---|---|
| Administrateur | `admin@academy.example` | `Admin123!` | Accès complet |
| Nouvel apprenant | `apprenant@academy.example` | `Demo123!` | Chapitre 1 ouvert, rien de commencé |
| Apprenante avancée | `yasmine@academy.example` | `Demo123!` | Chapitre 1 validé après un échec, projet validé |
| Autres | `sara@`, `ines@`, `karim@`, `mehdi@`, `salma@academy.example` | `Demo123!` | Profils variés pour les statistiques |

Les données de démonstration se désactivent avec `DEMO_DATA=false`. En production (`ENVIRONMENT=production`), l'API refuse de démarrer avec la `SECRET_KEY` ou le mot de passe administrateur par défaut, et la page de connexion n'affiche que les comptes d'apprenants fictifs.

## Tests

```bash
# Backend : 1 748 tests (36 pour l'application, 1 712 pour les contenus)
cd backend && pytest
pytest --ignore=tests/contenu            # l'application seule, environ une minute
pytest tests/contenu -k m05-c03          # un seul chapitre
# Les mêmes tests sur PostgreSQL :
TEST_DATABASE_URL=postgresql+psycopg://academy:academy@localhost:5432/academy_test pytest

# Frontend : contrôle des types et build de production
cd frontend && npm run build

# Bout en bout (backend et frontend démarrés, base initialisée)
cd frontend && npx playwright install chromium && npm run test:e2e
```

Les tests de contenu exécutent chaque solution d'exercice avec ses tests automatiques, vérifient que chaque ligne de chaque correction est expliquée, que le code de départ ne passe pas les tests, et que le TP et le projet produisent les résultats annoncés.

## Commandes utiles

```bash
python -m app.cli load-content            # charge les nouveaux chapitres de backend/content
python -m app.cli load-content --force    # réécrit les chapitres existants (la progression est conservée)
python -m app.cli create-admin --email ... --password ... --name ...
python -m app.cli reset --yes             # efface et réinitialise la base (développement uniquement)
alembic revision --autogenerate -m "..."  # nouvelle migration après modification des modèles
```

## Structure

```
backend/
  app/
    api/            routes (auth, programme, apprentissage, quiz, espace apprenant, admin)
    models/         modèles SQLAlchemy (contenus, suivi, système)
    services/       progression et déblocage, quiz, badges, certificat, statistiques, chargement du contenu
    static/datasets jeux de données téléchargeables
  content/          programme (curriculum.yaml) et chapitres rédigés (YAML + Markdown)
  alembic/          migrations
  tests/            pytest
frontend/
  src/app/          pages (accueil, connexion, tableau de bord, programme, module, chapitre, projets, profil, admin)
  src/components/   interface (shadcn/ui), lecteur de chapitre, quiz, éditeur Python, graphiques
  public/           worker Pyodide
  e2e/              tests Playwright
docs/               architecture, programme pédagogique, rédaction de contenu, déploiement, feuille de route
deploy/start.sh     démarrage du conteneur de production (migrations, API, interface)
Dockerfile          image unique pour l'hébergement en ligne
render.yaml         description du service Render
```

## Documentation

- [Architecture technique et choix](docs/ARCHITECTURE.md)
- [Architecture pédagogique et programme](docs/PROGRAMME.md)
- [Rédiger et publier du contenu](docs/CONTENU.md)
- [Déploiement gratuit en ligne](docs/DEPLOIEMENT.md)
- [Feuille de route](docs/FEUILLE-DE-ROUTE.md)
