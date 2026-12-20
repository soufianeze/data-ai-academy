# Déploiement gratuit en ligne

La plateforme tourne gratuitement avec deux services :

| Rôle | Service | Plan | Pourquoi |
|---|---|---|---|
| Application (interface + API) | Render, service web Docker | Free | Déploiement depuis GitHub, HTTPS, mise à jour à chaque `git push` |
| Base PostgreSQL | Neon | Free | Sans carte bancaire et sans date d'expiration (la base gratuite de Render expire au bout de 30 jours) |

```
Navigateur ──HTTPS──▶ Render : conteneur unique (Dockerfile à la racine)
                       ├─ Next.js   (port public $PORT, relaie /api/* en local)
                       └─ FastAPI   (127.0.0.1:8000, jamais exposé)
                                │  SSL
                                ▼
                       Neon : PostgreSQL (Francfort)
```

Un seul conteneur suffit : le serveur Next.js relaie déjà `/api/*` vers FastAPI, si bien que l'interface
et l'API partagent la même origine et que le cookie de session `httpOnly` fonctionne sans configuration
CORS. Au démarrage, `deploy/start.sh` applique les migrations, charge le contenu s'il a changé, crée
l'administrateur et les comptes de démonstration, puis n'ouvre le port public qu'une fois l'API prête.

## Ce qu'il faut savoir sur les plans gratuits

- **Mise en veille** : sans visite pendant 15 minutes, Render arrête le service. La visite suivante
  affiche une page d'attente d'environ une minute, le temps du réveil. Neon suspend la base après
  5 minutes d'inactivité et la réveille en quelques centaines de millisecondes.
- **Heures gratuites** : Render accorde 750 heures d'instance par mois et par espace de travail, soit
  un service allumé en permanence.
- **Ressources** : 512 Mo de mémoire et 0,1 processeur. La plateforme en utilise environ 180 Mo ; le
  hachage des mots de passe est réglé à 10 tours (`BCRYPT_ROUNDS`) pour garder une connexion rapide.
- **Disque éphémère** : les fichiers téléversés depuis l'administration (vidéos, jeux de données) sont
  perdus à chaque redémarrage. En ligne, ajoutez les vidéos sous forme de liens YouTube ; les jeux de
  données livrés avec le contenu font partie de l'image et ne sont pas concernés.
- **Construction** : 500 minutes de build par mois sur le plan Hobby ; un déploiement en consomme 4 à 6.
- **Base** : 1 Go de stockage par projet Neon ; la base de démonstration pèse environ 10 Mo.
- **Carte bancaire** : aucune n'est demandée en principe. Render en réclame parfois une pour une
  vérification anti-fraude ; dans ce cas, fixez une limite de dépense de 0 $ dans
  *Workspace Settings › Build Pipeline*, sinon les minutes de build au-delà du quota seraient facturées.

## Étape 1 — Mettre le code sur GitHub

Le dépôt peut être privé. Depuis le dossier du projet :

```bash
git init -b main
git add .
git commit -m "Plateforme DATA & AI ENGINEERING ACADEMY"
git remote add origin https://github.com/<compte>/data-ai-academy.git
git push -u origin main
```

Le fichier `.gitignore` écarte déjà `node_modules`, les builds, les bases locales et les fichiers `.env`.

## Étape 2 — Créer la base sur Neon

