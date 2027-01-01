---
name: kasio-topic-ui
description: >-
  Build or customize a topic-specific Nuxt layer UI for Kasio under
  topics/<slug>/ui/ using shared auth, progress, content, search, media, and
  resource APIs and shared components/tokens. Use only when the user asks for a
  custom topic UI; content-only tasks use the shared fallback UI.
---

# Kasio Topic UI

Optional final stage of `kasio-content-pipeline`. Create a themed Nuxt layer
for a topic without duplicating shared backend logic.

## Preconditions

- The topic content under `topics/<slug>/` exists and passes
  `bun run content:validate`.
- Read `docs/CONTENT_SPEC.md` (especially section 9), `docs/ADD_TOPIC.md`
  (section 5), and
  `.agents/skills/kasio-topic-ui/references/ui-layer-guide.md`.
- Use the existing `topics/ai-engineering/ui/` layer as a reference for
  patterns, routes, and shared APIs — do not copy-paste it wholesale unless the
  user wants that theme.
- Clarify the user's desired style/learning experience if unspecified. Default
  to the shared fallback UI rather than inventing a large redesign.

## Output contract

```text
topics/<slug>/ui/
  nuxt.config.ts
  app/
    pages/topics/<slug>/...        # topic overview, section, lesson routes
    layouts/ components/ composables/ assets...  # topic-specific additions
```

- Route conventions must remain:
  - `/topics/<slug>`
  - `/topics/<slug>/sections/<section-id>`
  - `/topics/<slug>/sections/<section-id>/lessons/<lesson-id>`
  - extra pages use `?extra=<page-id>` on the lesson route.
- The root `nuxt.config.ts` automatically extends any topic layer that contains
  `ui/nuxt.config.ts`; a valid empty layer config is
  `export default defineNuxtConfig({});` (add only what the topic needs).

## Hard constraints

- **Do not** implement separate auth, DB, progress, content, media, or
  resource APIs in the layer. Use shared endpoints:
  - `GET /api/topics`
  - `GET /api/topics/:topic`
  - `GET /api/topics/:topic/sections/:section/lessons/:lesson`
  - `GET /api/progress`, `POST /api/progress/visit`,
    `POST /api/progress/complete`, `POST /api/progress/import`
  - `/api/resources/...`, `/api/media/...` (`?preview=1` returns the prebuilt
    code preview for text/code resources)
- In SSR/server-side data fetching, forward cookies with
  `useRequestHeaders(['cookie'])`.
- Use shared composables/components/tokens where available: `useAuth()`,
  `useProgress()`, `useToast()`, `UiIcon`, `QuizPanel`, `ToastHost`, and CSS
  tokens in `app/assets/css/`.
- Never copy protected content/assets into `public/`. Images must flow through
  the media API; code/resources through the resource API; all require a valid
  session.
- Preserve progress semantics: lesson progress keys are
  `section-id/lesson-id`; extra pages are supplementary and do not add
  lesson progress.
- Keep shared CSS/classes intact; scope new styles under the layer or a clear
  topic root class; keep responsive behavior and accessibility (keyboard focus,
  aria labels, semantic roles, reduced motion where relevant).
- Layer code is bundled at build time; never load untrusted runtime code.

## Procedure

1. Inspect the topic manifest (`/api/topics/<slug>` via the API or content
   loader) and source layer reference; list the screens needed (overview,
   section, lesson, optional star map/palette if the topic warrants it).
2. Design the topic experience around the user's requested theme and the
   topic's learning style; keep copy/labels consistent in the target language.
3. Create the layer and pages. Use `useAiTopic`-like composables in the layer
   for topic fetches; prefix `useAsyncData` keys with the topic slug to avoid
   collisions with other layers.
4. Ensure loading, empty, error, and unauthenticated states behave sensibly;
   auth middleware handles redirects to `/login`. Do not hardcode progress in
   local component state; read/update through `useProgress()`.
5. If custom components/animations are added, keep them performant and
   consistent with the shared design tokens; avoid blocking interaction and
   respect `prefers-reduced-motion`.
6. Verify:
   - `bun run content:validate`
   - `bun run typecheck`
   - `bun run build`
   - Runtime smoke test if possible using a temp DB and a free port (see
     `kasio-content-verify` reference `runtime-smoke.md`); check topic,
     section, lesson, media, resources, progress updates, and quiz rendering.
     Never delete `data/` or leave a background server running.
7. Report created/changed files and verification results to the user.

## Handoff

When the layer is ready and verified, return a concise summary: routes added,
topic theme/behavior implemented, checks run, and any remaining limitations.
