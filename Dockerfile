# Image unique pour un hébergement gratuit (Render) : interface Next.js + API FastAPI dans le même conteneur.
# Le serveur Next.js écoute sur $PORT et relaie /api/* vers l'API, qui n'écoute qu'en local (127.0.0.1:8000).

# ---------------------------------------------------------------- 1. Construction de l'interface
FROM node:22-bookworm-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# Render transmet les variables d'environnement du service comme arguments de build.
ARG NEXT_PUBLIC_DEMO_MODE=true
ARG NEXT_PUBLIC_PYODIDE_URL=https://cdn.jsdelivr.net/pyodide/v314.0.8/full/
ENV API_URL=http://127.0.0.1:8000 \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_DEMO_MODE=$NEXT_PUBLIC_DEMO_MODE \
    NEXT_PUBLIC_PYODIDE_URL=$NEXT_PUBLIC_PYODIDE_URL
RUN npm run build

# ---------------------------------------------------------------- 2. Image d'exécution
FROM python:3.13-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 \
    NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=10000
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 && rm -rf /var/lib/apt/lists/*
COPY --from=web /usr/local/bin/node /usr/local/bin/node

WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt
COPY backend/ backend/
COPY --from=web /web/.next/standalone web/
COPY --from=web /web/.next/static web/.next/static
COPY --from=web /web/public web/public
COPY deploy/start.sh /app/start.sh

# Utilisateur sans privilèges ; seuls les dossiers d'écriture lui appartiennent (médias, cache Next.js).
RUN useradd --create-home --uid 1000 academy \
    && mkdir -p /app/backend/media /app/web/.next/cache \
    && chown -R academy /app/backend/media /app/web/.next/cache \
    && chmod +x /app/start.sh
USER academy
EXPOSE 10000
CMD ["/app/start.sh"]
