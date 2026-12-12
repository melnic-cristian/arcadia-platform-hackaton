# Seed: the story as data

Everything here is fictional. All seed rows are deterministic (same ids and numbers on every database). "Last full
day" = **2026-12-11**; `DEMO_NOW` = 2026-12-12 10:00 Bucharest. Owners: core = platform, sales/analytics/news/
campaigns/attendance/schedule = management, scout = scout, connections = artist, media placeholders = face.

Where the Figma shows other names or numbers (e.g. "Ape reci", €186.4K, "Bronze"), **this file wins**.

## 1. Accounts (created at boot from env vars — DEPLOY §4; never in SQL)

| Account | Role | Notes |
|---|---|---|
| `MANAGER_EMAIL` | manager | "Andrei P., Label manager"; can also log into the Fan app (test sends land in its inbox) |
| `SCOUT_EMAIL` | scout | fixed id `md5('user-scout')`, "Radu T., A&R scout"; owns the seeded watchlist and log |
| `ARTIST_DEMO_EMAIL` | artist | fixed id `md5('user-artist-mira-vale')`, `artist_id` = Mira Vale |
| `FAN_DEMO_EMAIL` | fan | fixed id `md5('user-fan-demo')`, 340 points (Silver), follows Mira Vale, push on, no Iași ticket → inside the Iași bundle audience; holds 2 tickets for Mira Vale · București |
| `TEAM_FAN_EMAILS` (comma list) | fan | teammates for the live footage demo; get `past_attendance` for the showcase show (§11) |

## 2. Artists

| key | name | genre | monthly listeners | home city |
|---|---|---|---|---|
| mira-vale | Mira Vale | Indie pop | 228,000 | București |
| kosta | KOSTA | Electronic / club | 312,000 | București |
| silva | SILVA | Alt-folk | 141,000 | Chișinău |
| the-northline | The Northline | Indie rock | 265,000 | Cluj-Napoca |

All `status='roster'`, manager "Andrei P.", fan page enabled, all six onboarding steps done (dated 2026-03-01), platform
connections: Spotify for Artists, YouTube (`@<slug>`), Apple Music for Artists connected; TikTok automatic.

## 3. Add-ons

| id | title | detail | price | featured |
|---|---|---|---|---|
| vip | VIP upgrade | Balcony view, fast entry, 1 drink | 120 lei | yes |
| after | After-party | Club Volta, from 00:30 | 70 lei | no |
| hoodie | Tour hoodie, pick up at venue | Skip the merch queue | 180 lei | no |

## 4. Events (ticketed shows)

Times are local (Europe/Bucharest). Fees are per order. `grant_on_signup` only for Mira Vale · București.

| key / id | artist | title | venue · city | date, doors | cap | fee | ticket types: label (capacity, price lei, sold) | sales open |
|---|---|---|---|---|---|---|---|---|
| mira-buc `11111111-1111-4111-8111-111111111111` | Mira Vale | Tour closing night | Arena Hall · București | Sat 20 Dec 2026, 20:00 | 5,000 | 25 | General admission (4,200, 189, 3,720) · Golden circle (800, 259, 680) | 2026-08-01 |
| silva-buc `22222222-2222-4222-8222-222222222222` | SILVA | Winter show | Sala Mare · București | Sun 28 Dec 2026, 19:30 | 2,200 | 20 | General admission (1,800, 149, 1,390) · Balcony (400, 179, 260) | 2026-09-10 |
| kosta-buc `33333333-3333-4333-8333-333333333333` | KOSTA | — | Club Volta · București | Fri 9 Jan 2027, 21:00 | 900 | 12 | General admission (900, 89, 610) | 2026-10-15 |
| northline-buc `44444444-4444-4444-8444-444444444444` | The Northline | — (presale) | Arena Hall · București | Sat 24 Jan 2027, 20:00 | 5,000 | 20 | General admission (4,200, 169, 1,960) · Golden circle (800, 239, 390) | 2026-11-01 |
| mira-iasi `md5('event-mira-iasi')` | Mira Vale | Spring show | Sala Polivalentă · Iași | Sun 14 Mar 2027, 20:00 | 2,400 | 18 | General admission (1,700, 169, 812) · Golden circle (400, 249, 124) · VIP balcony (300, 349, 48) | 2026-09-15 |
| kosta-tm `md5('event-kosta-timisoara')` | KOSTA | — | Sala Capitol · Timișoara | Sun 7 Feb 2027, 21:00 | 1,800 | 12 | General admission (1,500, 99, 352) · VIP (300, 169, 44) | 2026-10-01 |
| northline-cluj `md5('event-northline-cluj')` | The Northline | — | BT Arena · Cluj | Sun 13 Dec 2026, 20:00 | 4,000 | 18 | General admission (3,200, 159, 3,090) · Golden circle (600, 229, 560) · VIP (200, 329, 190) | 2026-08-20 |

