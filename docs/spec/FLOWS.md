# Cross-app flows

These are the integration tests of the build. Each sync point runs them end to end on production (BUILD-PLAN §4).
Pass criterion everywhere: the other app shows the change within 5 seconds without a manual refresh.

## 0. Event catalogue (`domain_events.type`)

| Type | Payload | Audience | Who reacts |
|---|---|---|---|
| artist.signed | artistId, prospectId, inviteId | roles manager, scout | Management signings banner + roster; Scout pipeline, signed |
| artist.invite_sent | artistId, inviteId | manager, scout | onboarding step detail |
| artist.invite_opened | artistId | manager, scout | "opened" |
| artist.joined | artistId, userId | manager, scout | step 3 done |
| artist.profile_updated | artistId | manager | signings, roster |
| artist.platform_connected | artistId, platform | manager, scout | step 4 done, "Streaming data connected" |
| artist.onboarding_step | artistId, step, status | manager; artist | onboarding panel; artist "me" |
| artist.fan_page_created | artistId | manager | step 5 (fans see it on next refetch) |
| event.created / event.updated | eventId, artistId, scheduleId | manager; artist_ids | Management events/overview; Artist calendar/home |
| schedule.updated | artistId, scheduleId | artist_ids | Artist calendar/show |
| campaign.sent | campaignId, eventId?, artistId? | manager | campaigns list (fans get `badges.inboxUnread`) |
| order.created | orderId, eventId, campaignId?, qty | manager | overview, event analytics, campaign results, fans |
| offer.claimed | offerId, eventId, campaignId? | manager | campaign results |
| follow.changed | artistId, following | manager | fans, roster |
| news.analysed | newsIds, artistIds | manager; artist_ids | news feeds |
| scout.stage_changed / scout.outreach_logged | prospectId, stage? | scout | pipeline, discover, watchlist |
| scout.spike | prospectId, spikeId | scout | watchlist banner |
| footage.uploaded / footage.scanned | mediaId, artistId, matchedCount? | manager; artist_ids | media tab; artist footage |
| footage.match | mediaId | user_ids (the matched fan) | Fan moments + inbox |
| demo.reset | — | all staff roles | every query refetched |

Toasts: Management on artist.signed ("New signing from Talent scout: Lumen Drift"), artist.joined ("Lumen Drift joined
the Artist app"), order.created with a campaign ("2 tickets from your Iași bundle"); Scout on scout.spike; Artist on
event.created ("New show in your calendar").

## 1. Sign → onboard → artist joins (headline)

1. **Scout** Pipeline → Lumen Drift → stage menu "Mark as signed…" → confirm (35:1407 / 38:1954): signed on 12 Dec
   2026, deal "Single + option · 2 years", label manager Andrei P., invite e-mail b•••••g@lumendrift.ro →
   `POST /scout/prospects/:id/sign` → writes per API §4 → `artist.signed`, `artist.invite_sent`.
2. **Scout** Signed page (35:1652): "Lumen Drift is on the roster", invite "not opened yet", Resend, and a QR code + link
   to `ARTIST_APP_URL/invite/<code>`.
3. **Management** Roster (46:5840): banner "New signing from Talent scout: Lumen Drift · 2 of 6 onboarding steps done.
   Two steps are waiting on the artist." and the onboarding panel.
4. **Artist** (phone) opens the link → Onboarding 1 (51:615 / 53:1063) "Welcome to Arcadia Sound, Lumen Drift" →
   `GET /artist/invites/:code` (opened) → create password → `POST …/accept` (signed in) → `artist.joined` → Management 3 of 6.
5. Profile (51:668) prefilled from the scout data (genre, based in, manager) → `PATCH /artist/me` → profile_updated.
6. Connect (51:742): Spotify for Artists "Connect" (simulated), YouTube "We found @lumendrift", Apple optional, TikTok
   automatic → `artist.platform_connected` → Management 4 of 6, Scout "Streaming data: connected".
7. All set (51:834) → Home · first day (51:904).
8. **Management** onboarding panel → **Create page** → `artist.fan_page_created` → Fan app lists Lumen Drift (follow works).
9. **Management** → **Add event** (Lumen Drift, "Sala Mică · Chișinău", a date in February, 600 capacity) → events +
   schedule → `event.created` → Artist calendar/home show it; Fan calendar shows it; Management 6 of 6, banner gone.

## 2. Slow sales → Disco → campaign → fan buys → results

1. **Management** Overview "Needs action: Mira Vale · Iași behind pace" → Event analytics (12:1082) → Disco → Prepare
   "Slow sales bundle" → review (13:1829) "Drafted by Disco", audience 3,120 → Send → writes campaign (sent),
   fan_notifications (kind offer) for every audience member, offers + offer_recipients, starts the simulation →
   `campaign.sent`.
2. **Fan** (demo fan is in the audience): within 3 s `badges.inboxUnread` +1 → bell badge → inbox → offer → Claim 2 GA
   → `POST /fan/offers/:id/claim` → order + tickets + points → `offer.claimed`, `order.created`.
3. **Management** campaign results (13:2391) — simulated buyers fill in over 72 s; the real claim is one more order;
   event analytics sold +2.

## 3. Show booked → calendars

Management Add event (any artist) → events (on_sale) + artist_schedule → `event.created` → Artist calendar/home; Fan
calendar/home (refetch on focus/sync). "Tell followers in the Fan app" ticked → inbox items kind show to the
artist's followers. Management edits day plan/riders → `schedule.updated` → Artist show detail.

## 4. News → Management (risk/promo) and Artist (read-only)

Analysis job → news_analysis → `news.analysed` → Management news feed + Overview; Artist "News about you" (risk shown
as "Heads-up", no risk score, no actions). Management News detail actions: push an update to followers (template
"News update to followers" → campaign review), watch the story.

## 5. Footage

1. Management Event/past show → Footage tab → upload photos/clips (presigned PUT) → complete → event_media →
   `footage.uploaded` → Artist footage "New".
2. If opted-in ticket holders/attendees exist → face-service `/scan` → footage_matches → `footage.scanned` (count) +
   `footage.match` per fan + inbox item kind footage → Fan Moments.
3. Live: a teammate (opted in, attendance for the showcase) takes a selfie in the Fan app → enrol → scan-user (< 15 s)
   → their photos and clips appear in Moments.
4. Privacy & face data → Delete my face data → references, matches and clips gone.

## 6. Scout spike → Disco → pipeline

Provider run (06:00 or manual) → spike rule → scout_spikes → `scout.spike` → Watchlist banner "Ilinca Sava jumped:
+4,100 YouTube subscribers in 24 h" → Ask Disco (35:409 / 38:1477) → "Log the spike on her pipeline card" → log entry
(from Disco) + card "Spike logged today · +4,100 YouTube subs" → `scout.stage_changed`.

## 7. Follow → Management counts

Fan follow/unfollow → follows → `follow.changed` → Management Fans & loyalty and Roster "Fan app followers".
