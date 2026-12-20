FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Les réécritures /api/* sont figées au build : API_URL doit pointer vers le service backend.
ARG API_URL=http://backend:8000
ARG NEXT_PUBLIC_PYODIDE_URL=https://cdn.jsdelivr.net/pyodide/v314.0.8/full/
ARG NEXT_PUBLIC_DEMO_MODE=true
ENV API_URL=$API_URL \
    NEXT_PUBLIC_PYODIDE_URL=$NEXT_PUBLIC_PYODIDE_URL \
    NEXT_PUBLIC_DEMO_MODE=$NEXT_PUBLIC_DEMO_MODE \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S academy && adduser -S academy -G academy
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER academy
EXPOSE 3000
CMD ["node", "server.js"]
