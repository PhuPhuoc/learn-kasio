# Hard Rules

- Never modify or delete `data/` (live SQLite DB); runtime checks use a temp DB via `DB_PATH=.kasio-work/<slug>/verify.db`.
- Never modify or delete raw inputs under `sources/<slug>/`; staging goes to `.kasio-work/<slug>/`, published content to `topics/<slug>/`.
- Never copy content, code samples, or media into `public/`; serve only through authenticated `/api/media/...` and `/api/resources/...` routes.
- Never rename existing topic/section/lesson IDs (progress is keyed by `<section-id>/<lesson-id>`) without a DB migration; never edit an applied `MIGRATIONS` entry in `server/utils/db.ts`.
- Every content/progress/media/resource/search API endpoint must call `requireUser(event)`; mutating endpoints must call `checkOrigin(event)` and validate input with Zod (`parseBody`).
- Topic UI layers under `topics/<slug>/ui/` must use shared APIs/composables/components; never add separate auth/DB/progress endpoints.
- Never log, print, or commit secrets, session tokens, or password hashes.
- Never run destructive or remote-mutating commands (DB reset, deploy, `docker compose up`, backup overwrite) without explicit approval for that exact command.
