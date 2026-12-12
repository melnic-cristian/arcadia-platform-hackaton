# API

Base `https://<api-domain>/api` (prod), `http://localhost:<port>/api` (local). JSON. Field names camelCase in
responses. Errors: `{ statusCode, message, error }`; apps show `message`. Every list is sorted as stated. Money fields
are integer lei; percentages are numbers 0–100 unless named `…Rate` (0–1). Dates ISO-8601.

**Notation.** Shapes are written as `Name { field: type, … }`. Types: `str`, `int`, `num`, `bool`, `date`
(YYYY-MM-DD), `time` (ISO timestamp), `uuid`, `A|B` enum, `T[]` list, `T?` nullable, `{…}` inline object.
Implement each shape as a zod schema in `packages/contracts/<domain>.ts` with the same name.

**Rules for every endpoint**
- Validate input with zod; reject unknown fields.
- Every number comes from the DB. AI text is `AiText { text: str, ai: bool }` or `AiBullets { bullets: str[], ai:
  bool, label: "AI read"|"From your data" }`.
- A write another app shows emits a domain event (last column) in the same transaction.
- `Metric { value: num, change: num?, changeWindow: "24h"|"7d"|"28d"|"30d"|"90d"|"period"?, source: str, demo: bool, at: time? }`
- Global filter query params on every Management data GET: `period=today|week|month|quarter|90d|28d|custom|sales_window`,
  `from`, `to`, `artists=id,id`, `events=id,id`. Each response echoes `filters { period, label, prevLabel, from, to }`
  and `demoData: bool`.

## 0. Platform (owner: platform)

| Method | Path | Auth | In → Out | Emits |
|---|---|---|---|---|
| GET | /health | public | → `{ status: "ok", time }` | |
| POST | /auth/login | public | `{ email, password, app: fan|management|scout|artist }` → `Session { token: str, user: SessionUser }` (403 if the role may not use that app) | |
| POST | /auth/register | public | Fan sign-up `{ firstName, lastName?, email, password (≥ 8, one number), city?, followArtistIds?: uuid[] }` → `Session` (role fan, 340 points, follows saved, 2 tickets for `grant_on_signup` events) | follow.changed |
| GET | /auth/me | any | → `SessionUser { id, email, role, displayName, artistId: uuid?, tier: Gold|Silver|Fan?, points: int?, city: str?, pushOptIn: bool?, footageOptIn: bool?, hasFacePhoto: bool? }` | |
| PATCH | /auth/me | any | `{ firstName?, city?, pushOptIn? }` → `SessionUser` | |
| GET | /sync?since= | any | → `Sync { cursor: int, events: DomainEvent[], more: bool, badges: { inboxUnread?, newFootage?, spikesToday?, onboardingPending? } }`; `DomainEvent { id: int, type: str, payload: {}, at: time }` | |
| POST | /management/demo/reset | manager | → `{ ok: true, hooks: str[] }` runs every reset hook | demo.reset (all staff roles + every user who got an event today) |
| GET | /ai/status | manager | → `{ model: str, keyPresent: bool, callsLastHour: int, fallbacksLastHour: int }` | |

## 1. Fan (owner: fan) — role fan or manager

| Method | Path | In → Out | Emits |
|---|---|---|---|
| GET | /fan/home | → `FanHome` | |
| GET | /fan/events?city&artistId&scope=upcoming|mine | → `{ cities: str[], events: FanEvent[] }` (sorted by date) | |
| GET | /fan/events/:id | → `FanEventDetail` | |
| GET | /fan/addons | → `Addon[]` | |
| POST | /fan/quote | `{ eventId, ticketType, qty 1–8, addonIds[] , offerId? }` → `Quote { lines: { label, amount, amountLabel, strong }[], total, totalLabel, pointsToEarn }` | |
| POST | /fan/orders | `{ eventId, ticketType, qty, addonIds[], payMethod: apple|google|saved|new }` → `OrderResult` (demo, no payment) | order.created (roles manager) |
| GET | /fan/tickets?scope=upcoming|past | → `FanTicketGroup[]` | |
| GET | /fan/tickets/:id | → `FanTicket` (with QR payload = ticket id signed) | |
| GET | /fan/inbox | → `{ items: InboxItem[], unread: int }` | |
| POST | /fan/inbox/:id/read | → `{ ok }` | |
| GET | /fan/offers/:id | → `FanOffer` | |
| POST | /fan/offers/:id/claim | `{ qty, ticketType?, addonIds? }` → `OrderResult` | offer.claimed + order.created (roles manager) |
| GET | /fan/artists | → `FanArtist[]` (only `fan_page_enabled`) | |
| GET | /fan/artists/:id | → `FanArtistProfile` | |
| POST / DELETE | /fan/follows/:artistId | → `FanArtist` | follow.changed (roles manager) |
| GET | /fan/loyalty | → `{ tier, points, toNext: int?, nextTier: str?, perks: str[], howToEarn: { label, points }[] }` | |