**Usual pace curves** (days out → % of capacity) and **actual** (sold % at days out; ends on 11 Dec):

| key | usual | actual |
|---|---|---|
| mira-buc | 141→0, 139→20, 100→34, 60→47, 30→64, 20→72, 9→90, 0→100 | 141→0, 139→18, 100→30, 60→42, 30→64, 20→74, 9→88 |
| silva-buc | 109→0, 107→20, 80→35, 45→52, 28→60, 17→77, 0→100 | 109→0, 107→19, 80→34, 45→50, 28→58, 17→75 |
| kosta-buc | 86→0, 84→25, 60→38, 40→50, 29→66, 0→100 | 86→0, 84→26, 60→38, 40→50, 29→67.8 |
| northline-buc | 84→0, 82→14, 54→30, 44→45, 20→70, 0→100 | 84→0, 82→15, 54→31, 44→47 |
| mira-iasi | 180→0, 178→22, 150→38, 120→52, 100→61, 93→66, 60→78, 30→88, 14→94, 0→100 | 180→0, 178→14, 150→25, 120→33, 100→(938 tickets), 93→(984 tickets) — i.e. 46 sold in the last 7 days vs ~120 usual |
| kosta-tm | 129→0, 127→15, 100→28, 80→40, 58→51, 30→70, 14→84, 0→100 | 129→0, 127→8, 100→13, 80→17, 58→22 |
| northline-cluj | 115→0, 113→32, 80→52, 40→68, 13→84, 2→95, 0→100 | 115→0, 113→36, 80→55, 40→70, 13→86, 2→96 |

**Orders**: generate daily orders from sales-open to 11 Dec following the `actual` curve (cumulative tickets at each
point, linear within segments, small deterministic noise, exact per segment and per ticket type). Each order: qty 1–4
(mostly 2), ~55% `channel='external'` (sellers Ticketa, BiletOK, Venue box office; `buyer_email` of a Fan app user for
~70% of external orders, else a random external e-mail), the rest Fan app orders linked to a user. Buyers are picked
with weights Gold 3, Silver 1.5, Fan 1 (realistic repeat attendance). Add-ons on Fan app orders with per-tier
probabilities: Gold vip 55% / after 40% / hoodie 20%, Silver 38/28/12, Fan 20/16/6. Expected result: ≈ 14,200
tickets, ≈ 2.5M lei, ≈ 1,830 add-on lines ≈ 204K lei. Create matching `tickets` for Fan app orders.

## 5. Fans, tiers, follows

- 48,200 users `fan-NNNNN@fans.arcadia.test` (n = 1..48,200), id `md5('fan-' || n)`, password unusable, pseudonym
  `FAN-XXXX` from the id hash. Points so that **Gold 1,940 · Silver 8,680 · Fan 37,580**. ~86% push opt-in.
- Follows (Fan app followers): **KOSTA 9,420 · SILVA 6,300 · The Northline 8,900 · Mira Vale 1,500** plus a top-up so
  that the **Iași bundle audience is exactly 3,120** (push-on fans who follow Mira Vale or bought a Mira Vale ticket,
  minus those holding an Iași ticket).

## 6. Past shows and attendance (last 12 months)

