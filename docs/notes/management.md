# Management API: where the code differs from the spec

Written by the backend session. The working code wins; these are the places it does not match `docs/spec` word for word.

## Sales and pace
- **Ticket revenue** is `qty × unit price`. Fees and add-ons are not in it; add-on revenue is its own number.
- **`sales_orders` view** (migration 010): orders whose `visible_at` is empty or in the past. A sent campaign writes its
  simulated orders ahead of time with a `visible_at`, so results appear over 72 simulated hours
  (`DEMO_RESULTS_SPEED` simulated hours per real second). Every sales number reads the view, never `orders`.
- **Periods** end at the demo "today". When a period reaches today it has no upper bound, so live Fan app orders count.
  Default period: `month` (last 30 days).
- **Pace** = sold % ÷ usual % at this point. `behind` under 0.85, `at_risk` under 0.55, `sold_out` from 98%.
  Forecast % = sold % + (100 − usual %) × (1 + min(1, pace)) / 2.
- `EventMetrics` has an extra `title`. `Signings` items have an extra ready-made `banner` text.

## Campaigns
- `{tier}` stays a placeholder in the campaign text and is filled in per fan when the inbox item is written.
- Draft body: `templateId` is required (as in API.md), `alertKey` is optional.
- The simulation never converts accounts someone can sign in to (demo and team accounts), so the demo fan's
  purchase on stage is always a real one.
- Past campaigns keep their benchmark in `campaigns.benchmark`. With no history: 45% open rate, 5% conversion.
- A **follow-up** draft skips the "one offer per fan every N days" guardrail (`campaigns.skip_offer_guard`,
  migration 014): it is aimed at fans who just got the first offer, and the manager still reviews it.
- An alert hides the templates already sent for it. A news alert disappears once a campaign was sent for it.

## Templates
- `PATCH /management/templates/:id` takes only the fields sent; nothing is reset to a default.
- Delete is a soft delete. Demo reset restores seeded templates from `seed_snapshot` and removes the others.

## Seed
- Past campaign audiences are topped up with other push-on fans in the same tiers when an artist has too few
  followers in those tiers (so delivered counts match SEED.md).
- News: 55 items in the last 7 days, 78% neutral or positive against 74% the week before.
- Per-song city shares are the artist's shares moved a little per song; they do not add up to 100.

## Add event
- A new on-sale event copies the usual-pace curve of the seeded event closest in capacity, stretched to the new
  sales window. It starts on pace, so it raises no alert on day one.
- `notifyFollowers` writes Fan app inbox items of kind `show` for push-on followers.

## AI
- With no `ANTHROPIC_API_KEY` every Disco text is the template text ("From your data"). Nothing breaks.
- A reworded fact that said "correlation" must still say it, or the template text is used.

## Management web (apps/management/management-web)

Built from the Management frames (fetched into `docs/design/management/`). Where the design and the API or the rules
differ, the site follows the API and the rules:

| Design | What the site does | Why |
| --- | --- | --- |
| € and "Bronze" | lei and "Fan" | CLAUDE.md realism rules |
| Campaign review: Email channel, "Send Thu 11 Dec, 18:00 · best open rate" | Fan app notification + event page banner only; "Now · to the Fan app inbox" with a confirm dialog | workstream §3: no Email, no scheduling |
| Campaign results: "Clicked through" | Not shown | not tracked (workstream §3) |
| Results chart axis "6 weeks out … show day" | Hours after the send (Sent · 24 h · 48 h · 72 h) | the series is per hour |
| News detail: "Share with the team" | Not built | the platform cannot post to channels |
| Fans: "Clips shared", "Reward Gold fans", "All tiers" chip, a city on top fans | "Following an artist" KPI; "Create Gold-only offer" only; no tier filter; no city | not in the API / we never know where fans live |
| Roster: two frames with different columns and numbers | One table with every column from both; numbers from the API | |
| Overview: "Shows behind pace" also on phone, avg sell-through | Phone shows 4 KPIs (as in 15:2938) | |
| Sidebar "Calendar" | Not in the nav | no Management calendar screen; 46:5840 marks it "Soon" |
| Talent pipeline | Opens the Scout site when `VITE_SCOUT_URL` is set, "Soon" otherwise | Scout web is not deployed yet |
| Search "artists, events, fans" | Artists and events only (from `GET /management/filters`) | there is no search endpoint, and fans are never searchable |
| Disco on Overview | "Ask Disco" opens the panel for that alert's show, release or story | `GET /management/disco` needs a scope; unscoped it is empty |
| Templates: "History" tab | Not built; sent campaigns are in the Campaigns list | |

Also fixed in `packages/client/src/format.ts`: `percent(70)` printed "7%" (trailing zeros were cut from whole
numbers). Every app that used `percent`, `signedPercent` or `compact` with 0 digits showed wrong numbers ending in 0.
