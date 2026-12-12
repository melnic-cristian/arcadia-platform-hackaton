# Connections — where everything lives

One page every session reads first to connect to the design, the code and the running system. The platform session
fills in the `TBD` rows at H0 and Sync 1 and pushes this file; everyone else only reads it.

## 1. Design (Figma)

| What | Link |
|---|---|
| Label apps file (Management, Artist, Scout, Shared modules) | https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps |
| — Shared modules page (components, variables "Label tokens", text styles) | https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=0-1 |
| — Management page | https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=1-2 |
| — Artist app page | https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=1-3 |
| — Talent scout page | https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=1-4 |
| Fan app file (page "Fan app flows") | https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app |
| Every screen, by app, desktop and phone | DESIGN.md §6 (each node id is a direct link) |
| Saved copies of fetched frames | `docs/design/<app>/<node-id>-<slug>.md` + `.png` (written by each session, fetched once) |

Access: each Claude Code session connects the Figma MCP with an account that can open both files (Starter plan: small
MCP budget — fetch each frame once, then work from the saved copy). Pass the URL, or fileKey + nodeId with `-` → `:`.

## 2. Code (one repo, separate projects)

| What | Path |
|---|---|
| Repo | `git@github.com:melnic-cristian/arcadia-platform-hackaton.git` (branch `init-project`) |
| Rules for every session | `CLAUDE.md` (root) |
| Specs | `docs/spec/` — README, PRODUCT, ARCHITECTURE, DATA-MODEL, SEED, API, DESIGN, FLOWS, SCOUT-DATA, AI, DEPLOY, BUILD-PLAN, PROMPTS, CONNECT, `workstreams/<session>.md` |
| Notes written during the build | `docs/notes/<session>.md`, `docs/notes/deploy-log.md`, `docs/notes/qa-<app>.md` |
| API | `apps/api/` — `src/core`, `src/platform`, `src/{fan,management,scout,artist,footage}`, `migrations/NNN_*.sql`, `seed/` |
| Apps | `apps/fan/`, `apps/management/`, `apps/scout/`, `apps/artist/` — each: `src/` (screens, components, lib/sync-map.ts, config.native.ts / config.web.ts), `ios/`, `android/`, `web/` (index.html, vite config) |
| Face service | `services/face/` (+ `eval/` test harness) |
| Shared source | `packages/contracts/src/<domain>.ts` (zod), `packages/client/src/` (http, endpoints/<domain>.ts, query-keys, sync, format), `packages/ui/src/` (tokens, components, charts, shells), `packages/ui/fonts/`, `packages/config/` |
| Railway setup as code | `.railway/railway.ts` (platform; DEPLOY §0) |
| Who owns which path | BUILD-PLAN.md §2 |

## 3. Running system (Railway project **Arcadia** `267dce05-15bf-41ae-9114-d89b0b05dcce`, environment `production` `496ed0bc-938b-439b-a757-dcabc6b050ea`)

Empty at the start (checked 12 Dec 09:20: no services, volumes or buckets). The old project `robust-caring` is
pre-event work: never used, read or changed.

| Service | URL | Filled by |
|---|---|---|
| Custom domains (optional, Cloudflare) | TBD — DEPLOY §4a | platform + human |
| API | `https://api-production-66b96e10.up.railway.app/api` (health: `/api/health`) | platform, 12 Dec |
| Fan web | `https://web-fan-production.up.railway.app` (service `web-fan`, `apps/fan/fan-web/Dockerfile`) | platform, 12 Dec |
| Management web | `https://management-web-production-9954a048.up.railway.app` (service `management-web`, `apps/management/management-web/Dockerfile`) | management, 12 Dec |
| Scout web | TBD | platform, Sync 1 |
| Artist web | TBD (also `ARTIST_APP_URL` for invite links) | platform, Sync 1 |
| face | private only: `http://face.railway.internal:<port>` | face, Phase 1 |
| Postgres | reference variable `DATABASE_URL` on `api` and `face` — never copied anywhere | platform |
| Bucket | `arcadia-media`, prefixes `faces/`, `media/`, `clips/`, `artists/` | platform |

Variable names: DEPLOY.md §4. Values: only in Railway and in each person's git-ignored `.env` files.

## 4. Accounts for testing (names only)

Manager, scout, artist (Mira Vale), demo fan, team fans — e-mails and passwords are the env vars in SEED.md §1, kept in
the team's password manager. Never in the repo, docs or chat.

## 5. Local development

Postgres in Docker (`postgres:17`, port 5432), one database per session `arcadia_<session>`, API on port 3001–3007 (one
per session), apps on web via `npm run web`, on devices via `npm run ios` / `npm run android`. README.md (root) has the
commands once the skeleton exists.
