# Architecture

## 1. Principles

1. **One API, one database.** Apps never talk to each other directly. A cross-app effect = a DB write plus a
   `domain_events` row in the same transaction; the other apps poll `/api/sync` and refetch.
2. **Contract first.** zod schemas in `packages/contracts` are the single source of request/response shapes, used by
   the API for validation and by the apps for types. A screen can be built against typed fixtures before its endpoint
   exists.
3. **One app per role, every platform.** Each app is one React Native codebase (React Native CLI, Metro) that builds
   to iOS and Android, plus a web build of the same screens through react-native-web, and lays itself out for phone,
   tablet and desktop. Four apps to build, not eight.
4. **One repo, separate projects.** Each app, the API and the face service is its own project with its own
   `package.json` and `node_modules`. They share source folders (`packages/*`) by path, not by installing anything, so
   one project's dependencies can never break another's. Everything is versioned together.
5. **The demo never depends on a third party being up.** The LLM, the scout data providers and the face service all
   have a fallback (template text, cached snapshots, pre-computed matches).
6. **Numbers from the seed, layout from Figma.** Where they disagree, the seed wins for numbers and names (song
   titles, figures), Figma wins for layout and copy.

## 2. Stack

| Layer | Choice | Notes |
|---|---|---|
| Repo | one Git repo, independent npm projects (no workspaces), Node 22, TypeScript 5 strict | `packages/*` imported by relative path aliases |
| API | NestJS 11 on Fastify, `pg` (node-postgres) pool, raw parameterised SQL, zod for bodies/queries | no ORM; a tiny `db` helper (`query`, `one`, `tx`) |
| Auth | JWT HS256 via `jose`, bcrypt for passwords | roles: fan, manager, scout, artist |
| DB | Postgres 17/18 (Railway) | migrations = idempotent SQL files applied on every boot |
| Jobs | `@nestjs/schedule` (cron) inside the API | scout snapshots 06:00; domain_events cleanup |
| LLM | Anthropic SDK, model from `DISCO_MODEL` (default `claude-sonnet-5-5`), JSON-schema structured output | AI.md |
| Apps | bare React Native (latest stable, React Native CLI, Metro, Hermes), React Navigation 7 (with linking for web URLs), TanStack Query 5; web = react-native-web bundled by Vite | one per role |
| UI | `packages/ui`: RN components + tokens + charts (react-native-svg) | DESIGN.md; works on web unchanged |
| Storage | Railway bucket (S3 API) via `@aws-sdk/client-s3` + presigned URLs | prefixes faces/, media/, clips/, artists/ |
| Face | Python 3.11, FastAPI, OpenCV YuNet + SFace (optional AuraFace via onnxruntime), ffmpeg | private network only |
| Deploy | Railway: api, face, 4 static web services, Postgres, bucket | DEPLOY.md |

**Why one codebase per app for native and web**: the team wants mobile apps, desktop web and mobile web without
being overloaded. Metro builds the iOS/Android app; Vite with `react-native` aliased to `react-native-web` builds the
same `src/` for browsers. `packages/ui` gives every app the same components, so "matches the design" is solved once.
Where a platform needs something different (token storage, camera, file upload), a `*.web.tsx` / `*.native.tsx`
file pair handles it; both bundlers pick the right one. The desktop frames in Figma (1440 wide, 232 px sidebar) and the mobile frames
(390 wide, bottom nav + sheets) become two layouts of the same screens, switched by width.

## 3. Repo layout

```
apps/
  api/            NestJS API (Railway "api")
    migrations/   NNN_name.sql — applied in order on boot (DATA-MODEL §1 for number ranges)
    src/core/     config, db, clock (DEMO_NOW), auth (guard, roles), llm, storage, errors
    src/platform/ auth controller, sync controller, events service, accounts bootstrap, demo reset registry, ai guard
    src/fan/ src/management/ src/scout/ src/artist/ src/footage/   one Nest module per domain
    seed/         seed generators per domain (run inside the API at boot, guarded by seed_meta)
  fan/            React Native app — Fan          (ios/, android/, src/, index.js, web/ with index.html + vite.config)
  management/     React Native app — Management   (same layout)
  scout/          React Native app — Talent scout
  artist/         React Native app — Artist
services/
  face/           Python face-service (Railway "face", private)
packages/        plain TypeScript source, no package install of their own; apps import them by alias
  contracts/      zod schemas + inferred types, one file per domain (common, auth, sync, fan, management, scout, artist, footage)
  client/         API client (fetch), endpoint functions per domain, query keys, sync loop + event→query map, formatters (lei, 41K, +38%, dates in Europe/Bucharest)
  ui/             tokens, typography, components, charts, layouts (AppShell sidebar/bottom tabs, Sheet, Modal)
  config/         shared tsconfig base, eslint, prettier settings
docs/spec/        these specs        docs/notes/  per-session notes written during the build
```

## 4. Layouts and responsiveness

