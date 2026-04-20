# Multi-stage build: compile the Vite frontend in one image, then ship
# only the server + dist into a slim runtime image.

# ---- Stage 1: build web ----
FROM node:22-alpine AS web-build
WORKDIR /app/web
COPY web/package.json web/package-lock.json* ./
RUN npm ci
COPY web/ ./
RUN npm run build

# ---- Stage 2: runtime ----
FROM node:22-alpine
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    DB_PATH=/data/zapicoff.db \
    STORAGE_DIR=/data/storage

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY server ./server
COPY --from=web-build /app/web/dist ./web/dist

RUN mkdir -p /data/storage/audio /data/storage/covers

EXPOSE 8080
VOLUME ["/data"]

CMD ["node", "--no-warnings=ExperimentalWarning", "server/index.js"]
