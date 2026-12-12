# Build plan

Three people, seven Claude Code sessions, one empty repo, ~24 hours. The plan optimises for: nothing blocks for long,
nobody edits someone else's files, production is demo-able from Sync 1 onwards, and every app finishes its demo path
before anything else.

## 1. Sessions and people

| # | Session | Mission | Brief |
|---|---|---|---|
| 1 | **platform** (release captain) | monorepo, API core, core schema + seed, sync, auth, AI core, Railway, deploys | workstreams/platform.md |
| 2 | **ui** | `packages/ui`: tokens, type, every component and chart, app shells; then design QA across apps | workstreams/ui.md |
| 3 | **management** | Management API + app (the biggest: 6 analytics views, Disco, campaigns, templates, news, fans, roster, signings, add event) | workstreams/management.md |
| 4 | **fan** | Fan API + app | workstreams/fan.md |
| 5 | **scout** | Scout API + app + data providers | workstreams/scout.md |
| 6 | **artist** | Artist API + app | workstreams/artist.md |
| 7 | **face** | face-service + footage API + footage screens in Fan/Artist/Management (with their owners) | workstreams/face.md |

Suggested split (one human watches 2–3 sessions): **backend/infra person** → platform + face; **Alex** → management +
scout (owns the demo story and Figma); **front-end person** → ui + fan + artist. The ui session finishes its core in
the first 4 hours, which frees attention for the other two.

## 2. Ownership (edit only your paths)

| Session | Paths |
|---|---|
| platform | root files, `.railway/railway.ts`, `apps/api/src/{main.ts,app.module.ts,core,platform}`, `apps/api/migrations/000–009`, `apps/api/seed/core*`, `packages/contracts/{common,auth,sync}.ts`, `packages/client/{http,sync,format}*`, `packages/config`, `docs/notes/deploy-log.md` |
| ui | `packages/ui/**` |
| management | `apps/management/**`, `apps/api/src/management/**`, migrations 010–029, `seed/management*`, `packages/contracts/management.ts`, `packages/client/endpoints/management.ts` |
| fan | `apps/fan/**` (except footage screens), `apps/api/src/fan/**`, migrations 030–039, `seed/fan*`, `contracts/fan.ts`, `client/endpoints/fan.ts` |
| scout | `apps/scout/**`, `apps/api/src/scout/**`, migrations 040–049, `seed/scout*`, `contracts/scout.ts`, `client/endpoints/scout.ts` |
| artist | `apps/artist/**` (except footage screens), `apps/api/src/artist/**`, migrations 050–059, `seed/artist*`, `contracts/artist.ts`, `client/endpoints/artist.ts` |
| face | `services/face/**`, `apps/api/src/footage/**`, migrations 060–069, `seed/footage*`, `contracts/footage.ts`, `client/endpoints/footage.ts`, footage screens in `apps/fan/src/screens/moments/*` and `apps/artist/src/screens/footage/*` and the Management media tab component `apps/management/src/components/footage/*` (agree with the owners) |

Shared-by-append files: `packages/contracts/sync.ts` (event types: append your block), each app's sync map lives in
the app (`apps/<app>/src/lib/sync-map.ts`), `apps/api/src/platform/reset.registry` (register your hook from your module).

## 3. Git

- One GitHub repo for everything; the platform session pushes the skeleton at H0 (`.gitignore` ignoring `.env*`,
  `node_modules`, `dist`, `ios/Pods`, `ios/build`, `android/build`, `android/.gradle`, `*.keystore` except the debug
  one), branch protection off (speed), `main` is trunk. Each project installs its own dependencies (`npm install`
  inside `apps/<name>`); a change in one app can't break another app's install.
- Each session: own clone or worktree, branch `ws/<session>`; merge to `main` often (at least every 2 hours and at
  every sync point): `git fetch && git rebase origin/main`, run checks, `git push origin HEAD:main`. Rejected → rebase
  again. A conflict in a file you don't own → stop and ask its owner.
- Checks before pushing: `npx tsc --noEmit` in every project you touched, `npm test` in `apps/api` (if you touched
  the API), `npm run smoke` against your local API (if you touched the API), your app runs on web (`npm run web`) and
  on one simulator/phone (`npm run ios` or `npm run android`), open your screens.
- Commit messages: `<session>: <what>`.

## 4. Phases (H0 = start of the hackathon)

