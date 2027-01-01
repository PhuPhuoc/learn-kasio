# AGENTS.md

Kasio is a multi-topic learning platform: **Nuxt 4 SSR/Nitro on Bun**, **SQLite** (better-sqlite3) for accounts/progress, and topic content packages in `topics/<slug>/` pre-rendered into JSON at build time. Topic-specific UI layers live in `topics/<slug>/ui/` and are auto-extended by `nuxt.config.ts`; topics without one use the shared fallback UI. User-facing docs/content are Vietnamese; agent skills are English.

## Commands

Bun >= 1.4.2 is the package manager/runtime. Run from repo root; scripts call Nuxt via `bun node_modules/nuxt/bin/nuxt.mjs`.

- `bun install` — install dependencies.
- `bun run dev` — pre-render content if stale, then dev server on `http://localhost:3000`.
- `bun run content:validate` — validate all `topics/*` content packages (`scripts/validate-content.ts`).
- `bun run content:build` — pre-render lessons + code previews into `.content-build/` (`scripts/build-content.ts`; skips when signature is unchanged; `-- --force` rebuilds).
- `bun run typecheck` — TypeScript check (app, server, topic layers).
- `bun run build` / `bun run preview` — production build / serve `.output/server/index.mjs`.
- `make check` — runs `content:validate` → `typecheck` → `build` (same gate as Docker image build).
- `bun run content:new -- <slug> --title "..." [--description "..."] [--section "..."] [--lesson "..."] [--ui]` — scaffold a topic (`make new-topic SLUG=... TITLE=...` wraps it).
- `bun run user:reset -- <username> [new-password]` — reset local DB password, revoke sessions.
- `bun run db:backup -- [dest-dir]` — online SQLite backup (default next to DB).
- Docker: `docker compose up -d --build` (or `make docker-up DOMAIN=...`), `docker compose exec app bun scripts/reset-password.mjs <username>`, `docker compose exec app bun scripts/backup-db.mjs /data/backups`.

No unit/E2E test suite or lint script is configured in `package.json`; rely on the commands above.

## Architecture

- `app/` — Nuxt frontend: portal/auth pages, `/topics/<topic>/...` route, layouts, components, composables (`useAuth`, `useProgress`, `useToast`), middleware/plugins.
- `server/` — Nitro API (`server/api/`: auth, topics, progress, media, resources, health), session middleware, and utilities in `server/utils/`.
- `server/utils/content.ts` — runtime loader for prebuilt `.content-build/` manifest + lesson JSON; topic visibility/access helpers; resource preview reader. `scripts/content-source.ts` + `scripts/build-content.ts` are build-only (source loader, Markdown/KaTeX/Shiki renderer, code previews). `server/utils/db.ts` — schema + migrations. `server/utils/auth.ts` — Argon2id/session/origin/rate-limit helpers.
- `shared/content-schema.ts` — Zod schemas for topic/section/lesson/extra/quiz; `scripts/validate-content.ts` enforces them. Spec: `docs/CONTENT_SPEC.md`; topic creation guide: `docs/ADD_TOPIC.md`.
- `topics/<slug>/` — published content (`topic.yaml`, `content/sections/<section>/<lesson>/{content.md,quiz.json,extra,code,outputs,assets}`); optional `topics/<slug>/ui/` is a Nuxt layer.
- `scripts/` — content pre-render, scaffold/validator, password reset, DB backup. `.agents/skills/` — portable content-ingest/outline/write/verify/UI skills (start at `.agents/skills/README.md`).

Graph pointer: `graphify-out/GRAPH_REPORT.md` + `graphify-out/graph.json` (generated locally, gitignored; covers app, server, scripts, shared, docs, `.agents/skills`; bulk `topics/` content excluded via `.graphify_build.json`).

## Conventions (repo-specific)