24 past shows (artist · city · venue · date · capacity): KOSTA Constanța Sala Sporturilor 2026-01-17 2,000 · The
Northline Brașov Sala Sporturilor 2026-01-31 1,800 · SILVA Sibiu Sala Thalia 02-14 900 · Mira Vale București Arenele
Romane 02-28 5,000 · KOSTA Oradea Arena Antonio Alexe 03-14 2,200 · The Northline Iași Sala Polivalentă 03-28 2,400 ·
Mira Vale Craiova Sala Polivalentă 04-25 3,000 · SILVA Chișinău Palatul Național 05-09 1,300 · KOSTA Cluj-Napoca BT
Arena 05-23 6,000 · The Northline Galați Patinoarul Dunărea 06-06 2,600 · Mira Vale București Romexpo 06-13 12,000 ·
Mira Vale Timișoara Sala Capitol 06-20 900 · SILVA București Arenele Romane 07-04 5,000 · The Northline Cluj-Napoca Cluj
Arena 07-18 15,000 · KOSTA Mamaia Club Volta Beach 07-25 12,000 · The Northline București Arenele Romane 08-08 5,000 ·
Mira Vale Cluj-Napoca Form Space 08-29 1,500 · SILVA Iași Teatrul Național 09-12 800 · KOSTA București Sala Palatului
09-26 4,000 · The Northline Cluj-Napoca BT Arena 10-10 6,000 · Mira Vale Chișinău Arena Chișinău 10-24 5,000 · SILVA
Brașov Reduta 11-07 600 · KOSTA Iași Sala Polivalentă 11-21 2,400 · The Northline Sibiu Sala Transilvania 11-28 2,000.

Attendance (Fan app accounts at those shows): shows a year by tier ≈ **Gold 4.2 · Silver 2.0 · Fan 0.8**; ~39% of
attendees came to 2+ shows; no show above 63% of capacity in Fan app attendees; followers 3× likelier to attend
their artist. ≈ 54,700 attendance rows, ≈ 33,100 distinct fans.

## 7. Streaming analytics (window 2025-09-01 → 2026-12-11)

Tracks (first 28 days: Spotify / Apple Music / YouTube official video views; save rate):

| track | artist | released | first 28 d | prev release | save rate | extra |
|---|---|---|---|---|---|---|
| Club Volta | KOSTA | 2026-11-14 | 1.31M / 420K / 680K (= 2.41M, +38% vs Neon Bloc) | Neon Bloc | 9.4% | plays ramp ×2.6 over 4 days from day 20 (the Short trend) |
| Neon Bloc | KOSTA | 2026-08-08 | 950K / 306K / 490K | Mechanic Sunrise | 7.1% | |
| Mechanic Sunrise | KOSTA | 2026-03-20 | 700K / 220K / 300K | — | 6.6% | |
| Paper Lanterns | Mira Vale | 2026-10-10 | 820K / 310K / 270K | Salt & Static | 11.2% | |
| Salt & Static | Mira Vale | 2026-06-05 | 760K / 270K / 240K | Glasshouse | 10.4% | |
| Glasshouse | Mira Vale | 2025-11-20 | 610K / 230K / 200K | — | 9.8% | |
| Ash & Linden | SILVA | 2026-09-26 | 380K / 160K / 140K | Winter Psalm | 12.1% | |
| Winter Psalm | SILVA | 2026-05-15 | 420K / 170K / 150K | Stone River | 11.7% | |
| Stone River | SILVA | 2025-12-05 | 300K / 130K / 110K | — | 10.9% | |
| Northbound | The Northline | 2026-10-31 | 900K / 330K / 420K | Coldwater | 8.8% | |
| Coldwater | The Northline | 2026-04-17 | 780K / 290K / 360K | Static Coast | 8.5% | |
| Static Coast | The Northline | 2025-09-12 | 640K / 240K / 290K | — | 8.0% | |

Listeners ≈ plays ÷ 2.1–2.7 (per track). Each track is a single release (release = track) with `previous_release_id`.
One official video per track (views = the YouTube figure). Shorts: "Club Volta — the drop (Short)" 2026-11-16, 2.04M in
its first 28 days (ramps ×4 from day 16), 15 s, avg view 13 s · "Paper Lanterns — live in the van (Short)" 2026-10-14,
610K · "Northbound — soundcheck (Short)" 2026-11-03, 880K · "Ash & Linden — one take (Short)" 2026-09-30, 240K.

Daily shape: launch decay + long tail (sum of the first 28 days equals the target exactly). Back catalogue: each artist
has steady daily plays from older songs (slight growth) so "All channels" isn't only these 12 songs. Shazams per
track ≈ 0.8–1.2% of plays, more in the artist's top cities. Purchases (Apple) small.

