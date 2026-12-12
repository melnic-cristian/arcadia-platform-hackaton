# Workstream: platform (repo, API core, core data, sync, auth, AI core, deploy) — release captain

Six sessions start on what you push in the first 45 minutes. Ship the skeleton small and correct, then the core.

Read: root `CLAUDE.md`, `docs/spec/{README,PRODUCT,ARCHITECTURE,DATA-MODEL,SEED,API,DEPLOY,BUILD-PLAN}.md`.

## 1. H0–H0:45 — skeleton (push to main as soon as it runs)

- One repo, separate projects, **no workspaces**: root has only `README.md`, `.nvmrc` (Node 22), `.gitignore`
  (node_modules, dist, `.env*`, `*.log`, ios/Pods, ios/build, android/build, android/.gradle), `packages/config`
  (tsconfig base, Prettier, ESLint settings each project extends) and a root `scripts/` folder (smoke).
- `apps/api`: NestJS 11 + Fastify, global prefix `/api`, CORS on, `/api/health`, config from env with validation,
  `npm run dev` / `build` / `start`.
- `apps/{fan,management,scout,artist}`: `npx @react-native-community/cli init` each (TypeScript template, latest
  stable React Native; app names ArcadiaFan, ArcadiaManagement, ArcadiaScout, ArcadiaArtist; bundle ids
  `ro.callantis.arcadia.<app>`), then per app: React Navigation (native stack + bottom tabs) with a `linking` config,
  react-native-svg, safe-area-context, gesture-handler, reanimated, react-native-keychain, react-native-config,
  @tanstack/react-query, zod; Metro config + Babel aliases + TS paths for `@contracts`, `@client`, `@ui`
  (ARCHITECTURE §4a); a `web/` folder with `index.html` (fonts via @font-face), Vite config (react-native →
  react-native-web) and `npm run web` / `build:web`; fonts linked natively; `config.native.ts` / `config.web.ts`;
  an auth context stub (keychain / localStorage); a placeholder home showing the app name. Prove each app runs on web,
  an iOS simulator and an Android emulator before pushing. The root component reserves where the sync loop and the
  AppShell go.
- `packages/contracts` (zod; `common.ts` with Role, AppId, APP_ROLES, Metric, AiText, AiBullets, Period),
  `packages/client` (empty endpoint files per domain), `packages/ui` (empty, owned by the ui session).
- `scripts/smoke` (root, its own tiny package) and a root `README.md` with: Postgres locally (Docker `postgres:17`),
  create `arcadia_<session>`, run the API, run an app on web / iOS / Android, where `.env` files go.

## 2. Core API (by Sync 1)

1. **db**: pg Pool from `DATABASE_URL`; helpers `query(sql, params)`, `one(sql, params)`, `tx(fn)`; bigint/numeric
   parsing to numbers where safe.
2. **migration runner** at boot: apply `migrations/*.sql` in order (each file one statement batch), log file names;
   then **seed runner**: each seed module `{ name, version, run(tx) }` skipped if `seed_meta` has the version.
3. **clock**: `demoNow()` from `DEMO_NOW` (default 2026-12-12T08:00:00Z), `lastDataDay()` = 2026-12-11.
4. **core schema** (DATA-MODEL §2) as migrations 000–009, and **core seed** (SEED §2–§5): artists, add-ons, events with
   ticket types and curves, 48,200 fans with exact tier counts, follows with the Iași-audience top-up, orders (Fan app +
   external) following the curves exactly, order add-ons, Fan app tickets, onboarding steps for the roster. Generate
   volumes in SQL (`generate_series`, `md5`/`hashtext` for deterministic randomness). First boot < 2 minutes; second
   boot < 1 s. Coordinate with management: they seed campaigns/analytics/news/attendance/schedule on top.
5. **auth**: register/login/me per API §0; bcrypt; JWT HS256 `{ sub, role, artistId }`; global guard with `@Public()`;
   `@Roles()` reading the role from the DB; helper to resolve the caller's artist id from the DB.
6. **accounts bootstrap** at boot from env (SEED §1): manager, scout (fixed id), Mira Vale artist (fixed id, artist_id),
   demo fan (fixed id, Silver, follows Mira Vale, 2 tickets Mira Vale · București), team fans. Upsert by fixed id;
   update e-mail/password from env; skip with a warning if env is missing.
7. **sync**: `EventsService.emit(type, audience, payload, tx?)`; `GET /api/sync` with audience filter and badges
   (ARCHITECTURE §6); boot cleanup of rows older than 2 days.
8. **client package**: `createApiClient({ baseUrl, getToken, onAuthError, timeoutMs 15 s })` with get/post/patch/del,
   query-string builder, `ApiError(status, message)`; `startSyncLoop({ app, fetchSync, invalidate, onBadges, onEvent,
   isActive, intervalMs 3000 })` (first call since=0 only takes the cursor; invalidates the union of mapped keys per
   batch; `more` → poll again immediately; swallow network errors); formatters: lei ("1,240 lei", "927K lei"), compact
   numbers (41K, 2.41M), signed percent (+38%, −4%), points ("−38 pts"), dates in Europe/Bucharest ("Sat 14 March",
   "14 MAR", "2 h", "Yesterday").
9. **AI core** (AI.md §1): llm client, ai-guard validators, `/api/ai/status`.
10. **reset registry** + `POST /api/management/demo/reset` (calls hooks, emits `demo.reset`).
11. **smoke script** (`npm run smoke -- --base <url>`): health, login per role (credentials from env), `/auth/me`,
    `/sync?since=0`, one GET per domain that exists, prints pass/fail per line, never prints tokens.

## 3. Railway (DEPLOY.md) — by Sync 1

In the existing empty project **Arcadia** (never the old `robust-caring`), declare everything in
`.railway/railway.ts` and apply it with the human (DEPLOY §0–§2; plan first, they approve), let them set the secrets, set variables (they paste values), deploy api + the four web apps,
confirm the smoke script passes against production, fill in the URLs in `docs/spec/CONNECT.md` §2–3 and push it.

## 4. All day

- Release captain: deploy `api`/`face` at sync points and on request (DEPLOY §5). Keep `docs/notes/deploy-log.md`.
- Review merges for ownership violations; keep `main` green (typecheck).
- Watch production logs after each deploy; 5xx → tell the owner with the request path (no bodies, no tokens).
- Phase 2: phone build plan (DEPLOY §3), AI pre-warm script (opens every demo GET once after a reset).

## 5. Acceptance

- Fresh DB: boot twice; second boot < 1 s of migrations/seeds; counts match SEED (48,200 fans; tiers 1,940/8,680/37,580;
  Iași 984 sold; KOSTA followers 9,420; Iași audience 3,120).
- Login works for every role in the right apps; a fan is refused by the scout app with 403.
- An event emitted for scouts doesn't appear in an artist's `/sync`.
- Reset runs all registered hooks in < 5 s.
