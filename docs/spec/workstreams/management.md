# Workstream: Management (API module + app)

The label manager's app: ticket sales and streaming analytics, deterministic alerts, Disco turning alerts into Fan app
campaigns that a human reviews and sends (with live results), action templates, AI-analysed news, fans & loyalty,
roster with new-signing onboarding, and Add event. It is the largest workstream — P0 first, ruthlessly.

Read: root `CLAUDE.md`, `docs/spec/{PRODUCT,DATA-MODEL,SEED,API (§3),FLOWS,AI,DESIGN}.md`, `BUILD-PLAN.md`.
Figma: page Management `1:2` (frame list in DESIGN §6). Fetch each frame once into `docs/design/management/`.

## 1. You own

`apps/management/**`, `apps/api/src/management/**`, migrations 010–029, `seed/management*` (sales extras, analytics,
news, campaigns & templates, attendance, schedule), `packages/contracts/management.ts`,
`packages/client/endpoints/management.ts`.

## 2. Seed (your part of SEED.md)

§6 past shows + attendance, §7 analytics (exact first-28-day totals, Club Volta ramp, back catalogue, meta, cities),
§8 news (12 featured + 43 minor + previous week, fallback analysis rows), §9 templates + 11 past campaigns with
campaign events and orders, §10 schedule. Verify after seeding: Iași 984/2,400, 46 sold in the last 7 days; Club Volta
2.41M first 28 days, +38% vs Neon Bloc; Iași is Mira Vale's #2 city with 18% / 41K; Iași bundle audience 3,120;
KOSTA followers 9,420.

## 3. Rules (implement exactly)

**Event metrics** (as of the last full day, plus campaign orders the simulation has reached): sold, revenue, sold%,
days out (show date − 11 Dec), usual% = usual curve interpolated linearly at days out, pace = sold% ÷ usual%, status
(API §3). Forecast % = sold% + (100 − usual%) × (1 + min(1, pace)) ÷ 2 (capped 100) — "if nothing changes".

**Alerts** (deterministic, no LLM; ordered sales → releases → news):
1. `pace_below`: an upcoming event whose pace < a matching template's threshold (pace_below 75/70/60 → the
   strictest template that matches decides which templates are listed). Title "Mira Vale · Iași behind pace", detail
   "62% of usual pace, 14 weeks out." Severity danger if pace < 0.55, else warning. Also a baseline "behind" rule
   (pace < 0.85) drives the Overview KPI "Shows behind pace" independently of templates.
2. `release_no_push`: a release inside a template's window (42 days) with no sent push campaign for that artist since
   the release. "Club Volta has not been announced in the Fan app · 9,420 fans follow KOSTA in the Fan app and none were
   notified."
3. `news_flag`: a news item from the last 7 days classified risk or promo about a roster artist, not watched.
`templateIds` = enabled templates whose triggers match. Disco shows only on pages with ≥ 1 alert with ≥ 1 template.

**Audience** (real SQL counts, never location): push-on fans (`push_opt_in`) who follow the artist and/or bought any
of the artist's shows (by user or buyer e-mail), in the chosen tiers, minus current ticket holders of the event (if
rule set), minus anyone who got an offer in the last N days (guardrail). Iași bundle = 3,120 exactly (seed).

**Disco panel**: for each alert: "What I see" (facts computed: last-7-days tickets vs usual, streaming-city rank of the
event city, slowest ticket type; LLM phrases them), suggestions per matching template: audience count, benchmark from
that template's past sent campaigns ("Based on 6 past bundle campaigns with similar audiences"), forecast range
(offers: min/max past conversion × audience × 1.25 tickets per buyer, × 0.5 when the audience isn't linked to the
artist, capped by seats left and the redemption cap; pushes: past open-rate range × audience), pace-after note
("Pace would move from 62% to about 78% of usual"), confidence. "Prepare" → draft campaign (drafted_by_ai) → review.

**Campaign review** (13:1829): audience rules (follows / bought before / tiers / exclude holders / push on locked),
live count on every change, offer (what fans get, valid until, redemption cap, loyalty bonus), message title/text
("Rewrite with Disco"), channels: **Fan app notification** and **Event page banner** only (no Email), Fan app preview,
Disco forecast, Send "Now · to the Fan app inbox" (no scheduling), Save draft.