Per-track meta: Spotify stream sources (Algorithmic ~34%, Editorial ~22%, Listener playlists ~18%, Library/profile
~26%, varied per track), playlists (e.g. Hot Hits România — editorial, 312K followers; Fresh Finds Balkans — editorial
96K; Release Radar — algorithmic; Club Bucharest 2026 — listener 18K), YouTube retention (0:30 78%, 1:00 61%, 2:00 44%,
end 31%) and traffic (Shorts feed 41%, Suggested 27%, Search 14%, External 9%, Browse 9%) for Club Volta, varied for
others.

**Top streaming cities** (Spotify, share %; listeners = share × monthly listeners):
Mira Vale: București 31, **Iași 18 (41K, #2)**, Cluj-Napoca 12, Chișinău 9, Timișoara 7, Constanța 5, Brașov 4 ·
KOSTA: București 38, Timișoara 14, Cluj-Napoca 11, Chișinău 8, Iași 6, Constanța 5, Oradea 3 ·
SILVA: Chișinău 24, București 22, Iași 15, Cluj-Napoca 10, Bălți 6, Brașov 4, Suceava 3 ·
The Northline: Cluj-Napoca 29, București 27, Timișoara 9, Iași 8, Sibiu 6, Brașov 5, Chișinău 4.
Apple Music cities: same order, shares ±2 pts.

## 8. News (12 featured stories + 43 smaller mentions, last two weeks; + previous week for week-on-week tone)

Featured (headline · artist · source (type) · reach · shares · mentions · hours before DEMO_NOW · category,
sentiment, risk):

1. Mira Vale confirmed for Dunărea Sound Festival 2027 main stage · Mira Vale · Ritm Magazine (press) · 210K · 1.8K · — · 2 h · promo +0.78 low
2. Viral TikTok claims SILVA will cancel the winter show · SILVA · TikTok @noapte.in.chisinau · 41K · 2.3K · 620 · 6 h · **risk** −0.52 medium
3. Fans complain about the SILVA winter show ticket queue · SILVA · Instagram comments · 1.1K · 40 · 1.1K · 5 h · negative −0.34 low
4. Radio Vibe FM puts Club Volta on its A-list · KOSTA · Radio Vibe FM (radio) · 540K · 120 · — · 20 h · positive +0.64 (promo flag)
5. Club Volta drop becomes a TikTok dance trend · KOSTA · TikTok @dans.de.club · 880K · 5.2K · 3.9K · 30 h · promo +0.71
6. Is the KOSTA Timișoara show still happening? · KOSTA · Reddit r/muzicaRO · 7.8K · 12 · 46 · 26 h · risk −0.18 low
7. Review: The Northline's "Northbound" is their warmest record yet · The Northline · Scena Locală (press) · 96K · 310 · — · 40 h · positive +0.69
8. Anyone selling a Northline BT Arena ticket? · The Northline · Reddit r/cluj · 15K · 30 · 120 · 18 h · neutral +0.12
9. Mira Vale on the morning show: "Iași feels like a second home" · Mira Vale · Radio Vibe FM (radio) · 320K · 90 · — · 50 h · positive +0.58 (promo flag)
10. Paper Lanterns video: fans ask for a Moldova date · Mira Vale · YouTube comments · 1.4K · 0 · 260 · 70 h · positive +0.47
11. Some fans unhappy with Arena Hall sound at last show · The Northline · Instagram comments · 900 · 5 · 80 · 90 h · negative −0.29
12. SILVA teases a new single with a 20-second clip · SILVA · Instagram · 52K · 600 · 900 · 110 h · positive +0.62

Each has a 2–4 sentence body, a 2-line AI summary, 3 overview bullets and a likely-impact line (fallback analysis rows,
`model = null`, so the demo works without an API key). Bodies must look sourced but contain no real outlets: use
these fictional outlets only (Ritm Magazine, Scena Locală, Cultura Azi, Beat Report, Zile și Nopți, Radio Vibe FM,
Radio Est, Radio Vest, Radio Cluj) and platform names.

Smaller mentions: 43 items (9–10 per artist) across Instagram/YouTube comments, TikTok, Reddit, press lists, regional
radio; categories only positive / neutral / negative (they never raise alerts); include for SILVA two that echo the
rumour (a gossip repost, 900 shares; ~210 comments asking if the show is cancelled). Timeline jsonb: 12 buckets from
first seen to now (or the first 48 h). Previous week: ~40 lighter items with a slightly lower positive share
(so "tone up 4 pts" is true).

## 9. Action templates and past campaigns

Templates (seeded once; never overwritten after a manager edit). Guardrails default: max 1 offer per fan per 14 days,
none in the last 3 days before the show, manager review on.

| name | type | triggers | audience | offer | message (title / body) |
|---|---|---|---|---|---|
| New release push | push | release_no_push (window 42 days) | follows artist; all tiers | — | {artist}: "{release}" is out now / The new single from {artist} is out. Listen now, and catch it live: {next_show}. |
| Tier early access | offer | pace_below 75% | follows or bought before; Gold, Silver; exclude holders | early_access, "48h early access to VIP", 48 h, per fan 2, cap 300, ticket type vip | {artist} in {city}: 48 hours early access / As a {tier} fan you get first pick of VIP tickets for {date}, from {price}. Early access ends in 48 hours. |
| Gold-only early access | offer | pace_below 60%; news_flag promo | Gold; exclude holders | early_access, "Gold early access", 72 h, per fan 2, cap 200 | Gold early access: {artist} in {city} / You are one of our Gold fans, so you get 72 hours to book {artist} on {date} before anyone else. From {price}. |
| Slow sales bundle | offer | pace_below 70% | follows or bought before; all tiers; exclude holders | bundle, "After-party included this week only", 168 h, per fan 4, cap 400, +20 points | {artist} in {city}: after-party included / Buy your ticket this week and the after-party at Club Volta is on us. {date}, {venue}. |
| News update to followers | push | news_flag risk, promo | follows artist; all tiers | — | An update from {artist} / A quick update from the {artist} team. Next show: {next_show}. Thanks for being here. |

Past sent campaigns (benchmarks for Disco; audience size, open rate, conversion by tier Gold/Silver/Fan):
Neon Bloc release push (KOSTA, 2026-08-09, 7,600, 37.2%) · Paper Lanterns release push (Mira Vale, 2026-10-11,
1,300, 41%) · Northbound release push (The Northline, 2026-11-01, 7,200, 35%) · Constanța after-party bundle (KOSTA,
2025-07-02, 2,100, 44%, 9/7/5.5%) · Brașov bundle (The Northline, 2025-09-18, 2,600, 42%, 8/6.6/5%) · Sibiu bundle
(SILVA, 2025-11-06, 1,900, 47%, 10/7.2/5.8%) · Oradea bundle (KOSTA, 2026-02-12, 2,400, 45%, 8.5/7/5.2%) · Craiova
bundle (Mira Vale, 2026-04-23, 1,200, 49%, 11/8/6%) · Galați bundle (The Northline, 2026-06-04, 2,800, 43%,
8/6.5/5.1%) · Cluj VIP early access (The Northline, 2026-09-20, 1,700, 52%, 6.1/7.2/0%) · București VIP early access
(Mira Vale, 2026-10-05, 900, 55%, 5.8/7.1/0%). Each writes campaign_events (delivered/opened/converted) for sampled
fans and, for offers, orders with `campaign_id`.

## 10. Booking calendar (artist_schedule)

One row per ticketed event (kind show, status on_sale, set time = doors + 90 min to + 180 min, generic day plan:
soundcheck, doors, set; contact "Tour manager · Ioana M. · +40 7•• ••• 312"; riders approved). Plus:
- **Mira Vale · Iași** full day plan: 10:00 Leave București (label van from Arcadia office · about 5 h) · 15:00 Hotel
  check-in (Hotel Copou · 2 rooms booked) · 16:30 Soundcheck (45 min · in-ear monitors from venue) · 19:00 Doors ·
  20:15 Support act (35 min) · 21:30 Your set (90 min · encore planned). Contacts: Tour manager Ioana M. +40 7•• ••• 312;
  Venue promoter Vlad S. · Iași Live +40 7•• ••• 908. Riders: Hospitality approved 2 Dec; Technical open "1 item open:
  2 extra in-ear packs".
- Mira Vale schedule-only: **Chișinău headline show**, Palatul Republicii, Sat 15 May 2027, draft, on sale 10 Jan ·
  **Dunărea Sound Festival · main stage, 45 min**, Galați, Sun 18 Jul 2027, festival.

## 11. Footage

- Placeholders: for each artist's most recent past show, 10 clips (Chorus, full crowd 0:42 · Walk-on 0:12 · Encore
  1:05 · Crowd sings the intro 0:18 · Guitar solo close-up 0:27 · Thank-you speech 0:31 · Confetti drop 0:09 ·
  Backstage, after the show 0:22 · Opening song, wide 0:54 · Front row 0:15); first 4 vertical 9:16, 1080p,
  "main stage cam"/"crowd cam"; first 8 `ai_pick`; first one `ready_to_post`. No files (poster tiles).