| Phase | When | platform | ui | management · fan · scout · artist | face |
|---|---|---|---|---|---|
| **0 Foundation** | H0–H2 | H0–H0:45 repo skeleton (4 bare React Native apps with Metro + Vite web build + React Navigation + fonts + QueryClient + auth placeholder, NestJS api with health, shared source folders), push → everyone pulls. Then: db helper + migration runner + core schema + core seed (artists, events, add-ons, 48,200 fans, follows, orders), auth (login/register/me, roles), sync + events service, demo accounts, AI core, Railway project + all services deployed with health pages | tokens, fonts, type, Button/Card/Input/Chip/Badge/KpiTile/ProgressBar/StatusBadge/AiTag, AppShell (sidebar + bottom tabs + breakpoints), PageHeader; a `/_ui` gallery route in the management app | read brief + PRODUCT + DESIGN; fetch your Figma frames once into `docs/design/<app>/`; write your contracts (zod) and your migrations; build first screens against typed fixtures with the ui primitives available so far | run the face test harness on the team's photos (workstreams/face.md §1) → model + threshold; scaffold `services/face` |
| **Sync 1** | H2 | api deployed with core data; logins work for all roles; every web app deployed (placeholder screens) | | rebase on main | |
| **1 API + screens P0** | H2–H9 | AI guard, reset registry, smoke script, CI-ish checks, help sessions; scout snapshot cron infra | charts (TrendChart, BarChart, HBar, Sparkline, ScoreRing), Table, Sheet/Modal, FilterButton/Panel/Sheet, DiscoPanel, ViewSwitcher, MediaRow, NewsItem, EventRow, ProspectRow, PipelineCard, ClipCard, FanAppPreview, QR | your domain schema + seed, endpoints, P0 screens desktop + phone layouts, sync map; switch fixtures → API | face-service deployed (private), enroll/scan-user, footage module, consent |
| **Sync 2** | H9 | deploy api + web; run FLOWS 1, 2, 3, 6 on production | design QA pass on all P0 screens vs saved Figma PNGs → issue list per app | fix list from QA; flows pass | flow 5 on staging data |
| **2 P1 + phones** | H9–H16 | release builds installed on the demo phones (DEPLOY §3), performance, logs, AI pre-warm script | QA fixes in ui, polish of shared components, empty/error/loading states | P1 features; phone layouts checked on real phones | footage screens with fan/artist/management; live selfie path < 15 s |
| **Sync 3** | H16 | full demo run (PRODUCT §5) on phones + laptop, three times | | fix list | |
| **3 Polish** | H16–H20 | fix list, reset complete, smoke | QA | P2 only if P0/P1 are solid | hardening |
| **Freeze** | H20–H24 | fixes only; rehearse; record fallback video; pitch | | | |

If a phase slips, cut from the bottom of the priority lists below — never skip a sync point.

## 5. Priorities

**P0 = the demo path (PRODUCT §5). P1 makes it credible. P2 only if everything above works.**

| App | P0 | P1 | P2 |
|---|---|---|---|
| Management | login; Overview · Ticket sales; Event analytics + Disco + campaign review + send + live results; Roster with new-signing onboarding panel, Create page, Add event; Reset demo; global filters | News + detail (+ analysis job), Fans & loyalty (+ Gold-only offer), Overview views All channels / Releases / Spotify / YouTube, Song all channels, Campaigns list | Apple Music view, Action templates editor + test send, follow-up campaign, schedule editor, Footage tab (face) |
| Fan | log in / sign up (1 step), Home (next show, offers, coming up), event detail, Calendar, Tickets + QR, Inbox + badge, offer claim, follow artist | checkout (choose tickets, add-ons, demo payment), Loyalty, Profile, Moments/footage finder (face), Privacy & face data | onboarding steps 2–4, ticket transfer/resell, presale, live mode, clip share editor |
| Scout | Discover (+ filters), Profile (+ stage menu), Watchlist + spike + Disco, Pipeline (+ card, log outreach, sign confirm), Signed | Compare (+ add), Add artist (search + paste link), real providers (Deezer, Last.fm, YouTube, MusicBrainz), snapshot job + spikes | Spotify/Instagram/Chartmetric/Soundcharts adapters, persona re-point command |
| Artist | invite onboarding (4 steps), Home (both states), Calendar + show detail | Performance (all + per channel), Song, News + detail, Footage (face) | profile photo upload |
| Face | consent + selfie enrol + scan-user on the showcase show + Moments list | upload + background scan, clip cutting, delete face data | AuraFace option, AI best-moment ranking |

## 6. Demo reset

`POST /api/management/demo/reset` (platform) calls each registered hook:
- management: delete campaigns made in the app and everything they wrote (notifications, offers, recipients, campaign
  events, orders), un-watch stories, restore template edits; delete events/schedule created by Add event today.
- fan: delete Fan app orders/tickets/claims made today, restore demo fan points and inbox read state.
- scout: restore seeded stages, logs, spike `logged_at`, watchlist; delete prospects added today by link; un-sign
  Lumen Drift (delete the artist created by sign with its invite, steps, connections, user; set the prospect back to
  negotiating).
- artist: delete artist users created by invite today; restore schedule edits.
- face: delete the team's matches, clips and references (the live demo re-enrols).
Then emit `demo.reset`. Must finish in < 5 s.

## 7. Definition of done (every item)

- Matches its Figma frames (desktop and phone) in layout and words; numbers come from the API.
- Loading, empty and error states; no blank screen; works at 375 px, 768 px and 1440 px on web and on a real phone.
- Cross-app reactions arrive through sync within 5 s.
- Demo reset brings it back.
- No secret printed or committed; no real identity in any scout response; no buyer location anywhere.