Shapes:
- `FanEvent { id, artistId, artist, title?, venue, city, startsAt, weekday, day, month, monthLong, doors, priceLei,
  priceLabel, soldOut: bool, sellingFast: bool, presale: bool, following: bool, owned: int, offer: FanOfferSummary? }`
- `FanEventDetail = FanEvent + { about, ticketTypes: { key, label, description, priceLei, soldOut }[], addons: Addon[] }`
- `FanOfferSummary { id, kind: early_access|perk|discount|bundle, title, detail, endsAt, discountPct?, ticketType? }`
- `FanHome { greetingName, tier, points, city, nextShow: (FanEvent + { tickets: int, addonsLabel?: str })?,
  comingUp: FanEvent[] (max 6, user's city first), offers: (FanOfferSummary + { eventId, artist, city })[],
  moments: { count: int, fromLabel: str }?, inboxUnread: int }`
- `Addon { id, title, detail, priceLei, priceLabel, featured }`
- `OrderResult { orderId, eventId, ticketIds: uuid[], totalLei, totalLabel, pointsEarned, tier, points }` — points: +100
  per show attended is not live; for the demo: +20 per order with an add-on, + offer loyalty bonus; tier recomputed.
- `FanTicketGroup { event: FanEvent, tickets: FanTicket[] }`; `FanTicket { id, label, ticketType, status, seatIndex,
  extras: str[] }`
- `InboxItem { id, kind: push|offer|news|footage|show, title, body, createdAt, readAt?, artist?, eventId?, offerId?, mediaId? }`
- `FanOffer = FanOfferSummary + { eventId, event: FanEvent, perFanLimit, remainingForYou: int, capLeft: int?, claimed: bool }`
- `FanArtist { id, name, genre, following, followers: int, nextShow: { eventId, city, startsAt }? }`;
  `FanArtistProfile = FanArtist + { upcoming: FanEvent[], latestRelease: { title, releasedOn, kind }? }`

Claim rules: offer window open, user is a recipient, `qty ≤ per_fan_limit − already`, `total_cap` not reached, ticket-type
capacity left. Writes `orders(channel fan_app, campaign_id, offer_id)`, tickets, `offer_recipients.redeemed_at`,
`offers.redeemed += qty`, `campaign_events(converted)`, points. Management campaign results count these orders.

## 2. Footage (owner: face) — fan routes under /fan, staff under /management and /artist