- API auth/guard: every content/progress/media/resource endpoint calls `requireUser(event)`; state-changing endpoints call `checkOrigin(event)` and validate input with Zod via `parseBody()` (`server/utils/validation.ts`). Throw `createError({ statusCode, statusMessage: 'Vietnamese message' })`; client surfaces via `errorMessage(err)` (`app/utils/api.ts`).
- Sessions/passwords: cookie `kasio_session` (HttpOnly, SameSite=Lax, Secure when HTTPS/`COOKIE_SECURE=1`); random token stored as SHA-256 hash in SQLite; Argon2id hashes; in-memory fixed-window rate limits. Open registration by design; no email recovery — reset via `bun run user:reset` / container script.
- Progress IDs: lesson UID is `<section-id>/<lesson-id>` (`lesson.uid`); never rename existing section/lesson/topic IDs without a DB migration. `legacyId` maps old Astro progress for `/api/progress/import`.
- Content is pre-rendered at build time into `.content-build/` (manifest + per-lesson JSON + resource previews); runtime never reads `.md` for lesson detail. Artifacts stay out of `public/` and are served only through authenticated APIs; `topics/` remains the source and serves media/resources from disk.
- `topic.yaml` supports `visibility: public|private` and `allowedUsers` usernames; every topic-scoped API must enforce access with `canAccessTopic`/`findAccessibleTopic`/`accessibleTopicIds` and return 404 to unauthorized users.
- Topic UI layers may add pages/components/CSS only and must call shared APIs/composables/components (`useAuth`, `useProgress`, `useToast`, `UiIcon`, `QuizPanel`, `ToastHost`, tokens in `app/assets/css/`); never implement their own auth/DB/progress API. Layer wiring is compile-time — rebuild after changing `topics/<slug>/ui/`.
- DB access is raw SQL through `useDb()` singleton (`better-sqlite3`, WAL, foreign keys on). Schema changes: append a new SQL string to `MIGRATIONS` in `server/utils/db.ts` (tracked by `PRAGMA user_version`); never edit an applied migration.
- SSR fetches forward cookies with `useRequestHeaders(['cookie'])`; shared client state uses namespaced `useState('kasio:...')` keys.
- Content work: use `.agents/skills/kasio-content-pipeline/SKILL.md` stages and treat `docs/CONTENT_SPEC.md`, `shared/content-schema.ts`, `scripts/validate-content.ts` as authoritative. Learning content defaults to Vietnamese; don't translate code/identifiers/slugs. Never fabricate facts — keep source provenance (`originalUrl`, coverage map).

## Gotchas & protected paths

- `data/` holds the live SQLite DB (`data/kasio.db`; override `DB_PATH`). Do not delete/modify it during tests or QA; use a temporary DB such as `DB_PATH=.kasio-work/<slug>/verify.db`.
- `sources/<slug>/` raw inputs (gitignored; `sources/README.md` tracked) are user-owned: never edit/delete. Staging/extracts go to `.kasio-work/<slug>/` (gitignored); published output to `topics/<slug>/`.
- Content/media resources are authenticated-only: no static copies in `public/`; access via `/api/media/...` and `/api/resources/...`.
- `topics/` and `.content-build/` are copied into the Docker image (`Dockerfile`); content changes need image rebuild/redeploy (`make docker-build` / `docker compose up -d --build`). `.content-build/` is gitignored; rebuild with `bun run content:build` after editing content.
- Content validator requires directory names to equal manifest ids, unique topic/lesson ids, valid quiz indexes, existing image/link targets, and regions pointing to real section ids.
- Env vars: `DB_PATH`, `CONTENT_DIR`, `CONTENT_BUILD_DIR`, `MEDIA_CACHE_DIR`, `COOKIE_SECURE=1`, `DOMAIN` (compose/Caddy), `NITRO_HOST`, `NITRO_PORT`. Secrets (`password_hash`, session tokens) must never be logged or printed.

## Definition of done

- Content changes: `bun run content:validate` exits 0 with no errors and `bun run content:build` succeeds (auto-run by dev/build).
- App/server/shared changes: `bun run typecheck` passes; run `make check` (validate + typecheck + production build) before finishing non-trivial changes.
- Runtime smoke tests for content/UI must use a temporary `DB_PATH` and never touch `data/`; for content imports follow `.agents/skills/kasio-content-verify/SKILL.md` and write `.kasio-work/<slug>/qa-report.md`.
- If you changed `topics/<slug>/ui/`, rebuild/restart dev server; layer changes are not hot-reloaded from a stale build.
- No test suite/linter exists here; do not add one unless requested.
