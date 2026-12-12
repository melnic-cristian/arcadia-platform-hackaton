# Arcadia Sound — four apps, one API (Hackstage 2026, team Callantis)

This repo is built during the hackathon by several Claude Code sessions in parallel, from the specs in `docs/spec/`.
There is no code from before the event. Your session's brief is `docs/spec/workstreams/<session>.md`; the plan is
`docs/spec/BUILD-PLAN.md`. Read both, plus `docs/spec/CONNECT.md` (Figma links, paths, URLs) and
`docs/spec/PRODUCT.md`, before writing code.

## Hard rules

1. **Stay in your lane.** Edit only the paths your session owns (BUILD-PLAN §2). If you need a change elsewhere, ask
   that session's human.
2. **Contract first.** Request/response shapes live in `packages/contracts` (zod schemas, one file per domain), client
   calls in `packages/client`. Add the shape, then the endpoint, then the screen. Screens never call raw URLs.
3. **Never print secrets or environment variable values**: not in chat, logs, commits, docs or error messages.
   `.env*` files are git-ignored from the first commit and never read aloud.
4. **Production is shared.** Never point a local API at the production database. Only the platform session deploys
   `api`. Confirm with your human before anything destructive (deleting data, services, volumes).
5. **Migrations** are idempotent SQL files in `apps/api/migrations/`, in your number range (DATA-MODEL §1), applied on
   every boot. `IF NOT EXISTS`, deterministic seed ids, seeds guarded by `seed_meta`.
6. **Cross-app effects go through `domain_events`** (written in the same transaction as the change) and the sync map.
   An app never calls an endpoint that belongs to another app's domain to cause a side effect.
7. **AI only words facts.** Numbers are computed in SQL/TypeScript and passed in; the model's JSON output is validated;
   template text is the fallback. See `docs/spec/AI.md`.
8. **Match the design.** Layout, copy and components come from Figma (DESIGN.md has every node id). Numbers come from
   the seed and the API, never typed into a screen.

## Realism rules (judges and the team will check these)

- We never know where ticket buyers live. City data is streaming/Shazam listener cities only, labelled as such.
- Ticket sales come from the Fan app plus external sellers; tier is matched by buyer e-mail → Fan app account.
- Cross-platform movements: "rose after… — a correlation, not proof".
- Disco (the AI assistant) appears only on Management pages with an alert and on Scout watchlist spikes. Never in the
  Artist app or the Fan app.
- The platform can only: send a Fan app push (inbox item), make an in-app offer for chosen tiers, watch a news story,
  record outreach done outside the app. No press releases, no messaging artists, no "plan a show" from AI.
- Artist app: no money, no fan/loyalty data, no campaigns.
- Scout: identities are fictional; numbers are real or labelled "Demo data". Real identities never leave the server.
- Face matching: opt-in, ticket holders only, never store faces that don't match an opted-in fan.
- "Today" is frozen at Sat 12 Dec 2026 10:00 Europe/Bucharest (`DEMO_NOW`). Money in lei. Lowest tier is "Fan"
  (the designs say "Bronze"), currency is lei (the designs say €).

## Stack (ARCHITECTURE.md has the why)

- One repo, separate projects: every folder below has its own `package.json` and `node_modules`; no workspaces, no
  shared install. `apps/api` NestJS + Fastify + node-postgres, raw SQL, zod validation. `apps/{fan,management,scout,
  artist}` bare React Native (React Native CLI, Metro, TypeScript, React Navigation) — each one app for iOS and Android
  plus a responsive web build of the same code (react-native-web, bundled with Vite). `services/face` Python FastAPI.
  `packages/{contracts,client,ui}` are plain source folders that apps import by path (no install, no build).
- Data fetching: TanStack Query with keys from `packages/client/query-keys`. Sync: `packages/client/sync` polling
  `GET /api/sync` every 3 s, wired once in each app's root component.
- UI: only `packages/ui` components and tokens. No ad-hoc colours, fonts or spacing in app code.

## Working style

- Vertical slices: contract → endpoint → screen → sync, merged and working, then the next.
- Every screen has loading, empty and error states. Nothing blank on stage.
- Plain, short UI copy in the Figma tone. No filler, no emojis.
- If a spec and reality disagree, the working code wins: write it in `docs/notes/<session>.md` and tell your human.
