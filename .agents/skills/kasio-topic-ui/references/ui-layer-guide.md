# Topic UI layer guide

Reference for `kasio-topic-ui`. Check `docs/CONTENT_SPEC.md` section 9 and
`docs/ADD_TOPIC.md` section 5 for the current contract; this file summarizes
implementation patterns and pitfalls.

## 1. Layer wiring

- Location: `topics/<slug>/ui/`.
- Minimum config: `topics/<slug>/ui/nuxt.config.ts`:
  ```ts
  export default defineNuxtConfig({});
  ```
- Root `nuxt.config.ts` automatically adds every `topics/*/ui` with a
  `nuxt.config.ts` to `extends`; no root edits are needed for a normal layer.
- Pages in the layer follow the shared route layout:
  - `app/pages/topics/<slug>/index.vue`
  - `app/pages/topics/<slug>/sections/[section]/index.vue`
  - `app/pages/topics/<slug>/sections/[section]/lessons/[lesson].vue`
- To avoid conflicts with other layers/fallback pages, prefix local components,
  composables, CSS classes, state keys, and `useAsyncData` keys with the topic
  slug or a unique prefix.

## 2. Shared data APIs

Use these endpoints rather than reading files or querying SQLite directly:

| Endpoint | Purpose |
|---|---|
| `GET /api/topics` | topics visible to the logged-in user |
| `GET /api/topics/:topic` | topic manifest: sections + lessons + stats |
| `GET /api/topics/:topic/sections/:section/lessons/:lesson` | rendered lesson HTML, TOC, quiz, extras, resources |
| `GET /api/progress` | current user's progress |
| `POST /api/progress/visit` | record lesson visit |
| `POST /api/progress/complete` | mark/unmark lesson complete (`{topicId, lessonId, completed}`) |
| `POST /api/progress/import` | import legacy progress JSON |
| `GET /api/search?q=...` | authenticated FTS search |
| `GET /api/resources/...` | protected lesson resources/code |
| `GET /api/media/...` | protected + optimized media |

- `useRequestHeaders(['cookie'])` on the server so SSR calls include the session
  cookie. On the client, normal `$fetch` carries cookies automatically.
- A minimal topic fetch composable:
  ```ts
  export async function useTopicData(slug: string) {
    const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined;
    const { data } = await useAsyncData(`topic:${slug}`, () =>
      $fetch<{ topic: any }>(`/api/topics/${slug}`, { headers })
    );
    return { topic: computed(() => data.value?.topic || null) };
  }
  ```
- Handle 401 gracefully: route middleware/layout should redirect unauthenticated
  users to `/login`; do not hide auth failures with empty data silently.

## 3. Shared composables/components/tokens

- Progress: `useProgress()` from `app/composables/useProgress.ts` exposes
  `state`, `loaded`, `load()`, `toggleComplete()`, `recordVisit()`,
  `importLegacy()`, `isCompleted()`, etc. State is shared via Nuxt `useState`
  key `kasio:progress`; never create a second progress store.
- Auth: `useAuth()` exposes user state/login/register/logout.
- Toast: `useToast()` + `ToastHost` component.
- Icons/components: `UiIcon`, `QuizPanel`, `ToastHost`; topic layers can add
  topic-specific components.
- CSS tokens/components live in `app/assets/css/` (`base.css`, `shell.css`,
  `lesson.css`, `portal.css`, `responsive.css`). Use existing tokens
  (`--bg`, `--fg`, `--muted`, `--border`, `--surface`, `--accent`, `--success`,
  `--c1`…`--c6`, spacing, radii, shadows) instead of hard-coded palettes where
  possible.
- Lesson rendering: content HTML returned by the lesson API already handles
  KaTeX, Shiki code blocks with copy buttons, Mermaid hooks, images, tables,
  gloss tooltips; mount it in a container that matches the shared styles and
  initialize any client interactions needed (lightbox, diagram rendering, etc.)
  consistently with the reference topic layer.

## 4. Learning flow checklist

- Overview page: shows title/description, overall progress, sections list,
  continue CTA, optional region map/heatmap.
- Section page: lesson list with states (not started/visited/completed),
  progress ring/bar, next CTA.
- Lesson page: breadcrumbs, title/meta, TOC, reading progress, completion
  button (mark complete/unmark), rendered HTML, quiz UI, extras tabs
  (`?extra=<page-id>`), resources list, prev/next navigation.
- Sidebar/navigation: section list + completion percentages; keyboard and
  mobile behavior; collapse state if implemented.
- Extra pages must not create progress entries; lesson completion remains keyed
  by `section-id/lesson-id`.
- Search/palette/bookmarks are optional but if added must call shared APIs and
  never leak content to unauthenticated clients.

## 5. Pitfalls seen in this repo

- Do not use `localStorage` for progress; it is server-account progress now.
- Do not use static paths that bypass `/api/media/...`; protected content must
  not be placed in `public/`.
- Do not add API/server routes that duplicate shared auth/progress/content logic
  in the layer; keep UI-only.
- Do not rename existing lesson IDs in manifests/routes; progress uses them.
- Guard against missing optional fields (regions, extras, quizzes, resources)
  and empty states.
- Verify SSR works with cookie forwarding, not only client navigation.
- Stop any test server and use a temp DB; never delete `data/`.

## 6. Verification commands

```bash
bun run content:validate
bun run typecheck
bun run build
```

Runtime smoke tests: follow
`.agents/skills/kasio-content-verify/references/runtime-smoke.md` with a
temporary DB and free port. Check `/topics/<slug>`, a section, a lesson,
completion toggle, quiz rendering, media/resources, and responsive layout when
browser tooling is available.