| Method | Path | Auth | In → Out | Emits |
|---|---|---|---|---|
| PATCH | /fan/footage/consent | fan | `{ optIn: bool }` → `{ optIn }` | |
| POST | /fan/footage/face | fan | `{ imageBase64 }` (≤ 6 MB) → `{ enrolled: bool, problem: str?, references: int }` (opt-in required; triggers scan-user for the fan's shows) | footage.match (user) when matches appear |
| DELETE | /fan/footage/face | fan | → `{ ok }` deletes references, matches, clip objects | |
| GET | /fan/footage | fan | → `{ optIn, enrolled, shows: { showId, label, date, items: FootageItem[] }[] }` | |
| POST | /fan/footage/:mediaId/hide | fan | "Not you? Remove this moment" → `{ ok }` | |
| POST | /management/media/upload-url | manager | `{ showId, kind: photo|video, filename, contentType }` → `{ mediaId, uploadUrl, headers }` | |
| POST | /management/media/:id/complete | manager | `{ title? }` → `MediaAdminRow` (queues a scan if opted-in holders exist) | footage.uploaded (roles manager; artist) |
| GET | /management/shows/:showId/media | manager | → `MediaAdminRow[]` | |
| GET | /artist/footage | artist | → `{ shows: { showId, label, date, clips: int, isNew: bool }[] }` | |
| GET | /artist/footage/:showId | artist | → `{ showId, label, aiPicked: int, clips: Clip[], privacyNote }` | |

`FootageItem { mediaId, kind, title, tStart, tEnd, thumbUrl?, url?, aiMatched: true, matchedAt }` (signed URLs, 15 min).
`MediaAdminRow { mediaId, title?, kind, durationS?, scanStatus, matchedFans: int (count only), aiPick, readyToPost }`.
`Clip { mediaId, title, durationLabel "0:42", aspect, resolution, camera?, aiPick, readyToPost, posterUrl?, url? }`.
showId is an event id or a past-show id.

## 3. Management (owner: management) — role manager

| Method | Path | Out | Emits |
|---|---|---|---|
| GET | /management/filters | `{ now, demoData, artists: { id, name, slug, status }[], events: { id, label, artistId, city, venue, startsAt, salesOpenAt }[] }` | |
| GET | /management/overview/sales | `OverviewSales` | |
| GET | /management/alerts?scope=page&eventId&artistId&releaseId&newsId | `Alert[]` | |
| GET | /management/events | `EventMetrics[]` | |
| GET | /management/events/:id | `EventAnalytics` | |
| GET | /management/disco?eventId|artistId|releaseId|newsId | `DiscoPanel` | |
| POST | /management/campaigns/draft | `{ alertKey, templateId, eventId?, artistId? }` → `Campaign` (drafted by Disco) | |
| GET | /management/campaigns | `CampaignListItem[]` | |
| GET / PATCH / DELETE | /management/campaigns/:id | `Campaign` (PATCH: audience rules, offer, title, body, channels; drafts only) | |
| POST | /management/campaigns/:id/audience | live count for unsaved rules → `{ count, byTier }` | |
| POST | /management/campaigns/:id/rewrite | `Campaign` (new copy by Disco) | |
| POST | /management/campaigns/:id/send | `Campaign` (status sent) | campaign.sent (roles manager) |
| GET | /management/campaigns/:id/results | `CampaignResults` | |
| POST | /management/campaigns/:id/follow-up | `Campaign` (draft to the best-converting tier) | |
| GET | /management/analytics/channels · /releases · /releases/:id · /tracks?channel · /tracks/:id?channel · /tracks/:id/all · /youtube · /videos/:id | ChannelsView · ReleasesView · ReleaseDetail · SongsView · SongDetail · SongAllChannels · YouTubeView · VideoDetail | |
| GET / POST | /management/templates | `TemplatesList` / create | |
| PATCH / DELETE | /management/templates/:id | template (manager_review and push_opt_in forced true) | |
| POST | /management/templates/audience | `{ audience }` → `{ total, tiers, perArtist }` | |
| POST | /management/templates/:id/test | sends one inbox item to the caller only (`is_test` campaign, no offer) | |
| GET | /management/news?tone | `NewsFeed` | |
| GET | /management/news/:id | `NewsDetail` | |
| POST | /management/news/analyse `{ force? }` | `{ queued: int }` — one LLM call per item, 5 at a time, idempotent | news.analysed (roles manager; artists) |
| POST | /management/news/:id/watch | `{ watched: true }` | |
| GET | /management/fans | `FansOverview` | |
| POST | /management/fans/gold-offer | `Campaign` (draft from Gold-only template for the show furthest behind pace) | |
| GET | /management/roster | `RosterView` | |
| GET | /management/signings | `Signings` | |
| POST | /management/artists/:id/invite/resend | `{ sentAt }` (no e-mail is sent in the demo) | artist.invite_sent (roles manager, scout) |
| POST | /management/artists/:id/fan-page | `{ ok }` | artist.fan_page_created (manager), artist.onboarding_step |
| POST | /management/events | `CreateEvent` → `{ eventId?, scheduleId }` | event.created (manager; artist), artist.onboarding_step |
| PATCH | /management/schedule/:id | `{ title?, setTime?, dayPlan?, contacts?, riders? }` → `{ ok }` | schedule.updated (artist) |

Shapes:
- `EventMetrics { id, artistId, artist, city, venue, startsAt, day, month, capacity, sold, revenueLei, soldPct, daysOut,
  weeksOut, usualPct?, pace? (sold% ÷ usual% at the same days-out), status: on_track|behind|at_risk|sold_out|past }`
  — status: past if daysOut < 0; sold_out ≥ 98%; on_track if pace ≥ 0.85 or unknown; behind ≥ 0.55; else at_risk.
- `Alert { key, rule: pace_below|release_no_push|news_flag, severity: danger|warning|info, title, detail, eventId?,
  artistId?, releaseId?, newsId?, templateIds: uuid[] (enabled templates that can act), metrics: {} }`
- `OverviewSales { demoData, filters, footnote "Ticket income only · other revenue not tracked here", kpis {
  ticketRevenue: Delta, ticketsSold: Delta, avgSellThrough { value, deltaPts }, addonRevenue: Delta,
  showsBehindPace { value, cities[] } }, revenueChart { series: { label, current?, previous? }[], note },
  upcoming: EventMetrics[], needsAction: Alert[], news: NewsSummary[] (max 3, AI) }`; `Delta { value, previous?, deltaPct? }`
- `EventAnalytics { demoData, event: EventMetrics, subtitle, kpis { sold { value, pctOfCapacity }, revenue { value,
  last7 }, pace { pct?, deltaPts?, usualPct? }, forecast { pct?, tickets? }, addonAttach { pct?, revenue } }, last7 {
  tickets, usual? }, paceChart { points: { daysOut, date, actual?, usual?, forecast? }[], note? }, ticketTypes: { key,
  label, priceLei, capacity, sold, pct }[], buyersByTier { tiers: { tier, buyers, pct }[], matched, notInFanApp, total },
  streamingCities { source "Spotify + Apple Music listeners, last 28 days. Ticket buyer location is not tracked.",
  cities: { city, sharePct, listeners, rank, isEventCity }[] }, alerts: Alert[] }`
  — forecast % = sold% + (100 − usual%) × (1 + min(1, pace)) ÷ 2, capped at 100.
- `DiscoPanel { items: { alert: Alert, whatISee: AiBullets, suggestions: DiscoSuggestion[] }[], suggestionCount,
  actionsThisMonth, model? }`; `DiscoSuggestion { templateId, templateName, type: push|offer, title, subtitle,
  audienceCount, eventId?, impact, forecast { low, high, unit: tickets|opens }, benchmark: str?, confidence }`
- `Campaign { id, name, type, status, title, body, draftedByAi, audienceRules, audienceCount, audienceByTier, offer?,
  channels { notification, eventBanner }, validUntil?, forecast { unit, low, high, basis, ceiling? }?, sentAt?,
  createdAt, template { id, name, guardrails }?, event: EventMetrics?, artist?, deliveryNote }`
- `CampaignResults { simulated, speed, hoursElapsed, complete, kpis { audience, delivered, deliveredPct, opened,
  openRatePct, tickets, revenue, forecastLabel? }, chart { series: { hour, campaign?, typical }[], note }, whoBought:
  { tier, tickets, buyers, delivered, ratePct }[], byTicketType: { key, label, tickets }[], addonIncluded?, event:
  EventMetrics?, wasPct?, wasPace?, followUp { tier, ratePct, audience, text }? }`
- `CampaignListItem { id, name, type, status, template?, artist, audienceCount, sentAt?, createdAt, draftedByAi, past,
  delivered, opened, converted }`
- Analytics views: `ChannelsView { filters, kpis { total { value, changePct }, channels: { channel, label, value,
  changePct }[] }, bars: { label, from, to, spotify, youtube, apple_music }[], table: { channel, label, plays,
  changePct, listeners?, topSong?, sharePct }[], topSongs: SongListItem[], insights: AiBullets }`; `ReleasesView {
  filters, releases: { id, title, kind, artist, artistId, releasedOn, days, plays, prevTitle?, changePct? }[] }`;
  `ReleaseDetail { release, kpis { plays { value, changePct }, saveRate { value, labelAvg }, playlistReach { value,
  playlists }, shazams { value }, shortViews }, chart { points: { day, current?, previous? }[], note }, split: { channel,
  label, plays }[], alert: Alert?, source }`; `SongsView { filters, channel, songs: SongListItem[] }`; `SongListItem {
  id, title, artist, artistId, releasedOn, plays, changePct? }`; `SongDetail { filters, channel, track, kpis: { key,
  label, value, changePct?, sub }[], chart { points: { date, label, track, average? }[], note }, sources: { label,
  sharePct }[], playlists: { name, kind, followers, since? }[], cities: { city, value, sharePct }[], citiesLabel,
  insights: AiBullets? }`; `YouTubeView { filters, kpis: { key, label, value, changePct?, sub? }[], videos: { id, title,
  kind, artist, durationSec, publishedAt, views, changePct? }[], insights }`; `VideoDetail { filters, video, chart,
  retention: { label, pct }[], traffic: { label, sharePct }[] }`; `SongAllChannels { track, kpis { total, spotify {
  plays, saveRate }, youtube { video, shorts, at30? }, apple { plays, changePct? }, shazams { value, topCity? } }, bars,
  bucketDays, table: { channel, label, plays, listeners?, engagement, trendPct? }[], fanApp { announced, followers,
  lastPush?, alert? }, insights, source }`. Every analytics response has `source` ("Source: analytics integration
  (Spotify for Artists, YouTube Analytics, Apple Music for Artists), synced daily at 06:00") and `demoData`.
- `TemplatesList { templates: Template[], sample { artist, city, date, venue, price, tier, release, next_show },
  variables: str[] }`; `Template` = table columns + `{ sent: int, lastSent? }`.
- `NewsFeed { demoData, filters, tone, header { mentions, sources, sourceTypes[] }, counts: { all, risk, promo,
  positive, negative, neutral }, items: NewsItem[], toneByArtist: { artist, mentions, okPct }[], digest: AiBullets,
  analysis { total, analysed, model?, available, running } }`; `NewsItem { id, headline, source, sourceType, kind,
  artist?, artistId?, publishedAt, category, sentiment, risk, summary, reach, shares?, mentions?, stat, aiAnalysed,
  watched }`; `NewsDetail { item: NewsItem + { body, author?, url? }, analysis { overview[], likelyImpact?, model?,
  aiAnalysed, analysedAt? }, trend: spreading|steady|fading?, timeline { title, points: { at, n }[] }, actions {
  alertKey?, push { templateId, template }?, offer?, followers } }`
- `FansOverview { demoData, filters, kpis { users { value, newInPeriod, growthPct }, active30 { value, pct }, repeat {
  pct, attendees }, gold { value, pct }, following { value, pct } }, tiers: { tier, users, sharePct, showsPerYear,
  addonAttachPct, offerConversionPct?, avgSpendLei? }[], cities: { city, listeners }[], topFans: { tag, tier, shows,
  addons, upcoming }[], insights: AiBullets }`
- `RosterView { demoData, filters, rows: { id, name, genre?, status, monthlyListeners?, growthPct?, upcomingShows,
  avgSellThrough?, ticketRevenueLei, followers, newsTonePct?, newsMentions, lastRelease { title, releasedOn,
  changePct? }?, onboarding { done, total }? }[], insights, footnote }`
- `Signings { items: { artistId, name, initials, genre?, city?, signedAt, deal?, scout { name, scoreAtSigning?,
  prospectId }, done, total: 6, waitingOnArtist, steps: { step, status, title, detail, action:
  view_scout_profile|resend_invite|create_fan_page|add_event? }[] }[] }`
- `CreateEvent { artistId, title, venue, city, date, doors, setTime, capacity, ticketTypes: { key, label, capacity,
  priceLei }[], saleStatus: draft|on_sale, notifyFollowers: bool }` — on_sale writes events + schedule; draft writes
  schedule only; notifyFollowers writes inbox items kind "show" to the artist's followers.

## 4. Scout (owner: scout) — role scout or manager

| Method | Path | In → Out | Emits |
|---|---|---|---|
| GET | /scout/discover?q&period=7d|30d|90d&genres&regions&risingOn&minScore&label=unsigned|any&sort=score|growth|newest&cursor | → `Discover` | |
| GET | /scout/prospects/:id | → `ProspectProfile` | |
| GET | /scout/compare?ids=a,b,c | → `Compare` | |
| GET | /scout/search?q | → `(ProspectRow + { inPipeline, belowFilters })[]` | |
| GET | /scout/watchlist?period | → `Watchlist` | |
| POST / DELETE | /scout/watchlist/:id | → `{ watching }` | |
| GET | /scout/disco?spikeId | → `ScoutDisco` | |
| POST | /scout/spikes/:id/log | → `PipelineCard` | scout.stage_changed (scout) |
| GET | /scout/pipeline | → `{ columns: { stage, cards: PipelineCard[] }[], total }` (discovered, contacted, negotiating, signed) | |
| GET | /scout/prospects/:id/card | → `{ card: PipelineCard, log: LogEntry[], contacts: ContactMethod[] }` | |
| PATCH | /scout/prospects/:id/stage | `{ stage: discovered|contacted|negotiating|passed|null }` → `PipelineCard?` | scout.stage_changed |
| POST | /scout/prospects/:id/notes | `{ note }` → card detail | |
| POST | /scout/prospects/:id/outreach | `{ method, date, stageAfter, note? }` → card detail | scout.outreach_logged |
| POST | /scout/prospects/track | `{ url, startIn: discovered? }` → `{ status: tracked|already_tracked|queued|unsupported, prospect: ProspectRow?, message }` | |
| POST | /scout/prospects/:id/sign | `{ signedOn, deal, labelManager, inviteEmail }` → `{ artistId, inviteId, inviteUrl, onboardingDone: 2 }` | artist.signed, artist.invite_sent (manager, scout) |
| GET | /scout/signed | → `SignedRow[]` | |
| GET | /scout/providers | → `{ provider, enabled, lastRun { at, status, prospects, metrics }?, metrics[] }[]` | |
| POST | /scout/providers/run | `{ provider? }` → 202 `{ runIds }` | scout.spike per new spike |

Shapes:
- `ProspectRow { id, pseudonym, initials, genre?, city?, regionTag?, score?, headline?, headlineAi, growth30: Metric?,
  growthLabel ("followers, 30 d" | "subs, 30 d"), stage?, watching, demo }`
- `Discover { kpis { tracked, newThisWeek, breakingOut (score > 80), onWatchlist, spikedToday, inPipeline, negotiating },
  facets { genres: { genre, count }[] }, matching, items: ProspectRow[] (30 per page), next?, updatedAt }`
- `ProspectProfile = ProspectRow + { firstReleaseOn?, metrics: { <metricKey>: Metric }, series { metric, points: { date,
  value }[] (90 d), median: { date, value }[], annotation? }, releases: { id, title, kind, tracks, releasedOn, plays?,
  playsGrowthPct?, demo }[], labelStatus, labelVerdict, labelEvidence: { source, finding, verdict }[], why: AiBullets,
  scoreBreakdown {}?, stageSince? }`
- `Compare { prospects: ProspectRow[], rows: { signal, values: str?[] }[], standsOut: AiBullets }` — rows: Scout score,
  Spotify monthly listeners, Follower growth 30 d / 90 d, YouTube subscribers 30 d, Releases in 6 months, Engagement
  (likes per view), Short-video sound uses, Platforms growing at once, Region, Roster fit, Label status.
- `Watchlist { items: (ProspectRow + { note, spike: Spike? })[], spikes: Spike[] }`; `Spike { id, prospectId,
  pseudonym, metric, delta, multiple, windowHours, title, detectedAt, loggedAt? }`
- `ScoutDisco { spikeId, heading, whatISee: AiBullets, actions: ({ kind: log_spike, label } | { kind: add_to_pipeline,
  label } | { kind: compare, label, withIds } | { kind: open_contacts, label })[] (max 3) }`
- `PipelineCard = ProspectRow + { stage, daysInStage, lastActivity, signedArtistId? }`
- `LogEntry { id, kind, method?, note?, at, by?, fromDisco }`; `ContactMethod { kind, display, source, confidence }`
- `SignedRow { prospectId, artistId, pseudonym, initials, genre?, city?, signedAt, deal?, scoutName, scoreAtSigning?,
  invite { status: not_opened|opened|accepted, sentTo, sentAt }?, streamingData: waiting|connected }`

Sign = one transaction: artists row (name = pseudonym, genre, home_city, status onboarding, signed_at, deal,
manager_name, source_prospect_id, fan_page_enabled false) + 6 onboarding steps (signed_via_scout done,
added_to_roster done, artist_app_invite waiting_artist, streaming_data waiting_artist, fan_app_page pending,
first_event pending) + invite (10-char code) + platform connections (tiktok automatic, rest not_connected) + prospect
stage signed + log. Idempotent per prospect. `inviteUrl = ARTIST_APP_URL + /invite/<code>`.

## 5. Artist (owner: artist) — role artist (artist resolved from the user row); invite routes public

| Method | Path | In → Out | Emits |
|---|---|---|---|
| GET | /artist/invites/:code | public → `{ code, artistName, initials, invitedBy, emailMasked, status: valid|accepted|expired }` (sets opened_at once) | artist.invite_opened (manager, scout) |
| POST | /artist/invites/:code/accept | public `{ password ≥ 10 }` → `Session` | artist.joined, artist.onboarding_step |
| GET | /artist/me | → `ArtistMe` | |
| PATCH | /artist/me | `{ genre?, basedIn?, bio? ≤ 240 }` → `ArtistMe` | artist.profile_updated (manager) |
| POST | /artist/me/photo | `{ imageBase64 }` → `ArtistMe` | artist.profile_updated |
| POST | /artist/platforms/:platform/connect | → `ArtistMe` (simulated) | artist.platform_connected (+ onboarding_step when Spotify) |
| POST | /artist/onboarding/complete | → `ArtistMe` | |
| GET | /artist/home | → `ArtistHome` | |
| GET | /artist/calendar?from&to | → `{ months: { label, items: ScheduleItem[] }[] }` | |
| GET | /artist/calendar/:id | → `ShowDetail` | |
| GET | /artist/performance?channel=all|spotify|apple_music|youtube&period=28d | → `ArtistPerformance` | |
| GET | /artist/songs/:trackId | → `ArtistSong` (404 if not the caller's) | |
| GET | /artist/news?tone=all|positive|promo|neutral|heads_up | → `{ weekCount, counts {}, items: ArtistNewsItem[] }` | |
| GET | /artist/news/:id | → `ArtistNewsDetail` | |

Shapes:
- `ArtistMe { artistId, name, initials, genre?, basedIn?, manager?, bio?, photoUrl?, status: roster|onboarding,
  onboarding { step: account|profile|connect|done, completed }, platforms: { platform, status, handle?, description }[] }`
- `ScheduleItem { id, kind, title, venue?, city?, startsAt, setTime?, status: on_track|behind|not_on_sale|festival|
  sold_out|past, statusLabel, soldPct? (percent only, never revenue), capacity?, onSaleAt? }`
- `ShowDetail = ScheduleItem + { dayPlan: { time, title, detail }[], contacts: { role, name, phone }[], riders: { kind,
  status, detail }[], footer }`
- `ArtistHome { greeting, dateLabel, firstDay: bool, nextShow: (ShowDetail + { inDays })?, highlight { title, body,
  trackId? }?, kpis: { key: monthly_listeners|streams_28d|youtube_views_28d|shazams_28d, label, metric: Metric }[],
  trend { weeks: { week, you, average }[], annotation? }, upcoming: ScheduleItem[] (3), news: ArtistNewsItem[] (2),
  footage { showLabel, count, clips: Clip[] (2) }?, checklist: { label, done }[]? (first day only) }`
- `ArtistPerformance { channel, periodLabel, kpis: { label, metric }[], callout { title, body }?, weekly: { week, you,
  average }[], weeklyAnnotation?, topSongs: { trackId, title, releasedLabel, plays, changePct? }[], topCities: { city,
  sharePct, listeners }[], citiesSource, channelShare: { channel, sharePct }[], whatChanged: AiBullets }`
- `ArtistSong { trackId, title, subtitle, kpis: { label, metric, sub? }[], daily: { day, plays, previousRelease? }[],
  previousReleaseTitle?, annotation?, spotifySources: { label, sharePct }[], playlists: { name, kind, detail }[],
  shazamCities: { city, count, changePct? }[], tiktok { body, source }?, whatTheNumbersSay: AiBullets }`
- `ArtistNewsItem { id, category, categoryLabel (Promo opportunity | Positive | Neutral | Heads-up), sourceType, source,
  ageLabel, headline, aiSummary, reachLabel? }`; `ArtistNewsDetail = ArtistNewsItem + { excerpt, originalUrl?,
  overview: AiBullets, reach?, sentiment { value, label }, otherOutlets[], footer "News is read-only here. Your manager
  handles replies and announcements." }`

## 6. face-service (owner: face) — private network, header `X-Internal-Key`

| Method | Path | In → Out |
|---|---|---|
| GET | /health | → `{ ok, model, threshold }` |
| POST | /enroll | `{ user_id, keys: str[] }` → `{ results: { key, ok, problem? }[], references: int }` |
| POST | /scan | `{ media_ids?: uuid[], show_id? }` → 202 `{ job_id }`; writes footage_matches |
| POST | /scan-user | `{ user_id, show_ids: uuid[] }` → `{ matches: int, ms: int }` (< 15 s on the demo set) |
| GET | /jobs/:id | → `{ status, done, total }` |

Only the API's footage module calls it, after checking consent (opt-in + ticket or attendance for that show).
