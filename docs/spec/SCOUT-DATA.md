# Talent scout data: real numbers, fictional identities

Goal (Alex, 11 Dec): "it must integrate to all, we will select what it plugs into, data will be real,
identities/profiles won't." So: a pluggable provider layer over real platform data, a pseudonymisation layer that
makes every prospect fictional, and per-number provenance so the UI can say what is real.

Researched 11 Dec 2026. Re-check anything marked **verify** before relying on it.

## 1. What each source can really give (Dec 2026)

| Provider | Auth / cost | Gives | Can't give | Use for |
|---|---|---|---|---|
| **Spotify Web API** | Client credentials; Development Mode needs the app owner on **Premium**, max 5 users, 25 client IDs per developer since Jul 2026 | artist/album/track metadata, release dates, search (dev-mode page size cut to 10) | **followers and popularity were removed for Development Mode apps in Feb 2026**; album **label field removed** in dev mode; **monthly listeners were never in the API** (public profile only); batch lookups removed | release cadence, release dates, matching. Not growth. |
| **Deezer API** | none (public), ~50 requests / 5 s | artist `nb_fan` (fans), albums, tracks, charts; album objects carry a label field (**verify** on a live call) | history | current fan count, label evidence, release list |
| **Last.fm API** | free API key; ToS asks commercial/research users to contact them first | artist `listeners`, `playcount`, tags, similar artists | history | listeners/playcount, tag-based pool building (`tag.getTopArtists` for "romanian", "moldova", genres) |
| **YouTube Data API v3** | API key; 10,000 units/day; `channels.list` and `videos.list` 1 unit; `search.list` now its own bucket of 100 calls/day | subscribers, total views, per-video views/likes (→ likes per view), publish dates | subscriber history | subscribers, views, engagement, link resolution (`youtube.com/@handle`) |
| **MusicBrainz** | none; ~1 req/s; **User-Agent with contact required** | artist type (person/group), area/country, label relationships on releases | streaming numbers | unsigned check, country, solo/band |
| **Instagram Graph – Business Discovery** | needs our own IG professional account + Meta app + token; ~200 calls × app users / hour | followers_count, media_count, recent media likes/comments/views — **professional accounts only** | personal accounts | followers (optional adapter; skip if no Meta app by noon) |
| **TikTok** | Research API is for non-commercial academic/non-profit researchers only | – | everything for us | **No official route.** "TikTok sound uses" = `manual` (scout types the number from the public sound page) or demo. Don't scrape. |
| **Chartmetric API** | paid: pay-as-you-go credits (~$0.01/request) or ~$350/month | Spotify followers & monthly listeners, TikTok, IG, YouTube **with history**, label info | – | the one-provider answer to history (optional) |
| **Soundcharts API** | paid: from ~$250/month for 500K queries | same family as Chartmetric, with history | – | alternative to Chartmetric |

Sources (checked 11 Dec 2026): techcrunch.com/2026/02/06/spotify-changes-developer-mode-api-to-require-premium-accounts-limits-test-users ·
developers.google.com/youtube/v3/determine_quota_cost · developers.google.com/youtube/v3/revision_history ·
last.fm/api/tos · last.fm/api/show/artist.getInfo · musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting ·
developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery ·
developers.tiktok.com/doc/research-api-faq · chartmetric.com/plans/api · soundcharts.com/en/pricing/developers.

## 2. The honest consequence: history

Free APIs return **today's** value. The Discover score needs 30- and 90-day growth. Three options, pick one (decision 2
in README):

| Option | Real current values | Real history | Cost | Effort |
|---|---|---|---|---|
| A. Paid history provider (Chartmetric or Soundcharts) for one month | ✓ | ✓ (backfilled as non-demo points) | ~$250–350 | +2 h adapter |
| B. Free providers + demo history ending at the real current value | ✓ | demo (per-metric `is_demo`, UI shows "· Demo data") | 0 | included |
| C. Free providers, start the snapshot job at 10:00 Sat | ✓ | ~24 h real by the demo (enough for **24 h spikes**, not 30-day growth) | 0 | included |

Recommended: **B + C together** (job starts in Phase 0; personas keep demo history; real spikes after one day), and
A only if someone can buy it before noon. The UI already has "· Demo data" next to every page title; provenance is
per metric, so a profile can honestly say "Spotify followers · demo history · current value from Deezer fans… ".

## 3. Pseudonymisation (non-negotiable)

