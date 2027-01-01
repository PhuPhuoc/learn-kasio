# Runtime smoke test

Reference for `kasio-content-verify`. Only use when runtime/tooling access is
available and a smoke test adds value. Never touch `data/` or the user's running
dev server.

## Safety rules

- Use a **temporary database**:
  `DB_PATH=.kasio-work/<slug>/verify.db`.
- Use a **temporary media cache**, e.g.
  `MEDIA_CACHE_DIR=.kasio-work/<slug>/media-cache`.
- Pick a free port (for example `3199` or another unused port); do not assume
  3000 is free.
- Only remove `.kasio-work/<slug>/verify.db*`, the temp cookie, and temp cache
  you created. Never run `rm -rf data/`, `.cache/`, or `.nuxt/` as cleanup.
- Stop the server process and clean up before finishing.
- The repo uses **Bun 1.4.2+**. Check `bun --version`.

## Preferred: production build + temp server

From the repo root, using shell variables:

```bash
SLUG=<topic-slug>
WORK=".kasio-work/$SLUG"
PORT=3199
mkdir -p "$WORK"
rm -f "$WORK/verify.db" "$WORK/verify.db-wal" "$WORK/verify.db-shm" "$WORK/cookie.txt"

bun run build
DB_PATH="$WORK/verify.db" \
MEDIA_CACHE_DIR="$WORK/media-cache" \
NODE_ENV=production \
NITRO_HOST=127.0.0.1 \
NITRO_PORT="$PORT" \
bun .output/server/index.mjs > "$WORK/verify-server.log" 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true; rm -f "$WORK/verify.db" "$WORK/verify.db-wal" "$WORK/verify.db-shm" "$WORK/cookie.txt"' EXIT

# Wait until ready (poll briefly; adapt if your environment lacks curl).
for i in $(seq 1 30); do
  curl -sf "http://127.0.0.1:$PORT/api/health" && break
  sleep 1
done
```

- `bun run build` is optional if `.output` was already built from current code,
  but rebuilding guarantees current content.
- If `bun run build` conflicts with a running dev server's `.nuxt` cache, do
  not stop the user's server without permission; tell the user or ask for a
  window to run the check. Prefer a temporary server on another port.

## HTTP checks

```bash
BASE="http://127.0.0.1:$PORT"
COOKIE="$WORK/cookie.txt"
VERIFY_PASS="verify-temp-pass"

# 1. Health
curl -sf "$BASE/api/health"

# 2. Auth boundary: must be blocked without session
curl -s -o /dev/null -w '%{http_code}\n' "$BASE/api/topics"   # expect 401

# 3. Register a temporary user in the TEMP database
curl -sf -c "$COOKIE" \
  -H 'Content-Type: application/json' \
  -H "Origin: $BASE" \
  -d "{\"username\":\"verify_tmp\",\"password\":\"$VERIFY_PASS\",\"displayName\":\"Verify Temp\"}" \
  "$BASE/api/auth/register"

# 4. Topic manifest + topic list
curl -sf -b "$COOKIE" "$BASE/api/topics/$SLUG" > "$WORK/verify-topic.json"
curl -sf -b "$COOKIE" "$BASE/api/topics" > "$WORK/verify-topics.json"

# Inspect the manifest (requires jq or adapt manually)
jq -c '.topic // .' "$WORK/verify-topic.json" | head -c 500; echo
```

Use the manifest to choose one real section and lesson, then:

```bash
SECTION=<section-id>
LESSON=<lesson-id>
curl -sf -b "$COOKIE" \
  "$BASE/api/topics/$SLUG/sections/$SECTION/lessons/$LESSON" \
  > "$WORK/verify-lesson.json"
jq -e '.lesson and .html' "$WORK/verify-lesson.json" >/dev/null

# SSR pages
curl -s -o /dev/null -w 'topic page: %{http_code}\n' \
  -b "$COOKIE" "$BASE/topics/$SLUG"
curl -s -o /dev/null -w 'lesson page: %{http_code}\n' \
  -b "$COOKIE" "$BASE/topics/$SLUG/sections/$SECTION/lessons/$LESSON"

# Pre-rendered code preview (choose a code resource path from lesson detail)
curl -sf -b "$COOKIE" "$BASE/api/resources/$SLUG/$SECTION/$LESSON/<resource-path>?preview=1" | head -c 500; echo
```

Check media/resources by extracting an image URL or resource path from the
lesson detail HTML/API and requesting it with the session cookie; expect `200`
and an image/content type, while bypassing the cookie returns `401`.

## Browser checks (if available)

- Open the running URL in a browser/headless browser with a temporary user:
  register, navigate to `/topics/$SLUG`, a section page, and one lesson.
- Confirm: topic renders, lesson body/images/code blocks/quiz render, progress
  controls work (mark complete updates counts), console has no fatal errors.
- Screenshots are optional evidence; save under `.kasio-work/$SLUG/` if useful.
- Shut down browser/tab and temporary server at the end.

## What to record in `qa-report.md`

- Exact commands/versions run and exit statuses.
- One lesson/topic verified (IDs), plus media/resource/search checks.
- Any skipped checks and why (no browser/tool/time; user approval).
- Temp artifacts cleaned and server stopped.
