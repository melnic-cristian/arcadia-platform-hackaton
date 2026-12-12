# Data model

Postgres. Every table has the columns listed; types are Postgres types. `PK` primary key, `FK→t` foreign key, `?`
nullable, `= x` default. Timestamps are `timestamptz`. Money is integer lei. IDs are `uuid`; seed rows use
deterministic ids `md5('<kind>-<key>')::uuid` so every database gets the same ids.

## 1. Migrations

- Files `apps/api/migrations/NNN_name.sql`, applied in file-name order on every API boot, before the app listens.
  Each file is idempotent (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `ON CONFLICT`), so re-running is
  safe. A second boot must apply everything in under a second.
- Seeds are TypeScript seed modules in `apps/api/seed/`, run at boot after migrations, each guarded by
  `seed_meta(name, version)`: skipped when the version matches, replaced (own rows only) when it changes. Large volumes
  (48,200 fans, orders) are generated inside Postgres with `generate_series` and hash functions, never row by row from
  Node.

| Range | Owner | Content |
|---|---|---|
| 000–009 | platform | core: seed_meta, users, artists, events, addons, tickets, orders, order_addons, follows, domain_events, onboarding/invites |
| 010–029 | management | campaigns & offers & inbox, analytics, news, past shows, schedule |
| 030–039 | fan | fan-only additions (if any) |
| 040–049 | scout | scout tables + score function |
| 050–059 | artist | platform connections, artist additions |
| 060–069 | face | footage tables |

## 2. Core (platform, 000–009)

**seed_meta** — `name` text PK · `version` text · `applied_at` timestamptz = now().

**users**
- `id` uuid PK = gen_random_uuid() · `email` varchar(255) unique · `password` varchar(100) (bcrypt)
- `first_name` ?, `last_name` ?, `display_name` ? varchar · `city` varchar = 'București' (self-chosen home city — not
  a buyer location, never used for analytics)
- `role` varchar(16) = 'fan' (fan | manager | scout | artist) · `artist_id` ? FK→artists (artist accounts)
- `loyalty_points` int = 340 (new sign-ups start Silver, as the Figma shows) · tier is derived: ≥ 500 Gold, ≥ 200
  Silver, else Fan
- `push_opt_in` bool = true · `pseudonym` ? varchar(24) ("FAN-4F2A", shown to managers instead of names)
- `face_photo_key` ? · `footage_opt_in` bool = false · `footage_opt_in_at` ? timestamptz
- `created_at`, `updated_at` ?, `deleted_at` ?
- indexes: lower(email), role, artist_id

**artists**
- `id` PK · `name` unique · `slug` unique · `genre` ? · `monthly_listeners` ? int (latest, from analytics)
- `status` varchar(16) = 'roster' (roster | onboarding) · `signed_at` ? · `deal` ? ("Single + option · 2 years") ·
  `manager_name` ? = 'Andrei P.' · `home_city` ? · `bio` ? varchar(240) · `photo_key` ?
- `fan_page_enabled` bool = true (false for a new signing until Management "Create page") ·
  `source_prospect_id` ? uuid (scout prospect it came from) · `created_at`