- Real identity (provider ids, URLs, real names) lives **only** in `scout_provider_refs` and in memory during a run.
  No endpoint, log line, AI prompt or error message contains it. LLM prompts get pseudonyms and numbers only.
- Name, city, release titles come from the **pseudonym generator** (§3.1). Deterministic: the same artist keeps the
  same fictional name on every run. On a name collision, retry with attempt + 1.
- Real country is kept (needed for region filters); the city is a plausible city in that country, not the real one.
- Genres are kept (Last.fm tags / Spotify genres mapped to our 12 genre labels).
- **No images, no audio previews, no links** to the real profile. Avatars are initials.
- Contact methods are generated, masked and fictional (`b•••••g@lumendrift.ro`); only the *source* ("YouTube channel
  About page") is real knowledge.
- Numbers are real and unscaled. That is the point of the product; it is also why names and titles must never leak.
- The label "· Demo data" stays in the header everywhere (Figma) — identities are always demo.

### 3.1 Pseudonym generator

Input: the anchor provider and external id of the first ref we saw, the artist kind (solo / band / unknown, from
MusicBrainz type), the real country (ISO-2, default RO). Compute `h = HMAC-SHA256(SCOUT_PSEUDONYM_SECRET,
"<provider>:<externalId>:<attempt>")` and pick from these lists by reading 16-bit numbers at fixed offsets of `h`
(offset 1 first name, 3 last name, 5/7 band words, 9 mono name, 11 city):

- Style: solo → person name; band → two-word band name (or, one time in three, a mono name); unknown → any of the three.
- First names: Ilinca, Ada, Tudor, Mara, Radu, Irina, Sorin, Ioana, Vlad, Daria, Matei, Alina, Petra, Luca, Sabina,
  Victor, Nora, Emil, Ruxandra, Doru, Elena, Cezar, Silvia, Andrei.
- Last names: Sava, Rusu, Vâlcu, Munteanu, Lungu, Ceban, Moraru, Pârvu, Toma, Ursu, Dima, Neagu, Cojocaru, Bălan,
  Stoica, Rotaru, Mihai, Botnari, Croitoru, Enache.
- Band word A: Lumen, Petrol, Neon, Static, Paper, Glass, Velvet, Amber, Copper, Silent, Hollow, Northern, Salt, Echo,
  Low, Pale, Iron, Linden, Kiosk, Delta. Band word B: Drift, Bloom, Harbor, Avenue, Lanterns, Season, Motel, Signal,
  Garden, Tides, Radio, Arcade, Field, Parade, Club, Coast, Room, Ritual, Summer, Weather.
- Mono names: NORVA, MAVIK, SELIN, KORA, VESNA, ODRA, TALIN, RIVA, ZENO, LIRA, ARDEN, MILO.
- Cities per country: RO București, Cluj-Napoca, Iași, Timișoara, Brașov, Constanța, Sibiu, Oradea, Craiova, Galați ·
  MD Chișinău, Bălți, Cahul, Orhei, Ungheni · GB London, Manchester, Birmingham · DE Berlin, München, Köln · IT Milano,
  Roma, Torino · ES Madrid, Barcelona, Valencia · FR Paris, Lyon · other → GB list. Region tag: RO, MD, else diaspora.
- Release titles: HMAC of "<provider>:<externalId>:release:<n>" → word A (Neon, Glass, Low, Late, Paper, Winter,
  Static, Night, Salt, Amber, Quiet, Cold) + word B (Hours, Tide, Bus, Prut, Lights, Rooms, Rain, Signals, Streets,
  Water, Window, Season).
- Initials: first letters of two words, or the first two letters of a mono name.
- Masking (last line of defence for anything contact-like): e-mail → first letter + "•••••@•••" + top-level domain;
  other → first 2 + "•••" + last 2.
- Test it: same input twice → same output; different secret → different output; no real name appears anywhere in
  responses or logs (grep the API logs during a provider run).

### 3.2 Provider adapter interface (prose)

Each provider is a class with: `id`; `enabled()` (env vars present); `metrics` it can supply; optional `discover(markets,
genres, limit)` → candidates {ref, realName (memory only), country, genres, kind}; optional `resolveUrl(url)` →
candidate; optional `match(realName, country)` → ref on this provider; `snapshot(ref)` → metric values (+ history when
the provider has it); optional `releases(ref, since)` → {externalId, releasedOn, kind, tracks, labelText (used for the
unsigned check, then discarded), plays}; optional `labelSignals(ref)` → non-identifying evidence rows. Distributors
list for the unsigned check: DistroKid, TuneCore, Amuse, CD Baby, Ditto, UnitedMasters, Spinnup, RouteNote, Soundrop,
Symphonic, ONErpm, AWAL, Believe, Too Lost, Level.

## 4. Demo personas vs real prospects

- The 8 personas from Figma (Lumen Drift, Ilinca Sava, NORVA, Mavi Seren, Petrol Bloom, Tudor Vâlcu, Ada Rusu, Mavik)
  are seeded with demo series (SEED.md §12). They drive the story (sign Lumen Drift, Ilinca's spike).
- **Re-pointing a persona at a real artist** (Alex: "we will select what it plugs into"): insert
  `scout_provider_refs (prospect_id = md5('prospect-lumen')::uuid, provider, external_id)` for the chosen real artist
  (Deezer id, YouTube channel id, Last.fm name, Spotify id). The next provider run writes real current values; real
  points override demo points on the same day (`ON CONFLICT … DO UPDATE` only when the existing row is demo). Keep the
  persona's name — never copy the real one. A small CLI command in the API (`npm run scout:repoint -- <persona> <provider>:<id> …`) does it; see
  the scout brief.
- The real pool (the "1,284 artists tracked") comes from pool building: Last.fm `tag.getTopArtists` for market tags
  (`romanian`, `moldova`, `romanian pop`, `romanian hip hop`, `manele` excluded…), MusicBrainz artists with area RO/MD
  and releases in the last 2 years, Deezer search by genre. Cap ~500 on day one (quota and time), filter unsigned.

## 5. Score (one formula, in SQL: function `scout_refresh_scores(as_of)`)

`score = round(100 × (0.30·growth + 0.20·acceleration + 0.15·crossPlatform + 0.15·engagement + 0.10·cadence + 0.10·rosterFit))`

| Part | Definition (each clamped to 0–1) |
|---|---|
| growth | best 30-day growth among follower metrics (Spotify followers, YouTube subs, Deezer fans, Last.fm listeners, IG followers) ÷ 0.80 |
| acceleration | share of 90-day growth (log scale) that happened in the last 30 days: (ln(1+g30)/ln(1+g90) − 0.33) ÷ 0.5 |
| crossPlatform | share of tracked platforms growing > 10% in 30 days |
| engagement | likes per view ÷ 0.09 |
| cadence | releases in the last 6 months ÷ 4 |
| rosterFit | 1 new genre for the roster · 0.6 overlaps a roster genre · 0.3 same genre |

Metrics with less than 28 days of history don't count for growth (no fake growth from a 2-day-old series).
Score is frozen at signing. Weights live only in that function.

## 6. Spike rule

Daily job after snapshots: for each follower/view metric, `delta = v(today) − v(yesterday)`; `usual = median of daily
deltas over the previous 28 days`; spike when `delta ≥ 4 × max(usual, floor)` with `floor = 50` (followers/subs) or
`500` (sound uses, views). Write `scout_spikes` with `facts` (delta, multiple, related metric moves on the same day,
latest release/video title — pseudonymised), emit `scout.spike`. Disco reads only `facts`.

## 7. Unsigned check ("WHY WE THINK THEY'RE UNSIGNED")

Evidence rows, each non-identifying: release label field = artist's own name on N of M releases (Deezer, **verify**) →
self-released; ℗/label text matches a distributor in `DISTRIBUTORS` → self-released + distributor; MusicBrainz label
relationship to a known label → likely_signed; prospect matches our roster or a curated majors list → signed (exclude).
Verdict: all self-released → "Very likely unsigned"; mixed → "Unclear — check"; any signed → hidden from Discover
("Unsigned only" filter).

## 8. Provider run

`ScoutSnapshotJob`: `@nestjs/schedule` cron 06:00 Europe/Bucharest + `POST /scout/providers/run`. For each enabled
provider: refs → `snapshot()` (concurrency 4, per-provider rate limiter) → upsert snapshots (never overwrite a real
point with demo) → releases/label signals → `scout_refresh_scores(current_date)` → spike rule. Each provider in its own
try/catch with a `scout_provider_runs` row. A failed provider leaves yesterday's numbers in place. Budget: YouTube
≤ 3,000 units/run (search only for link resolution), MusicBrainz 1 req/s, Deezer ≤ 8 req/s.