**Send**: in one transaction: campaign → sent; `fan_notifications` (kind offer/push) for every audience member; for
offers an `offers` row (window = now → now + window_hours; per-fan limit; cap; loyalty bonus) + `offer_recipients`;
emit `campaign.sent`. Then the **simulation** (demo only, deterministic per campaign id): for each member, delivered
(99%), opened with the template's past open rate by tier (default 45%), converted with past conversion by tier
(default 5%, ×0.5 if unlinked), ticket type weighted 70/20/10 (or the offer's type), qty 1 (75%) or 2, capped by seats
and cap; times spread over 72 simulated hours (opens: exponential, mean 5 h; buys: mean 1.5 h after open); writes
campaign_events and orders (channel fan_app, campaign_id) with simulated timestamps; results reveal them as
`sent_at + (now − sim_started_at) × DEMO_RESULTS_SPEED` passes (72 h in 72 s). Real Fan app claims are ordinary orders
with the campaign id and count immediately.

**Results** (13:2391): delivered / opened (open rate) / tickets / revenue, chart "tickets from this campaign · first 72
hours" vs a typical campaign curve, event now ("49% sold · 1,188 / 2,400 · was 41%"), who bought by tier, by ticket
type, follow-up suggestion (best-converting tier by rate; audience = that tier across the artist's linked fans minus
recent offer recipients) → "Prepare follow-up" draft from "Tier early access". No "Clicked through".

**Templates** (26:5733): list with on/off, editor: name, type, triggers (pace threshold, release window, news
categories), audience (tiers, follows, not bought, push on locked), offer (kind, open for, discount, per fan, cap),
message with variables {artist} {city} {date} {price} {tier} {release} {next_show} {venue}, guardrails (max 1 offer
per fan every N days, not in the last N days before the show, manager review always on), live Fan app preview filled
with the sample event (Mira Vale · Iași), audience estimate, "Send test to my Fan app" (only the caller's own inbox,
`is_test`, no offer). Edited templates are never overwritten by the seed; delete = soft delete.

**News**: feed tabs All / Risk / Promo / Positive / Neutral / Negative with counts; header "N mentions · M sources:
press, radio, TikTok, Instagram, YouTube, Reddit"; item: AiSentiment, source type · artist, age, headline, "AI: summary",
source · reach; Today's digest (facts → AI), Tone by artist (share with sentiment > −0.1). Detail: original
excerpt + "Open original", AI overview bullets, mentions in the last 6 hours (timeline), assessment (sentiment, risk
level, trend spreading/steady/fading from the timeline, likely impact, reach), actions: push an update to followers
(template "News update to followers" → campaign review), watch this story. Analysis job `POST /news/analyse`.

**Fans & loyalty** (13:2955): KPIs Fan app users 48.2K (+ new this quarter), Active last 30 days (bought, followed or
opened a Fan app message in 30 days), Repeat attendance (2+ shows), Gold fans, Following an artist; tier distribution;
per tier shows a year, add-on attach, offer conversion (from past offers), avg ticket spend; "What Disco noticed" (facts:
Gold VIP upgrade ratio, followers vs non-followers attendance gap, a streaming city with no upcoming show); top
streaming cities across artists (labelled streaming); most engaged fans by shows (pseudonymous tags, no city);
"Create Gold-only offer". No "Clips shared".

**Roster** (14:3694 + 46:5840): sortable table: monthly listeners, 30-day growth, upcoming shows, avg sell-through,
ticket revenue (period), Fan app followers, news tone, last release (first 28 days vs previous); insight line. A new
signing shows "New signing / Pending / None yet / Waiting for data" and the **onboarding panel** (banner "New signing
from Talent scout: Lumen Drift · 2 of 6 onboarding steps done. Two steps are waiting on the artist."; steps with
details and actions View scout profile (opens the Scout app URL), Resend, Create page, Add event).

**Add event** modal (no frame; build from components): artist, title, venue, city, date, doors, set time, capacity,
ticket types (label, capacity, price), On sale / Draft, "Tell followers in the Fan app". Usual pace curve: copy the
curve of the closest-capacity seeded event. API §3.

**Overview analytics views** (25:4111 … 26:5303): All channels (KPIs per channel, stacked weekly bars, channel table,
top songs, "What changed"), Releases (last 90 days list; selected: first-28-day KPIs vs previous release, daily chart,
per-channel split, Fan app alert), Spotify (songs list → streams, listeners, saves/save rate, playlist reach,
streams/day vs artist average, sources, top playlists, top listener cities), Apple Music (plays, listeners, Shazams,
purchases, Shazams by city), YouTube (views, Shorts views, watch time, avg view duration, subscribers; videos → views
per day, retention, traffic), Song all channels (per-channel KPIs, bars every 2 days, table, Fan app status card with
"Create push from template", "What the data says" with "correlation, not proof"). View switcher "View n of 6" with the
view in the URL. Source footnote on every view.

**Global filters**: Period (today, week, month, quarter, last 90 days, custom, per-event sales window), Artist, Event;
chips; state in the URL; every widget respects them. Event filter only on show-based pages.

## 4. Screens (desktop + phone)

| Route | Desktop | Phone | P |
|---|---|---|---|
| /login | — | — | 0 |
| / (Overview, `?view=sales|channels|releases|spotify|apple|youtube`) | 12:161, 25:4111, 25:4701, 25:5311, 26:4775, 26:5033 | 15:2938, 27:5053, 27:5233, 27:5538, 28:5491, 27:5769 | sales 0, others 1 (apple 2) |
| /songs/:id | 26:5303 | 28:5568 | 1 |
| /events, /events/:id (+ Disco) | 12:1082 | 15:3467, 15:3703 | 0 |
| /campaigns, /campaigns/:id (review / results) | 13:1829, 13:2391 | 16:3524, 16:3739 | 0 |
| /campaigns/templates(/:id) | 26:5733 | 28:6021, 28:6093 | 2 |
| /fans | 13:2955 | 16:4296 | 1 |
| /news, /news/:id | 14:2209, 14:2991 | 16:3958, 16:4233 | 1 |
| /roster | 14:3694, 46:5840 | 46:6084 | 0 |
| Filters | 12:885 | 15:3190, 15:3330 | 0 |

Campaigns list has **Reset demo** (confirm dialog) → `POST /management/demo/reset`.

## 5. Sync map (apps/management/lib/sync-map.ts)

artist.* → signings, roster · event.created → events, overview, signings, alerts · order.created / offer.claimed →
events, event analytics, overview, campaign results, fans · follow.changed → fans, roster · news.analysed → news,
overview · footage.* → media · demo.reset → everything. Toasts per FLOWS §0.

## 6. Acceptance

- PRODUCT §5 steps 2 and 4 on production, desktop and phone.
- Numbers on Overview, Event analytics and Roster match SEED and each other.
- Disco text with no API key falls back to template text, labelled "From your data"; with a key, "AI read".
- A new signing row never breaks a page (no 500s, no NaN).