**events** (a ticketed show)
- `id` PK · `artist_id` FK→artists · `title` ? ("Winter show") · `venue` · `city` · `starts_at` timestamptz (doors)
- `doors` varchar(5) ("20:00") · `about` text · `price_lei` int (cheapest) · `fee_lei` int (service fee per order)
- `capacity` int · `ticket_types` jsonb: list of {key, label, capacity, price_lei, description?}
- `usual_pace_curve` jsonb: list of [days_out, pct_sold] (the label's usual curve for a venue this size)
- `sales_open_at` · `sale_status` varchar(12) = 'on_sale' (draft | on_sale | sold_out | cancelled)
- `presale` bool = false · `grant_on_signup` bool = false (new fan accounts get 2 tickets for these — demo nicety)
- `created_at`, `updated_at` ?, `deleted_at` ?

**addons** — `id` varchar(40) PK (vip | after | hoodie) · `title` · `detail` · `price_lei` · `featured` bool · `sort_order` int.

**tickets** — `id` PK · `user_id` FK · `event_id` FK · `order_id` ? FK→orders · `ticket_type` varchar(40) · `label`
("General admission") · `status` (valid | transferred | used) · `seat_index` int · `created_at`.

**orders** (every ticket sale, Fan app or external)
- `id` PK · `user_id` ? FK→users (null for external buyers without an account) · `event_id` FK
- `channel` (fan_app | external) · `external_seller` ? (Ticketa | BiletOK | Venue box office) · `buyer_email` ?
- `ticket_type` · `qty` int · `unit_price_lei` · `total_lei` · `campaign_id` ? · `offer_id` ? · `created_at`
- indexes: (event_id, created_at), user_id, lower(buyer_email), campaign_id
- Tier of an external order = buyer_email matched to `users.email` → tier; unmatched = "No Fan app account".

**order_addons** — `order_id` FK · `addon_id` FK · `price_lei` · PK(order_id, addon_id).

**follows** — `user_id` FK · `artist_id` FK · `created_at` · PK(user_id, artist_id) · index artist_id.

**domain_events** — `id` bigserial PK · `type` varchar(48) · `roles` text[] = '{}' · `user_ids` uuid[] = '{}' ·
`artist_ids` uuid[] = '{}' · `payload` jsonb = '{}' · `created_at` · GIN index on user_ids. Rows older than 2 days are
deleted at boot.

**artist_invites** — `id` PK · `artist_id` FK · `email` · `code` varchar(32) unique (10 chars base32, random) ·
`invited_by` ? FK→users · `sent_at` · `opened_at` ? · `accepted_at` ? · `accepted_user_id` ? FK→users · `expires_at` ?.

**artist_onboarding_steps** — `artist_id` FK · `step` varchar(32) · `status` (done | pending | waiting_artist) ·
`detail` jsonb · `done_at` ? · PK(artist_id, step). Steps, in order: `signed_via_scout`, `added_to_roster`,
`artist_app_invite`, `streaming_data`, `fan_app_page`, `first_event`.

## 3. Management (010–029)

**action_templates** — `id` PK · `name` · `type` (push | offer) · `enabled` bool · `triggers` jsonb (list of {rule:
pace_below | release_no_push | news_flag, params}) · `audience` jsonb ({follows_artist, bought_before, tiers[],
exclude_event_ticket_holders, push_opt_in}) · `offer` ? jsonb ({kind: early_access|perk|discount|bundle, title, detail,
window_hours, discount_pct, per_fan_limit, total_cap, ticket_type?, loyalty_bonus}) · `message` jsonb ({title, body}
with variables {artist} {city} {date} {venue} {price} {tier} {release} {next_show}) · `guardrails` jsonb
({max_one_offer_per_days, no_offers_last_days, manager_review: true}) · `is_seed` bool · `deleted_at` ? ·
`created_at` · `updated_at` ? (set on every manager edit; seed updates never overwrite an edited template).

**campaigns** — `id` PK · `template_id` ? FK · `event_id` ? FK · `artist_id` ? FK · `type` (push | offer) · `status`
(draft | sent) · `name` · `audience_rules` jsonb · `audience_count` ? int · `offer` ? jsonb · `title` · `body` ·
`channels` jsonb (["inbox","event_banner"]) · `drafted_by_ai` bool · `alert_key` ? · `is_test` bool · `is_seed` bool ·
`created_by` ? FK→users · `created_at` · `sent_at` ? · `sim_started_at` ?.

**campaign_events** — `campaign_id` FK · `user_id` FK · `type` (delivered | opened | converted) · `at` ·
PK(campaign_id, user_id, type).

**offers** — `id` PK · `campaign_id` ? FK · `template_id` ? FK · `event_id` ? FK · `kind` · `title` · `detail` ·
`ticket_type` ? · `window_start` · `window_end` · `discount_pct` ? · `per_fan_limit` = 2 · `total_cap` ? ·
`redeemed` int = 0 · `loyalty_bonus` int = 0.

**offer_recipients** — `offer_id` FK · `user_id` FK · `redeemed_at` ? · PK(offer_id, user_id).

**fan_notifications** (the Fan app inbox) — `id` PK · `user_id` FK · `kind` (push | offer | news | footage | show) ·
`title` · `body` · `artist_id` ? · `event_id` ? · `offer_id` ? · `campaign_id` ? · `media_id` ? · `read_at` ? ·
`created_at` · index (user_id, created_at desc).

**tracks** — `id` PK · `artist_id` FK · `title` · `isrc` ? · `released_on` date · `duration_s` int.
**releases** — `id` PK · `artist_id` FK · `title` · `kind` (single | ep | album) · `released_on` · `lead_track_id` FK ·
`previous_release_id` ? FK→releases.
**videos** — `id` PK · `artist_id` FK · `track_id` ? FK · `title` · `kind` (video | short) · `published_at` · `duration_s`.

**analytics_channel_daily** — `artist_id` · `channel` (spotify | apple_music | youtube | shazam) · `date` · `plays` ·
`listeners` · PK(artist_id, channel, date). Includes back-catalogue plays not modelled as tracks.
**analytics_track_daily** — `track_id` · `channel` · `date` · `plays` · `listeners` · `saves` · `shazams` ·
`purchases` · PK(track_id, channel, date).
**analytics_video_daily** — `video_id` · `date` · `views` · `watch_minutes` · `subscribers_gained` · PK.
**analytics_track_meta** — `track_id` · `channel` · `sources` jsonb (stream sources %) · `playlists` jsonb (name, kind,
followers, added_on) · `cities` jsonb (Shazam/listener cities) · `retention` jsonb (video) · `traffic` jsonb (video) · PK.
**analytics_artist_cities** — `artist_id` · `channel` · `city` · `country` · `share_pct` numeric · `listeners` int ·
`rank` int · PK(artist_id, channel, city). Streaming listener cities — the only city data in the system.

**news_items** — `id` PK · `artist_id` ? FK · `source` ("Ritm Magazine") · `source_type` (press | radio | tiktok |
instagram | youtube | reddit) · `author` ? · `url` ? · `headline` · `body` · `reach` ? · `shares` ? · `mentions` ? ·
`published_at` · `timeline` jsonb (12 buckets of mention counts for the detail chart) · `featured` bool.
**news_analysis** — `news_id` PK FK · `category` (risk | promo | positive | negative | neutral) · `sentiment`
numeric(3,2) −1..1 · `risk` (low | medium | high) · `summary` (2 lines) · `promo_flag` bool · `overview` jsonb (3
bullets) · `likely_impact` · `model` ? (null = seeded fallback) · `analysed_at`.
**news_watches** — `news_id` · `user_id` · `created_at` · PK.

**past_shows** — `id` PK · `artist_id` · `city` · `venue` · `show_date` date · `capacity`.
**past_attendance** — `show_id` FK · `user_id` FK · `addons` int · PK. (Repeat attendance, top fans, footage consent.)

**artist_schedule** (the label's booking calendar; the Artist app reads only this)
- `id` PK · `artist_id` FK · `event_id` ? FK (ticketed shows) · `kind` (show | festival | studio | press | travel)
- `status` (confirmed | on_sale | draft | cancelled) · `title` · `venue` ? · `city` ? · `starts_at` · `on_sale_at` ?
- `set_time` ? ("21:30 – 23:00") · `day_plan` jsonb (list of {time, title, detail}) · `contacts` jsonb (list of {role,
  name, phone (masked)}) · `riders` jsonb (list of {kind, status: approved|open|pending, detail})
- `created_by` ? · `created_at` · `updated_at` ? · unique (event_id) where event_id is not null

## 4. Scout (040–049)

**scout_prospects** — `id` PK · `pseudonym` unique · `initials` · `genre` ? · `city` ? (fictional city in the real
country) · `country` char(2) · `region_tag` (RO | MD | diaspora) · `first_release_on` ? · `label_status`
(self_released | likely_signed | signed | unknown) · `distributor` ? · `label_evidence` jsonb (list of {source,
finding, verdict}) · `headline` ? · `headline_ai` bool · `score` ? int · `score_breakdown` ? jsonb · `stage` ?
(discovered | contacted | negotiating | signed | passed) · `stage_since` ? · `owner_user_id` ? · `added_via` (pool |
link | disco | seed) · `is_demo` bool · `signed_artist_id` ? FK→artists · `signed_at` ? · `deal` ? · `tracked_since` ·
`updated_at` · indexes score desc, stage.

**scout_provider_refs** (PRIVATE — real identities; read only by the provider job) — `prospect_id` FK cascade ·
`provider` (spotify | deezer | lastfm | youtube | musicbrainz | instagram | chartmetric | soundcharts | manual) ·
`external_id` · `url` ? · PK(provider, external_id).

**scout_metric_snapshots** — `prospect_id` · `metric` (spotify_monthly_listeners | spotify_followers |
youtube_subscribers | youtube_views | tiktok_sound_uses | instagram_followers | deezer_fans | lastfm_listeners |
lastfm_playcount | likes_per_view) · `captured_on` date · `value` numeric · `provider` · `is_demo` bool ·
`captured_at` · PK(prospect_id, metric, captured_on). A real value replaces a demo value for the same day; a demo
value never replaces a real one.

**scout_releases** — `id` PK · `prospect_id` · `title` (fictional for real prospects) · `kind` · `tracks` · `released_on`
· `plays` ? · `plays_growth_pct` ? · `provider` · `is_demo`.

**scout_watchlist** — `user_id` · `prospect_id` · `created_at` · PK.

**scout_spikes** — `id` PK · `prospect_id` · `metric` · `delta` · `multiple` (delta ÷ usual daily delta) ·
`window_hours` = 24 · `facts` jsonb (the only input Disco gets) · `detected_at` · `logged_at` ? · `logged_by` ? ·
unique(prospect_id, metric, detected_at).

**scout_log** ("YOUR LOG" on a pipeline card) — `id` PK · `prospect_id` · `user_id` ? · `kind` (added | note |
outreach | stage | spike | signed) · `method` ? (youtube_business_email | instagram_dm | linktree_form | phone_other |
management_email) · `note` ? · `meta` jsonb (fromDisco, stageFrom, stageTo) · `at`.

**scout_contact_methods** — `id` PK · `prospect_id` · `kind` (as method) · `display` (always masked/fictional) ·
`source` ("YouTube channel About page") · `confidence` (high | medium | low).

**scout_provider_runs** — `id` PK · `provider` · `started_at` · `finished_at` ? · `status` (running | ok | partial |
failed | skipped) · `prospects` int · `metrics` int · `error` ? (never contains a real name or URL).

Function `scout_refresh_scores(as_of date)` updates `score` and `score_breakdown` for every prospect not signed (score
is frozen at signing). Formula: SCOUT-DATA.md §5.

## 5. Artist (050–059)

**artist_platform_connections** — `artist_id` · `platform` (spotify_for_artists | youtube | apple_music_for_artists |
tiktok) · `status` (connected | not_connected | automatic) · `handle` ? · `connected_at` ? · PK. Simulated in the demo.

## 6. Footage (060–069)

**face_references** — `id` PK · `user_id` FK cascade · `model` (sface | auraface) · `embedding` real[] (128 or 512,
L2-normalised) · `quality` jsonb ({faceWidth, blur, detScore}) · `source_key` ? · `created_at`. Max 3 per user. Only
opted-in fans.

**event_media** — `id` PK · `artist_id` FK · `event_id` ? FK · `past_show_id` ? FK (exactly one of the two) · `kind`
(photo | video) · `title` ? · `storage_key` ? (null for seeded placeholders) · `thumb_key` ? · `duration_s` ? ·
`aspect` ? (9:16 | 16:9 | 1:1) · `resolution` ? · `camera` ? · `ai_pick` bool · `ai_rank` ? · `ready_to_post` bool ·
`scan_status` (none | queued | scanning | done | failed) · `scanned_at` ? · `captured_at` ? · `created_at`.

**footage_matches** — `media_id` FK cascade · `user_id` FK cascade · `score` real · `t_start` numeric = 0 · `t_end`
numeric = 0 · `box` ? jsonb · `thumb_key` ? · `clip_key` ? · `created_at` · PK(media_id, user_id, t_start).

## 7. Relationships at a glance

users →(artist_id) artists ← onboarding steps, invites, platform connections, schedule, tracks/releases/videos,
analytics, news, past_shows, events ← tickets, orders, offers, campaigns. scout_prospects →(signed_artist_id)
artists. fan_notifications → users (+ offer, campaign, event, media). event_media → (event | past show) ←
footage_matches → users. domain_events address roles, users, artists.

## 8. Things every session must handle

- **A new signing is a real `artists` row** with `status='onboarding'` and no analytics. Every query over artists must
  tolerate it: no division by zero, no crash; Management roster shows it as "New signing / Pending / None yet /
  Waiting for data"; lists that compare established artists filter `status='roster'`.
- **Fan visibility**: the Fan app lists events with `sale_status in (on_sale, sold_out)` whose artist has
  `fan_page_enabled`. Drafts and festivals exist only in `artist_schedule`.
- **Demo reset**: `POST /api/management/demo/reset` runs every domain's reset hook (BUILD-PLAN §6) and emits `demo.reset`.
