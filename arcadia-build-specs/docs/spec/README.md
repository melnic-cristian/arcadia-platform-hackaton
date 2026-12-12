# Arcadia Sound — build specs (Hackstage, 12–13 Dec 2026, team Callantis)

This folder plus the root `CLAUDE.md` is all that exists before the hackathon. **No code is pre-written.** Claude Code
sessions build everything during the event from these specs: the API, the database and its seed story, four apps for
iOS, Android and the web, the face service, and the deployment. The team's job on the day: run the sessions, decide,
integrate the real data sources and fine-tune.

## What gets built

| App | Who | Platforms |
|---|---|---|
| Fan | fans | iOS, Android, web (phone + desktop) |
| Management | label manager | same |
| Talent scout | A&R scout | same |
| Artist | signed artist | same |
| API + Postgres + face-service | — | Railway |

One React Native codebase per app (iOS, Android and web from the same code), one NestJS API, one database, all
in one repo as separate projects. Apps react to each other within seconds through a shared
event feed. Details: ARCHITECTURE.md.

## Read in this order

| File | Settles |
|---|---|
| CONNECT.md | where everything lives: Figma links, repo paths, Railway URLs (read first) |
| PRODUCT.md | the story, cast, realism rules, the demo script |
| ARCHITECTURE.md | stack, repo layout, layouts/breakpoints, auth, sync, time, environments |
| DATA-MODEL.md | every table and column, migration ranges per session |
| SEED.md | every number and name the demo shows |
| API.md | every endpoint and response shape, with owners and the events they emit |
| DESIGN.md | tokens, type, components, shells, and every Figma frame id per app |
| FLOWS.md | the cross-app flows (the integration tests) and the event catalogue |
| SCOUT-DATA.md | real data providers for Scout and what they can give today, pseudonyms, score, spikes |
| AI.md | every AI feature, the prompts, the guardrails |
| DEPLOY.md | Railway from zero: services, variables (names), release routine |
| BUILD-PLAN.md | sessions, ownership, git, phases with sync points, priorities, reset, done |
| PROMPTS.md | the kickoff prompt for each of the 7 sessions + sync and freeze prompts |
| workstreams/*.md | one brief per session |

## Before H0 (the humans)

1. At H0 create the empty GitHub repo and add `CLAUDE.md` at the root and this folder at `docs/spec/` (if the rules
   allow planning documents before the event you can do it earlier; either way no code exists before H0).
2. Decide who runs which sessions (BUILD-PLAN §1).
3. Have ready (in a password manager, never in the repo): Anthropic API key, Railway access, demo account passwords,
   optional YouTube / Last.fm API keys, an Apple developer account (or free provisioning) on the Mac that builds the iOS
   apps, Android Studio on whoever builds the Android apps.
4. Scout history: decide whether to buy a month of a history API (SCOUT-DATA §2). Default: real current numbers with
   demo history, labelled.
5. Pick which real artists back the scout personas, if any (SCOUT-DATA §4) — can wait until the afternoon.
6. The team takes the face photos for the footage demo (workstreams/face.md §1) on the morning of the event.