- **Showcase show** for the live face demo: past show "Arcadia showcase · București · 11 Dec 2026" for Mira Vale,
  attendance for `TEAM_FAN_EMAILS`; its media is uploaded by the team on the day (photos/video of the team only).

## 12. Scout personas (all `is_demo`, labelled "Demo data")

| key | pseudonym | genre · city (country, region) | first release | distributor | stage (since) | watchlist |
|---|---|---|---|---|---|---|
| lumen | Lumen Drift | Indie electronic · Chișinău (MD) | 2025-03-14 | DistroKid | negotiating (2026-12-11) | yes |
| ilinca | Ilinca Sava | Pop · Iași (RO) | 2024-05-10 | Amuse | contacted (2026-12-08) | yes |
| norva | NORVA | Hip-hop · București (RO) | 2024-09-20 | TuneCore | discovered (2026-12-02) | yes |
| mavi | Mavi Seren | R&B · London (GB, diaspora) | 2025-06-01 | TuneCore | — | yes |
| petrol | Petrol Bloom | Alt rock · Timișoara (RO) | 2023-11-03 | DistroKid | discovered (2026-12-05) | yes |
| tudor | Tudor Vâlcu | Folk · Cluj-Napoca (RO) | 2024-02-16 | DistroKid | contacted (2026-12-03) | yes |
| ada | Ada Rusu | Electropop · Chișinău (MD) | 2026-09-18 | Amuse | discovered (2026-12-12, by Disco) | no |
| mavik | Mavik | Hip-hop · Chișinău (MD) | 2025-10-01 | DistroKid | — | no |
| northline | The Northline | Indie rock · Cluj-Napoca | — | — | signed 2026-03-14, score 86 at signing, "Album deal · 3 years", linked to the roster artist | no |