1. Créez un compte sur [neon.com](https://neon.com) (connexion GitHub possible).
2. Créez un projet `data-ai-academy`, région **AWS Europe Central 1 (Frankfurt)**, la plus proche du
   service Render.
3. Ouvrez **Connect**, désactivez **Connection pooling** et copiez la chaîne de connexion. Elle
   ressemble à `postgresql://utilisateur:motdepasse@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require`.
   La connexion directe convient mieux aux migrations Alembic et au petit pool de connexions de l'API.

Gardez cette chaîne pour vous : elle se colle uniquement dans le formulaire de Render.
Les URL `postgres://` et `postgresql://` sont acceptées telles quelles, l'application impose le pilote
psycopg 3.

## Étape 3 — Déployer sur Render

1. Ouvrez `https://render.com/deploy?repo=https://github.com/<compte>/data-ai-academy`
   (ou, dans le tableau de bord Render : **New › Blueprint**, puis choisissez le dépôt).
2. Connectez-vous avec GitHub et autorisez Render à lire le dépôt.
3. Render lit `render.yaml` et demande trois valeurs :

   | Variable | Valeur |
   |---|---|
   | `DATABASE_URL` | la chaîne de connexion Neon |
   | `ADMIN_EMAIL` | l'adresse du compte administrateur |
   | `ADMIN_PASSWORD` | un mot de passe personnel (12 caractères minimum conseillés ; `Admin123!` est refusé en production) |

   `SECRET_KEY` (signature des sessions) est générée automatiquement par Render.
4. Cliquez sur **Deploy Blueprint**. La première construction dure 5 à 8 minutes. L'adresse publique
   s'affiche ensuite, par exemple `https://data-ai-academy.onrender.com`.

Vérification : `https://<adresse>/api/health` doit répondre `{"status":"ok", …}`.

## Après la mise en ligne

- **Administrateur** : connectez-vous avec `ADMIN_EMAIL` et `ADMIN_PASSWORD`. Ce mot de passe ne sert
  qu'à la création du compte ; changez-le ensuite depuis la page Profil.
- **Comptes de démonstration** : sept apprenants fictifs (`apprenant@academy.example`,
  `yasmine@academy.example`… mot de passe `Demo123!`) sont affichés sur la page de connexion pour que
  chacun puisse essayer la plateforme. Pour une promotion réelle, passez `DEMO_DATA` et
  `NEXT_PUBLIC_DEMO_MODE` à `false` dans *Environment* (Render reconstruit l'image), puis désactivez
  les comptes fictifs déjà créés depuis Administration › Apprenants.
- **Inscriptions** : `ALLOW_REGISTRATION=false` ferme l'inscription libre.
- **Domaine personnalisé** : *Settings › Custom Domains* dans Render (certificat HTTPS inclus).

## Mettre à jour

Chaque `git push` sur `main` redéploie automatiquement (`autoDeployTrigger: commit`).

- Un **nouveau chapitre** ajouté dans `backend/content/` est chargé au démarrage suivant.
- Le contenu n'est rechargé que si les fichiers ont changé : les modifications faites dans l'espace
  administrateur ne sont pas écrasées par un simple redémarrage.
- Pour réappliquer les fichiers à des **chapitres existants**, ajoutez la variable
  `FORCE_CONTENT_RELOAD=true`, laissez le service redémarrer, puis supprimez-la. La progression des
  apprenants est conservée (les éléments sont rattachés par des clés stables).

## Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| Le déploiement échoue avec `SECRET_KEY doit être définie` | variable supprimée | rétablir `SECRET_KEY` (*Generate*) |
| `ADMIN_PASSWORD par défaut interdit en production` | mot de passe `Admin123!` | choisir un autre mot de passe |
| Erreur de connexion à la base | chaîne Neon incomplète | recopier la chaîne avec `?sslmode=require` |
| Mot de passe administrateur perdu | — | changer `ADMIN_EMAIL` pour une nouvelle adresse : un nouvel administrateur est créé au redémarrage avec `ADMIN_PASSWORD` |
| Page d'attente à la première visite | réveil après mise en veille | patienter environ une minute |

## Reproduire l'image en local

```bash
docker build -t data-ai-academy .
docker run --rm -p 10000:10000 \
  -e ENVIRONMENT=production -e COOKIE_SECURE=false \
  -e DATABASE_URL="postgresql://academy:academy@host.docker.internal:5432/academy" \
  -e SECRET_KEY="$(openssl rand -base64 32)" \
  -e ADMIN_EMAIL="admin@academy.example" -e ADMIN_PASSWORD="un-mot-de-passe-local" \
  data-ai-academy
```

Puis ouvrez http://localhost:10000.
