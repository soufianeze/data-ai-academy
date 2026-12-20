#!/bin/bash
# Démarrage du conteneur : migrations et contenu, API en local, puis interface publique sur $PORT.
set -euo pipefail

cd /app/backend
python -m app.cli init
# Le plan gratuit n'offre pas de terminal : FORCE_CONTENT_RELOAD=true réapplique les fichiers de contenu
# aux chapitres existants lors du prochain démarrage (la progression des apprenants est conservée).
if [ "${FORCE_CONTENT_RELOAD:-false}" = "true" ]; then
  python -m app.cli load-content --force
fi

uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 \
  --proxy-headers --forwarded-allow-ips='*' &
API_PID=$!

# Le port public ne s'ouvre qu'une fois l'API prête : aucune requête n'échoue pendant le démarrage.
for _ in $(seq 1 90); do
  if python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=2)" 2>/dev/null; then
    break
  fi
  sleep 1
done

cd /app/web
PORT="${PORT:-10000}" HOSTNAME=0.0.0.0 node server.js &
WEB_PID=$!

trap 'kill -TERM "$API_PID" "$WEB_PID" 2>/dev/null' TERM INT
# Si l'un des deux processus s'arrête, le conteneur s'arrête et l'hébergeur le relance.
set +e
wait -n "$API_PID" "$WEB_PID"
STATUS=$?
kill -TERM "$API_PID" "$WEB_PID" 2>/dev/null
exit "$STATUS"