Headlines: Lumen "Sound used in 41K TikToks, 4 releases in 6 months" · Ilinca "YouTube subscribers up 38%; comments
ask for a tour" · NORVA "Growing on Spotify, YouTube and TikTok at once" · Mavi "Fills the R&B gap on the roster;
diaspora audience" · Petrol "Highest engagement tracked: 9.1% likes per view" · Tudor "A release every 5 weeks; small
but loyal audience" · Ada "First single picked up by 3 editorial playlists" · Mavik "Steady growth on YouTube, little
elsewhere".

Daily metric series: 96 days ending 2026-12-11, log-linear between anchors (days before 11 Dec → value), tiny
deterministic noise:

| persona | metric: anchors |
|---|---|
| Lumen | spotify_followers 0→18,400 · 23→12,100 · 30→11,220 · 90→7,600 · 95→7,450; spotify_monthly_listeners 0→84,200 · 23→52,000 · 30→49,240 · 90→30,000; tiktok_sound_uses (manual) 0→41,000 · 23→13,000 · 30→10,000 · 90→3,100; youtube_subscribers 0→9,800 · 30→8,030 · 90→6,900; instagram_followers 0→26,000 · 30→22,030 · 90→19,000; likes_per_view 6.8% |
| Ilinca | youtube_subscribers 0→62,000 · **1→57,900 (spike)** · 30→44,930 · 90→41,900; spotify_followers 0→14,600 · 1→12,500 · 30→12,070 · 90→9,860; spotify_monthly_listeners 0→61,500 · 30→52,100 · 90→44,000; tiktok_sound_uses 0→6,200 · 30→5,100; instagram_followers 0→48,000 · 30→44,400 · 90→41,000; likes_per_view 7.4% |
| NORVA | spotify_followers 0→22,000 · 30→17,050 · 90→13,660; monthly listeners 70,300 · 55,200 · 44,100; youtube_subscribers 15,000 · 12,100 · 10,200; tiktok_sound_uses 9,000 · 6,670 · 5,100; instagram 31,000 · 27,700 · 25,100; likes_per_view 5.5% |
| Mavi | spotify_followers 9,200 · 6,090 · 4,690; monthly listeners 38,900 · 26,800 · 19,700; youtube 4,100 · 3,760 · 3,300; sound uses 11,000 · 8,100 · 6,200; likes_per_view 5.2% |
| Petrol | spotify_followers 7,300 · 5,980 · 4,900; youtube 5,400 · 4,700 · 4,100; instagram 12,100 · 11,500 · 10,900; likes_per_view 9.1% |
| Tudor | spotify_followers 4,600 · 3,930 · 3,300; youtube 2,900 · 2,700 · 2,450; likes_per_view 6.4% |
| Ada | spotify_followers 3,100 · 2,770 (day 30) · 900 (day 85, before her first release); youtube 1,200 · 1,110 · 700; likes_per_view 4.9% |
| Mavik | youtube 8,800 · 8,150 · 7,300; spotify_followers 2,100 · 2,060 · 1,980; likes_per_view 3.1% |

