# Workstream: Artist (API module + app)

A signed artist sees their shows, their numbers, news about them and clips from their shows. Nothing else: no money,
no fan data, no campaigns, no Disco. Two personas: **Lumen Drift** (invite onboarding, empty first day) and **Mira
Vale** (established).

Read: root `CLAUDE.md`, `docs/spec/{API (§5),FLOWS (1, 3, 4, 5),AI,SEED (§2, §7, §10, §11),DATA-MODEL,DESIGN}.md`.
Figma: page Artist app `1:3` (frames in DESIGN §6) → `docs/design/artist/`. The frames say "Ape reci", "Lumini de
oraș", 612K: use the seed (Paper Lanterns, Salt & Static, Glasshouse; 228K monthly listeners; cities from §7).

## 1. You own

`apps/artist/**` (footage screens with the face session), `apps/api/src/artist/**`, migrations 050–059,
`seed/artist*` (platform connections), `packages/contracts/artist.ts`, `packages/client/endpoints/artist.ts`.

## 2. API rules

- Every route except invites: role artist; the artist id comes from the caller's user row. A track/show/news id that
  isn't the caller's → 404.
- Invites (public): preview sets opened_at once; accept creates the user (bcrypt, password ≥ 10, role artist,
  artist_id, e-mail = invite e-mail), marks `artist_app_invite` done, returns a session.
- Connect is simulated: Spotify for Artists connected → `streaming_data` done; YouTube handle "@<slug>"; TikTok
  automatic ("No login needed: the label tracks your public sound pages").
- Home `firstDay` when status onboarding or no analytics. KPIs: monthly listeners, streams 28 days (all channels),
  YouTube views 28 days, Shazams 28 days, each vs the previous 28 days — computed with the **same SQL as Management**
  (import Management's analytics query functions; ask the management session to export them) so both apps show the
  same numbers.
- Calendar from `artist_schedule` (+ sold% and On track/Behind from event metrics — percent only, never revenue).
  Status labels: On track, Behind, Draft (not on sale), Festival, Sold out.
- Performance per channel (all, spotify, apple_music, youtube) and Song: as API §5; cities are streaming listeners
  with the source line; "What changed" and song bullets via AI (artist variant); song bullets use "correlation, not
  proof" when they link platforms.
- News: the artist's items, categories mapped Promo opportunity / Positive / Neutral / Heads-up (risk and negative),
  no risk score, no actions; footer "News is read-only here. Your manager handles replies and announcements."

## 3. Screens

| Route | Desktop | Phone | P |
|---|---|---|---|
| /invite/:code (4 steps: Account, Profile, Connect, Done) | 51:615, 51:668, 51:742, 51:834 | 53:1063, 53:1100, 53:1139, 53:1194 | 0 |
| / Home (established) | 49:164 | 52:615 | 0 |
| / Home (first day) | 51:904 | 53:1244 | 0 |
| /calendar (+ show detail panel / screen) | 49:411 | 52:717, 52:818 | 0 |
| /performance?channel= ("View 1 of 4") | 49:627 | 52:892 | 1 |
| /songs/:id | 50:412 | 52:1018 | 1 |
| /news, /news/:id | 50:592 | 53:778, 53:887 | 1 |
| /footage, /footage/:showId, clip preview | 50:792 | 53:940, 53:1031 | 1 (with face) |
| /login | — | — | 0 |

Sidebar: Home · Calendar · Performance · News · Footage; user chip "Mira Vale · Manager: Andrei P.". Invite links work
as web URLs and as deep links (`arcadia-artist://invite/<code>`); on stage the phone may just open the web URL.

## 4. Sync map

event.created/updated, schedule.updated → calendar, home · news.analysed → news, home · footage.* → footage, home ·
artist.onboarding_step → me · demo.reset → everything. Toast on event.created.

## 5. Acceptance

- FLOWS 1 steps 4–7 on a phone while Management ticks live; FLOWS 3 shows the new show.
- As Mira Vale, Home numbers equal Management's for the same artist and period.
- No response from `/artist/*` contains revenue, tiers, follower counts from the Fan app, or campaign data.
