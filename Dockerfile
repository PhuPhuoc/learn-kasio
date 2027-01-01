# syntax=docker/dockerfile:1.7
FROM oven/bun:1.4.2-slim AS base
WORKDIR /app
ENV NITRO_TELEMETRY_DISABLED=1

FROM base AS deps
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM deps AS build
COPY . .
RUN bun run content:validate && bun run typecheck && bun run build

FROM oven/bun:1.4.2-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NITRO_HOST=0.0.0.0 \
    NITRO_PORT=3000 \
    DB_PATH=/data/kasio.db \
    MEDIA_CACHE_DIR=/data/media-cache
COPY --from=build /app/.output ./.output
COPY --from=build /app/.content-build ./.content-build
COPY --from=build /app/topics ./topics
COPY --from=build /app/scripts/reset-password.mjs ./scripts/reset-password.mjs
COPY --from=build /app/scripts/backup-db.mjs ./scripts/backup-db.mjs
COPY --from=build /app/package.json ./package.json
RUN mkdir -p /data /data/media-cache && chown -R bun:bun /data /app
USER bun
EXPOSE 3000
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", ".output/server/index.mjs"]