(Three numbers = days 0 · 30 · 90.) Resulting scores with the SCOUT-DATA formula: Lumen ≈ 80, Ilinca ≈ 72, Mavi ≈ 66,
NORVA ≈ 58, Petrol ≈ 52, Tudor ≈ 46, Ada ≈ 33, Mavik ≈ 24.

Releases (fictional titles; plays; growth %): Lumen — Neon Prut single 2 Nov 1.12M +210% · Glass Hours 5 Oct 312K +12%
· Low Tide EP (4) 24 Aug 508K +4% · Kiosk 12 Jul 146K +2%. Ilinca — Ploaie de mai 20 Nov 640K +44% · Fereastra 4 Sep
410K +9% · Iarna mică 1 Jul 290K +3%. NORVA — Blocul 7 13 Nov 530K +31% · Sens unic 21 Aug 380K +6%. Mavi — Late Bus 30
Oct 210K +58% · Amber 18 Jul 150K +12%. Petrol — Rugină 16 Oct 120K +18%. Tudor — Cântec de seară 27 Nov 64K · Dealul
23 Oct 71K · Moara 18 Sep 58K · Pânza 14 Aug 52K · Fum 10 Jul 49K. Ada — Sticlă 18 Sep 230K +22%. Mavik — Zona 2 Oct 90K.

Spike: Ilinca Sava, youtube_subscribers, +4,100 in 24 h, detected 2026-12-12 06:00; facts: trigger "live-session clip
of 'Ploaie de mai'", clip views 380K, comments mostly in Romanian, Spotify followers +2,100 overnight.

Log (YOUR LOG): Lumen — 2 Dec added from Discover · 6 Dec outreach YouTube business e-mail · 8 Dec note "Replied within
a day, open to a label deal." · 9 Dec note "Call with the artist and their manager. Terms sent by email." · 11 Dec stage
→ Negotiating. Ilinca — 4 Dec added · 8 Dec outreach YouTube business e-mail "No reply yet". NORVA — 2 Dec added.
Petrol — 5 Dec added. Tudor — 28 Nov added · 3 Dec outreach Instagram DM. Ada — 12 Dec added by Disco suggestion.

Contact methods (masked, fictional; source): Lumen — YouTube business e-mail b•••••g@lumendrift.ro (YouTube channel
About page, high) · Instagram DM @lumen.drift (Instagram profile, medium) · Linktree form linktr.ee/lumendrift (Link in
bio, medium). Ilinca — i•••••a@gmail.com (About page, high) · @ilinca.sava. NORVA — @norva.ro. Mavi — m•••@seren-music.co.uk
(Spotify artist bio). Petrol — @petrolbloom. Tudor — @tudor.valcu. Ada — linktr.ee/adarusu.

Label evidence per persona: "Release label field — artist's own name on all releases — self-released", "Distributor (℗
line) — <distributor> — self-released", "MusicBrainz / Discogs — No label credit — self-released", "Our roster and
other majors — Not listed — self-released" → verdict "Very likely unsigned".
