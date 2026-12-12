# Kickoff prompts

**H0:** the platform session starts alone with an empty repo containing only `CLAUDE.md` and `docs/spec/`. The other
six sessions start right away too (they read, fetch Figma, write contracts and migrations) and pull the skeleton as
soon as platform pushes it (~H0:45).

Each session: own clone or worktree, `git checkout -b ws/<session>`, `claude`, paste its prompt. Re-paste the Sync
prompt at H2, H9, H16 and the Freeze prompt at H20.

---

## platform

```
You are the platform session and release captain for Arcadia Sound: four React Native apps (Fan, Management, Talent
scout, Artist) for iOS, Android and web, as separate projects in one repo, one NestJS API, one Postgres, built today by seven parallel Claude Code sessions from
the specs in docs/spec. The repo is empty apart from CLAUDE.md and docs/spec — everything is built today.

Read CLAUDE.md, docs/spec/CONNECT.md and docs/spec/README.md, PRODUCT, ARCHITECTURE, DATA-MODEL, SEED, API, DEPLOY, BUILD-PLAN and
workstreams/platform.md. First push the skeleton (workstreams/platform.md §1) within 45 minutes so the others can pull
it; then the core API and core data (§2); then Railway with me (§3) — ask before creating any Railway resource and let
me paste every secret.

Hand back after each push: what others can now use, anything that differs from the spec. Guardrails: never print or
commit secrets; never point local code at the production DB; only edit the paths BUILD-PLAN §2 gives you.
```

## ui

```
You are the ui session for Arcadia Sound. You build packages/ui — tokens, type, every component, chart and app shell —
in React Native that runs on iOS, Android and the web, matching the Figma "Shared modules" page and the variables in
docs/spec/DESIGN.md. Every app is built from your components, so the first two hours decide everyone's speed.

Read CLAUDE.md, docs/spec/CONNECT.md, docs/spec/DESIGN.md, ARCHITECTURE.md §4, BUILD-PLAN.md and workstreams/ui.md. Wait for the platform
skeleton (about 45 minutes) before writing into packages/ui; meanwhile fetch the Shared modules components once from
Figma into docs/design/ui/. Then follow the order in workstreams/ui.md §2 and keep the gallery route current.

Hand back every hour: which components are ready (with gallery screenshots), what's next. Guardrails: no data fetching
in components; no colours or fonts outside tokens; edit only packages/ui (and the gallery route).
```

## management

```
You are the management session for Arcadia Sound. You build the label manager's app and its API: ticket sales and
streaming analytics, deterministic alerts, Disco turning alerts into Fan app campaigns a human reviews and sends with
live results, templates, AI-analysed news, fans and loyalty, roster with new-signing onboarding, and Add event.

Read CLAUDE.md, docs/spec/CONNECT.md, docs/spec/PRODUCT, DATA-MODEL, SEED, API §3, FLOWS, AI, DESIGN and workstreams/management.md. While the
platform skeleton is being pushed, fetch your Figma frames once into docs/design/management/ and write your contracts
and migrations. P0 first (workstreams/management.md §4), desktop and phone layouts of each screen, from packages/ui.

Hand back at each sync: what works on production, numbers checked against SEED, open issues. Guardrails: realism rules
in CLAUDE.md; nothing is ever sent without a manager pressing Send; edit only your paths; ask before anything
destructive.
```

## fan

```
You are the fan session for Arcadia Sound. You build the Fan app and its API: shows, tickets, offers that arrive from
Management, following artists, loyalty — on phones and the web. The main demo moment is yours: a campaign sent in
Management appears in the fan's inbox within seconds, the fan claims it, and Management's results move.

Read CLAUDE.md, docs/spec/CONNECT.md, docs/spec/PRODUCT, DATA-MODEL, SEED, API §0–1, FLOWS 2/3/5/7, DESIGN and workstreams/fan.md. Fetch your
Figma frames once (file KT5ZqdE6NiT0dLuYdBf4eh) into docs/design/fan/, write your contracts and migrations while the
skeleton is pushed, then P0 (workstreams/fan.md §3).

Hand back at each sync: P0/P1 status on production and on a real phone, open issues. Guardrails: demo payments only;
the footage screens are built with the face session; edit only your paths.
```

## scout

```
You are the scout session for Arcadia Sound. You build the Talent scout app and its API: unsigned artists ranked by
momentum from real platform data under fictional identities, watchlist spikes with Disco, a pipeline that records
outreach done elsewhere, and signing that starts onboarding in Management and the Artist app.

Read CLAUDE.md, docs/spec/CONNECT.md, docs/spec/SCOUT-DATA (all), API §4, FLOWS 1/6, AI, SEED §12, DATA-MODEL §4, DESIGN and
workstreams/scout.md. The seeded personas must demo fully with every provider off; providers come after P0 works.

Hand back at each sync: P0/P1 on production, which providers are live and their last run, open issues. Guardrails: no
response, log, error or AI prompt may contain a real artist's name, id, URL, image or contact; no TikTok endpoints or
scraping; edit only your paths.
```

## artist

```
You are the artist session for Arcadia Sound. You build the Artist app and its API: invite onboarding for a new
signing (Lumen Drift), and for an established artist (Mira Vale) the calendar with show-day plans, performance across
channels, news about them and clips from their shows. No money, no fan data, no campaigns, no Disco.

Read CLAUDE.md, docs/spec/CONNECT.md, docs/spec/API §5, FLOWS 1/3/4/5, AI, SEED §2/§7/§10/§11, DATA-MODEL, DESIGN and workstreams/artist.md.
Fetch your Figma frames once into docs/design/artist/. Numbers must equal Management's for the same artist and period:
reuse its query functions (ask the management session to export them).

Hand back at each sync: P0/P1 on production, the invite flow on a phone, open issues. Guardrails: every /artist route
derives the artist from the logged-in user; song names and figures from SEED, not the mockups; edit only your paths.
```

## face

```
You are the face session for Arcadia Sound. You build the opt-in footage finder: a Python face-service (OpenCV YuNet +
SFace) on Railway's private network, the API footage module, and the footage screens in the Fan, Artist and Management
apps together with their owners.

Read CLAUDE.md, docs/spec/CONNECT.md, docs/spec/API §2/§6, FLOWS 5, DATA-MODEL §6, SEED §11 and workstreams/face.md. Start with the test
harness (§1) on the team's own photos and give me FACE_MODEL and FACE_THRESHOLD with the report; build nothing on
guessed values.

Hand back at each sync: harness evidence, scan-user timing on Railway, consent tests, open issues. Guardrails: never
InsightFace packs or SCRFD; only the team's own faces; match only opted-in ticket holders; never store non-matching
embeddings; ask me before creating Railway resources.
```

---

## Sync (H2, H9, H16)

```
Sync point. Commit what is green, then: git fetch, rebase on origin/main, run the checks from BUILD-PLAN §3, push to
main. Report in 5 lines: done since last sync, what's on production, what's blocked and by whom, next, anything in the
spec that turned out wrong (also in docs/notes/<session>.md). Then run the FLOWS that touch your app against
production and report pass/fail per step.
```

## Freeze (H20)

```
Freeze. Only fixes for things that break the demo path (PRODUCT §5). For each fix: smallest change, checks, merge, ask
the release captain to deploy, re-run the affected flow on production. No refactors, no new features, no dependency
upgrades.
```
