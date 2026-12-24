---
title: Introduction théorique
kind: theorie
duration: 35
---

## 1. Le problème : « ça marche sur ma machine »

Une application de données dépend d'une version de Python, de bibliothèques, de paquets système, de variables d'environnement. Docker emballe tout cela dans une **image** portable ; un **conteneur** est une instance en cours d'exécution de cette image, isolée du reste de la machine. Contrairement à une machine virtuelle, un conteneur partage le noyau de l'hôte : il démarre en une seconde et pèse des centaines de mégaoctets, pas des gigaoctets.

## 2. Images et couches

Une image est une pile de **couches** en lecture seule, une par instruction du Dockerfile qui modifie le système de fichiers. À la construction, Docker **réutilise** une couche si l'instruction, la couche parente et (pour `COPY`) les fichiers copiés n'ont pas changé. Dès qu'une couche change, **toutes les suivantes** sont reconstruites.

```dockerfile
FROM python:3.12-slim                      # image de base précise et légère
WORKDIR /app
COPY requirements.txt .                    # d'abord ce qui change rarement…
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ app/                             # … puis le code, qui change souvent
USER 1000                                  # pas de root dans le conteneur
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

```bash
docker build -t prevision-api:1.0 .
docker run -d -p 8000:8000 --env-file .env --name api prevision-api:1.0
docker ps ; docker logs -f api ; docker exec -it api sh ; docker stop api
docker images ; docker history prevision-api:1.0     # les couches et leur taille
```

Le fichier **`.dockerignore`** exclut du contexte de construction ce qui n'a rien à faire dans l'image : `.git`, `data/`, `.env`, `tests/`, `__pycache__`. Il accélère la construction et évite d'embarquer des secrets.

## 3. La construction multi-étapes

Compiler certaines bibliothèques demande `gcc` et des en-têtes système, inutiles à l'exécution. Une construction **multi-étapes** installe tout dans une première étape, puis ne copie que le résultat dans une image propre :

```dockerfile
FROM python:3.12-slim AS construction
RUN apt-get update && apt-get install -y --no-install-recommends build-essential \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

FROM python:3.12-slim
COPY --from=construction /install /usr/local
COPY app/ /app/app/
WORKDIR /app
USER 1000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## 4. Volumes, réseaux, variables

- Le système de fichiers d'un conteneur est **éphémère**. Les données à garder (une base PostgreSQL) vont dans un **volume nommé**, qui survit à la suppression du conteneur ; un **montage de dossier** (*bind mount*) partage un dossier de l'hôte, pratique en développement.
- Les conteneurs d'un même **réseau** se joignent par leur **nom de service** (`db:5432`) ; seuls les ports publiés (`-p 8000:8000`) sont accessibles depuis l'hôte.
- La configuration passe par des **variables d'environnement**. Les secrets ne vont **jamais** dans `ENV` ou `ARG` du Dockerfile (ils restent lisibles dans l'image) : on les injecte à l'exécution (`--env-file`, secrets de l'orchestrateur, coffre du fournisseur cloud).

## 5. docker compose

```yaml
services:
  api:
    build: .
    ports: ["8000:8000"]
    environment:
      DATABASE_URL: postgresql://app:${DB_PASSWORD:?à définir}@db:5432/ventes
      LOG_LEVEL: ${LOG_LEVEL:-info}
    depends_on:
      db: {condition: service_healthy}
  db:
    image: postgres:16
    environment: {POSTGRES_PASSWORD: "${DB_PASSWORD:?à définir}"}
    volumes: ["donnees-pg:/var/lib/postgresql/data"]
    healthcheck: {test: ["CMD", "pg_isready"], interval: 5s, retries: 5}
volumes:
  donnees-pg:
```

```bash
docker compose up -d --build ; docker compose ps ; docker compose logs -f api ; docker compose down
```

`depends_on` avec `condition: service_healthy` attend que la base réponde avant de lancer l'API. Les variables `${…}` viennent d'un fichier `.env` placé à côté du fichier compose (et listé dans `.gitignore`).

## 6. Bonnes pratiques pour la data et l'IA

- Une image par service, de version précise (`python:3.12-slim`, pas `latest`), étiquetée par version de l'application (`prevision-api:1.4.2`) ou par commit.
- Les modèles entraînés viennent d'un registre de modèles (chapitre 3) ou d'un stockage d'objets au démarrage, ou sont copiés dans l'image pour un déploiement figé, mais jamais les données d'entraînement.
- Analyser les images (`docker scout`, Trivy) pour les vulnérabilités connues, et les reconstruire régulièrement pour profiter des correctifs.

## À retenir

- Une image est une pile de couches ; le cache réutilise une couche tant que rien en amont n'a changé : dépendances avant code.
- Image légère et de version précise, `.dockerignore`, multi-étapes, `USER` non root, `CMD` en forme JSON.
- Volumes nommés pour les données persistantes ; noms de services comme adresses ; secrets injectés à l'exécution.
- docker compose décrit plusieurs services, leurs dépendances, leurs contrôles de santé et leurs volumes.
