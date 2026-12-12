# Workstream: Fan (API module + app)

The fan's app: shows, tickets, offers from Management, following artists, loyalty, and (with the face session) the
opt-in footage finder. The main demo moment: a campaign sent in Management lands in the inbox within seconds, the fan
claims it, Management's results move.

Read: root `CLAUDE.md`, `docs/spec/{PRODUCT,DATA-MODEL,SEED,API (§0, §1),FLOWS (2, 3, 5, 7),DESIGN}.md`, `BUILD-PLAN.md`.
Figma: Fan file `KT5ZqdE6NiT0dLuYdBf4eh` (frames in DESIGN §6). Fetch each frame once into `docs/design/fan/`.

## 1. You own

`apps/fan/**` (footage screens with the face session), `apps/api/src/fan/**`, migrations 030–039, `seed/fan*`,
`packages/contracts/fan.ts`, `packages/client/endpoints/fan.ts`.

## 2. API rules

- Event visibility: `sale_status in (on_sale, sold_out)` and artist `fan_page_enabled`. `sellingFast` = sold% ≥ 85 or
  pace ≥ 1.1. `owned` = caller's tickets for the event.
- Home: next show = the fan's next ticketed show, else the next show of a followed artist; coming up = next shows in
  the fan's city first; offers = active, unclaimed offers the fan is a recipient of; moments = footage count.
- Quote: lines = qty × ticket-type price, each add-on, service fee (event `fee_lei`), total; points to earn (+20 if any
  add-on, + offer loyalty bonus).
- Orders/claims: demo payment, always succeeds after a 1.5 s "Confirming payment…" screen in the app. Writes per API
  §1. Ticket labels "General admission", "Ticket 1 of 2". QR payload = ticket id (render with ui QR).
- Inbox: newest first; badge = unread count (also in `/sync` badges); open → mark read; an offer item opens the offer.
- Follow/unfollow → `follow.changed`.
- Register (one step for the demo): name, e-mail, password, city (optional), artists to follow (optional) → 340 points
  (Silver), 2 tickets for `grant_on_signup` events. Onboarding steps 2–4 of the Figma are P2.

## 3. Screens (phone frames; web = same screens, centred 720 px column + left nav ≥ 1024 px)

| Screen | Frame | P |
|---|---|---|
| Welcome | 9:3 | 0 |
| Log in | 9:79 | 0 |
| Sign up (single step) | 9:16 | 0 |
| Home (bell with badge in the header; offer card under "Your next show") | 10:95 | 0 |
| Event detail (Get tickets, Follow) | 10:188 | 0 |
| Calendar (city chips, All upcoming / My tickets) | 12:303 | 0 |
| Tickets list, Ticket QR | 11:186, 11:255 | 0 |
| Notifications inbox | 15:677 | 0 |
| Offer card + claim sheet (no frame: Presale 12:516 + Add-ons 10:291 patterns; title, what you get, ends in, qty stepper within limit, ticket type, total, "Claim offer") | — | 0 |
| Artist profile (Follow) | 12:393 | 0 |
| Choose tickets → Add-ons → Checkout → Processing → Payment confirmed | 10:230, 10:291, 10:332/30:617, 30:769, 30:778 | 1 |
| Loyalty | 15:610 | 1 |
| Profile | 15:521 | 1 |
| Moments (footage), Moment player, Photo opt-in, Privacy & face data | 14:459, 14:536, 9:232, 15:744 | 1 (face session builds the footage logic) |
| Profile setup, Follow artists, Notifications permission, City alerts, Presale, Live mode, Transfer, Resell, Ticket extras, Clip share | various | 2 |

Copy and layout from the frames; numbers from the API (names "Dora Lin", "Vesper", "Nopți albe" in the frames are not
in our data — use the seed). "Demo checkout: no real payment is taken." stays on every payment screen.

## 4. Sync map (apps/fan/lib/sync-map.ts)

Badges drive the bell. footage.match → moments + inbox + home. demo.reset → everything. On app focus refetch home,
events, inbox (fans are not addressed by most events).

## 5. Acceptance

- FLOWS 2 on production with the demo fan on a real phone: badge within 5 s → claim → Management results +2.
- A show added in Management appears in Calendar after focus/sync; a new artist page appears in Artists.
- Works on web at 375 px and 1440 px.
