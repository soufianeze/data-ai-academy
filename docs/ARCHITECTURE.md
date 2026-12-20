# Architecture technique

## Vue d'ensemble

```
Navigateur ── Next.js 16 (React 19, TypeScript, Tailwind CSS 4, shadcn/ui)
   │            pages, rail de progression, lecteur de chapitre, quiz, graphiques (Recharts)
   │            éditeur Python : CodeMirror + Pyodide dans un Web Worker (code exécuté chez l'apprenant)
   │
   │  /api/*  (réécriture Next.js : même origine, cookie httpOnly)
   ▼
FastAPI ── services métier ── SQLAlchemy 2 ── PostgreSQL (SQLite accepté en développement)
   │         progression, quiz, badges, certificat (ReportLab), statistiques, chargement du contenu
   ├─ /api/static/datasets   jeux de données versionnés avec le contenu
   └─ /api/media             vidéos et fichiers importés par les administrateurs
```

## Choix techniques

| Choix | Raison |
|---|---|
| **Next.js App Router + React Query** | Pages majoritairement interactives : le rendu client avec un cache de requêtes (invalidation après chaque action) garde l'interface synchronisée sans code de rafraîchissement manuel. |
| **Réécriture `/api/*` par Next.js** | Une seule origine pour le navigateur : pas de CORS en production, cookie de session `httpOnly` + `SameSite=Lax` (protection XSS et CSRF), et le `proxy.ts` peut rediriger vers la connexion avant tout rendu. |
| **JWT dans un cookie httpOnly, Bearer accepté** | Le navigateur ne voit jamais le jeton ; les clients API (tests, scripts) utilisent l'en-tête `Authorization`. |
| **bcrypt, limitation des tentatives, contrôle de sécurité au démarrage** | Mots de passe hachés, 10 tentatives de connexion par 5 minutes, refus de démarrer en production avec des secrets par défaut. |
| **État de progression recalculé** | Le statut de chaque chapitre (verrouillé, disponible, en cours, validé, en préparation) est déduit des leçons terminées, des validations et des déblocages manuels. Ajouter, réordonner ou publier un chapitre ne crée donc jamais d'état incohérent. |
| **Correction côté serveur uniquement** | Les bonnes réponses ne sont jamais envoyées au navigateur avant la correction ; questions et réponses sont mélangées à chaque tentative. |
| **Pyodide dans un Web Worker** | Aucun code apprenant n'est exécuté sur le serveur (sécurité), l'interface reste fluide, une boucle infinie est interrompue au bout de 15 s, NumPy, pandas, Matplotlib et scikit-learn sont disponibles pour les modules suivants. |
| **Contenu versionné en YAML + Markdown** | Le contenu se relit, se versionne et se teste comme du code ; l'administrateur peut ensuite l'enrichir depuis l'interface. Les clés stables (leçons, exercices, TP) préservent la progression lors d'un rechargement. |
| **Alembic** | Évolution du schéma sans perte de données ; la migration initiale est générée depuis les modèles. |
| **JSON/JSONB** | Listes (objectifs, indices, critères) et réponses aux quiz stockées sans tables annexes, JSONB sous PostgreSQL. |

## Modèle de données

| Table | Rôle |
|---|---|
| `users` | Comptes, rôle `learner` ou `admin`, activité |
| `modules`, `chapters` | Programme ; un chapitre est `draft` ou `published` et peut surcharger le seuil global |
| `lessons` | Les 12 sections d'un chapitre (`objectifs` … `evaluation`), Markdown |
| `videos` | YouTube vérifiée, fichier importé ou emplacement réservé |
| `exercises` | Énoncé, code de départ, indices, solution, explication par ligne, tests automatiques, jeu de données |
| `quizzes`, `questions`, `choices` | Quiz formatif et évaluation finale (bloquante) |
| `assignments`, `submissions` | TP, projets de chapitre, projets majeurs de module et rendus corrigés |
| `lesson_completions`, `chapter_progress` | Sections terminées ; validation, meilleur score, tentatives, temps, déblocage manuel |
| `quiz_attempts` | Historique complet des tentatives (réponses, score, seuil appliqué) |
| `exercise_progress`, `activity_days`, `user_badges`, `certificates` | Exercices réussis, temps par jour, badges, certificats |
| `app_settings`, `audit_logs` | Règles de validation, journal des actions d'administration |

