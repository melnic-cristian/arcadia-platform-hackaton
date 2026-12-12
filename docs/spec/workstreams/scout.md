# Workstream: Talent scout (API module + app + data providers)

The A&R scout finds unsigned artists with momentum, watches them, records outreach done outside the app, and marks
them signed, which starts onboarding in Management and the Artist app. Real platform numbers, fictional identities.

Read: root `CLAUDE.md`, `docs/spec/SCOUT-DATA.md` (all), `API.md` §4, `FLOWS.md` 1 and 6, `AI.md`, `SEED.md` §12,
`DATA-MODEL.md` §4, `DESIGN.md`. Figma: page Talent scout `1:4` (frames in DESIGN §6) → `docs/design/scout/`.

## 1. You own

`apps/scout/**`, `apps/api/src/scout/**` (incl. `providers/`, `pseudonym`), migrations 040–049, `seed/scout*`,
`packages/contracts/scout.ts`, `packages/client/endpoints/scout.ts`.

## 2. Build order

1. Schema (DATA-MODEL §4) incl. `scout_refresh_scores` (SCOUT-DATA §5); seed the personas (SEED §12) and check the
   scores come out in the order Lumen > Ilinca > Mavi > NORVA > Petrol > Tudor > Ada > Mavik; Northline frozen at 86.
2. Endpoints (API §4), responses built only from `scout_*` tables except `scout_provider_refs` (never read outside the
   provider job). Discover KPIs and facets; profile metrics with provenance per number (source, date, demo);
   90-day series + "median tracked artist" (median of the same metric across prospects, indexed to this artist's
   day-90 value); knee (largest 7-day growth jump) → annotation; label evidence → verdict; why-now via AI.
3. Watchlist + spikes + Disco (only for a spike; actions from the allowed list: log_spike if the prospect is in the
   pipeline else add_to_pipeline; compare; open_contacts).
4. Pipeline: columns Discovered / Contacted / Negotiating / Signed (signed = roster artists signed via scout, "Now
   tracked in Management"); card drawer with stage, YOUR LOG, add a note, likely contact methods with their source
   (no drafting, no sending: "You reached out outside the app. Keep a record here so the team knows."), log outreach,
   remove from pipeline.
5. Sign (one transaction, idempotent; API §4) → Signed page with invite status, Resend, and a QR + link to the invite.
6. Reset hook (BUILD-PLAN §6).
7. P1: providers. Pseudonym generator (SCOUT-DATA §3.1) with a unit test; adapters Deezer (no auth), Last.fm,
   YouTube, MusicBrainz first, each `enabled()` by env; snapshot job (cron 06:00 Europe/Bucharest + manual run), real
   values replace demo values for the same day, never the reverse; pool building (cap 500); track by link; spike rule;
   `scout_provider_runs`. Start the job on production as soon as it works (real 24 h spikes by the demo).
8. P1: `npm run scout:repoint -- <persona> deezer:<id> youtube:<channelId> lastfm:<name>` adds refs to a persona
   (SCOUT-DATA §4); the persona keeps its fictional name.
9. P2: Spotify (metadata/releases only), Instagram Business Discovery, Chartmetric/Soundcharts (history backfill as
   real points).

## 3. Screens

| Route | Desktop | Phone | P |
|---|---|---|---|
| / Discover (+ filters) | 34:164, 42:1962 | 37:1148, 45:2337 | 0 |
| /artists/:id (+ stage menu, contacts) | 34:484, 41:1714 | 37:1285, 45:2235, 37:1377 | 0 |
| /watchlist (+ Disco) | 35:409 | 37:1576, 38:1477 | 0 |
| /pipeline (+ card, spike logged, log outreach, add artist) | 35:968, 35:1156, 41:1858, 41:2119, 42:2376 | 38:1755, 38:1850, 45:2138, 45:2292 | 0 (add artist 1) |
| Sign confirm | 35:1407 | 38:1954 | 0 |
| /signed | 35:1652 | 38:2019 | 0 |
| /compare (+ add) | 34:743, 42:2225 | 37:1449, 45:2466 | 1 |

Header: "ARCADIA SOUND · Talent scout", nav Discover · Watchlist · Compare · Pipeline · Signed, "Radu T. · A&R scout",
"· Demo data" next to every title. Avatars are initials only — never images.

## 4. Sync map

scout.* → pipeline, discover, watchlist · artist.signed/invite_opened/joined/platform_connected → signed, pipeline ·
demo.reset → everything. Toast on scout.spike.

## 5. Acceptance

- FLOWS 1 (steps 1–2) and 6 on production.
- With every provider disabled, the whole app demos on the personas.
- No response, log line, error or AI prompt contains a real artist name, id, URL, image or contact (grep the logs
  during a provider run).
- Every number on a profile shows its source and whether it is demo.