- Breakpoints (from `useWindowDimensions`): **phone < 768**, **tablet 768–1023**, **desktop ≥ 1024**.
- Desktop/tablet: left sidebar 232 px (`bg/nav`), content max width 1208 px, page padding 32 px, right-side panels
  (Disco, drawers) 380 px. Phone: top bar + bottom tab bar (5 items max), drawers/panels become bottom sheets,
  multi-column grids collapse to one column, tables become stacked rows.
- Every screen spec in the workstreams names the desktop and the mobile Figma frame; build both layouts of one screen.
- Web: React Navigation `linking` config maps every screen to a URL (`/artists/:id`, `/invite/:code`), so the web
  build has real URLs and the native apps accept the same paths as deep links (`arcadia-<app>://…`).

## 4a. How an app imports the shared folders and builds for each platform

- **Aliases**: `@contracts`, `@client`, `@ui` → `../../packages/<name>/src`. Declared once per app in
  `tsconfig.json` (`paths`), `babel.config.js` (`module-resolver`, used by Metro) and `vite.config` (`resolve.alias`).
- **Metro** (`metro.config.js`): `watchFolders` includes `../../packages`; `resolver.nodeModulesPaths` is only the
  app's own `node_modules` and `disableHierarchicalLookup` is on, so `react`, `react-native`, `react-native-svg` and
  `zod` always resolve from the app — one copy each. Shared packages therefore install nothing; every app installs
  their peer dependencies (react-native-svg, zod, @tanstack/react-query).
- **Web** (`apps/<app>/web/`): Vite + `@vitejs/plugin-react`, alias `react-native` → `react-native-web`,
  `resolve.extensions` puts `.web.tsx/.web.ts` first, `define` for `__DEV__` and `process.env.NODE_ENV`, an
  `optimizeDeps` include for RN libraries that ship untranspiled code (react-native-svg uses its web build). Output
  `apps/<app>/web/dist`. `npm run web` (dev server), `npm run build:web`.
- **Config**: `src/config.native.ts` reads `API_URL` from `react-native-config` (`.env`, git-ignored);
  `src/config.web.ts` reads `import.meta.env.VITE_API_URL`. Same exported names.
- **Libraries must work on both**: React Navigation, react-native-svg, react-native-safe-area-context,
  react-native-gesture-handler, react-native-reanimated (sheets) all have web support. Anything native-only (Keychain,
  image picker, camera) sits behind a `.native.tsx` file with a `.web.tsx` counterpart.

## 5. Auth and roles

- One `users` table, `role ∈ fan | manager | scout | artist`; artist accounts have `users.artist_id`.
- `POST /api/auth/login { email, password, app }` → JWT `{ sub, role, artistId? }`; allowed roles per app:
  fan app → fan, manager (the manager receives test sends); management → manager; scout → scout, manager;
  artist → artist. Expiry: 12 h staff, 7 days fans.
- Guards: global JWT guard (routes opt out with `@Public()`), `@Roles(...)` reads the role from the DB on each request
  (roles can change). Artist routes resolve the artist from `users.artist_id` in the DB, never from the request.
- Demo/staff accounts are created at boot from env vars (DEPLOY §4): manager, scout, Mira Vale (artist), demo fan.
  Passwords are hashed in Node; never stored in SQL files or docs.
- Token storage: `react-native-keychain` on phones, localStorage on web (wrapped in try/catch).

## 6. Cross-app sync

- Table `domain_events(id bigserial, type, roles text[], user_ids uuid[], artist_ids uuid[], payload jsonb, created_at)`.
- `EventsService.emit(type, audience, payload, tx)` inside the same transaction as the change.
- `GET /api/sync?since=<id>`: events visible to the caller (role in `roles`, or user in `user_ids`, or caller's artist
  in `artist_ids`), oldest first, max 200, `more` flag, plus `badges` (fan: unread inbox, new footage; scout: spikes
  today; manager: artists with pending onboarding; artist: new footage). `since=0` returns only the current cursor.
- `packages/client/sync`: a loop that polls every 3 s while the app is visible/active and invalidates the query keys
  mapped to each event type (`sync-map` per app), and fires toasts for a few types.
- Fans are never addressed by role (48K users); campaign sends rely on the per-fan `badges.inboxUnread`.
- Event catalogue: FLOWS.md §0.

## 7. Time

`DEMO_NOW = 2026-12-12T08:00:00Z` (10:00 Bucharest), overridable by env. Seeded data ends on 2026-12-11 (last full
day). "Today" in every metric = `DEMO_NOW`. Rows written live during the demo use real timestamps; the campaign
simulation compresses 72 h into 72 s (`DEMO_RESULTS_SPEED=3600`).

## 8. Environments

- **Local**: each session runs Postgres in Docker (`postgres:17`) or a local install, its own database
  `arcadia_<session>`, and its own API port. Apps point at the local API in development (`API_URL` / `VITE_API_URL`).
- **Production** (Railway, DEPLOY.md): the only shared environment. Phones and the jury use it.
- No staging. Every merge to `main` must leave production demo-able after the next deploy.