## Règles de déblocage

Pour chaque chapitre, dans l'ordre global (module puis chapitre) :

1. **validé** s'il possède une date de validation ;
2. sinon **verrouillé**, sauf si le chapitre précédent est validé, s'il s'agit du premier chapitre, s'il a été débloqué manuellement ou si le déblocage séquentiel est désactivé ;
3. un chapitre débloqué mais non publié est **en préparation** ;
4. sinon **en cours** (au moins une section terminée ou une tentative) ou **disponible**.

L'évaluation finale exige toutes les sections obligatoires terminées (règle désactivable), respecte le nombre maximal de tentatives et le délai après échec. Un score supérieur ou égal au seuil (seuil du chapitre, sinon seuil global) valide le chapitre ; le suivant se débloque immédiatement et la réponse de l'API l'indique. Un chapitre validé reste accessible et peut être retenté sans perdre sa date de validation.

## API

Documentation interactive : `/api/docs`.

| Préfixe | Routes principales |
|---|---|
| `/api/auth` | `register`, `login`, `logout`, `me`, `me/password` |
| `/api` | `modules`, `modules/{id}`, `chapters/{id}`, `chapters/{id}/corrections`, `assignments/{id}/solution`, `public/programme` |
| `/api` | `lessons/{id}/complete`, `progress/heartbeat`, `exercises/{id}/attempts` |
| `/api/quizzes` | `{id}`, `{id}/attempts`, `{id}/attempts/{attempt_id}` |
| `/api` | `me/dashboard`, `projects`, `assignments/{id}/submissions`, `certificates/me`, `certificates/me/pdf`, `certificates/verify/{code}` |
| `/api/admin` | `stats`, `rules`, `audit`, `learners`, `learners/{id}`, `learners/{id}/unlock`, `learners/{id}/certificate.pdf`, `users/{id}`, `submissions`, `export/progress.csv`, `export/attempts.csv`, `content/tree`, `modules`, `chapters`, `lessons`, `videos`, `exercises`, `quizzes`, `assignments`, `uploads` |

## Sécurité

- Les rôles sont vérifiés par l'API à chaque requête ; l'interface ne fait que masquer.
- Cookie `httpOnly`, `SameSite=Lax`, `Secure` activable (`COOKIE_SECURE=true` derrière HTTPS).
- En-têtes `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` côté API et interface.
- Imports de fichiers limités par extension et par taille, enregistrés sous un nom aléatoire.
- Le code Python des apprenants s'exécute uniquement dans leur navigateur.
- À prévoir en production : HTTPS, sauvegardes PostgreSQL, stockage objet (S3 ou équivalent) pour les vidéos, limitation de débit partagée (Redis) si plusieurs instances.

## Tests

- **Backend (pytest, 40 tests)** : authentification et politique de mots de passe, limitation des connexions, règles de déblocage, échec puis réussite, historique, règles administrateur (seuils global et par chapitre, tentatives, délai), déblocage manuel, gestion des contenus et des fichiers, statistiques et exports, revue des projets, certificat, qualité du contenu (solutions exécutées, explications complètes, jeux de données présents, rechargement sans perte de progression). Exécutés sur SQLite et sur PostgreSQL.
- **Bout en bout (Playwright, 3 scénarios)** : parcours complet d'un nouvel apprenant jusqu'au déblocage du chapitre 2, éditeur Python avec vérification automatique, administration (règles, déblocage manuel).
