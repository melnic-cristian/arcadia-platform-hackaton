# Fan app: design vs API

Written by the session building `apps/fan`. Since 12 Dec it is two projects like the Artist app: `apps/fan/fan-app` (React Native, iOS and Android, phone layout only) and `apps/fan/fan-web` (Vite + react-native-web, phone and desktop layouts), each with its own `package.json` and `node_modules`. The phone screens exist in both; date formatting and the sync map live once in `apps/fan/shared` (`@shared/*`). Frames fetched once into `docs/design/fan/` (PNG per frame).
The API is not changed from here; gaps are proposals.

## Supported as designed

Welcome, Log in, Sign up (single step), Home (greeting, city, next show, coming up, offers, moments banner, bell
badge), Event detail, Choose tickets, Add-ons, Checkout (quote lines, pay method), Processing, Payment confirmed,
Tickets (upcoming / past), Ticket QR, Calendar (city chips, all / mine, month groups), Notifications inbox, Offer card
and claim sheet, Artist profile (follow, upcoming, latest release), Loyalty, Profile, Moments, Moment player
("Not you?" hides it), Photo opt-in, Privacy & face data (on/off, replace photo, delete).

## Differences and what the app does

| # | Design | API today | App does | Proposal |
|---|---|---|---|---|
| 1 | Choose tickets: a stepper on every ticket type, mixed in one order | quote / order / claim take one `ticketType` + `qty` | Several types per order | Done: `lines: { ticketType, qty }[]` on quote and order (one `orders` row per type; add-ons and fee on the first row; `OrderResult.orderIds`). Claims stay one type |
| 2 | Sign up asks "Email or phone"; "Continue with Google" | e-mail + password only | Field is "Email"; no Google button | — (keep) |
| 3 | Verify code, Forgot password | no routes | Not shown | P2 |
| 4 | Sign up is "Step 1 of 4" (profile, follow artists, notifications, photo) | register takes name, e-mail, password, city, artists | Sign up → Follow artists (follows API) → Photo opt-in (optional) → Home | — |
| 5 | Event detail "3 friends are going" | no friends data | Not shown | — |
| 6 | Ticket: Transfer, Resell, Phone wallet; "ticket waiting from a friend"; "transfer pending" | no routes | Not shown | P2 |
| 7 | Calendar bell → City alerts; Profile: City alerts, Payment methods, Help | no routes | Bell opens the inbox; Profile shows City (PATCH /auth/me) and Notifications (push opt-in) instead | — |
| 8 | Checkout "Add a new card" form, "Card ending 4417" | demo payment, `payMethod` only | Options select `payMethod`; no card form (no card data is ever typed); "Demo checkout: no real payment is taken." | — |
| 9 | Payment confirmed "Receipt sent to …", order "#AS-20417" | no e-mail is sent; order id is a UUID | No receipt line; order number = first 8 characters of the id | — |
| 10 | Loyalty: next-tier perks shown locked | `perks` = current tier only | Current perks, then the next tier's locked | Done: `Loyalty.nextPerks` |
| 11 | Moments "7 new" | no seen state | "N new" chip until the show's moments are opened | Done: `newCount` per show, `seen` per item, `POST /fan/footage/seen { showId }` (migration 061) |
| 12 | Artist photos, covers, crowd photo | no images in the data | Initials / neutral tiles | — |
| 13 | Release "trending in Romania" | `kind`, `releasedOn` | "Single · 10 Oct 2026" | — |
| 14 | Moment player "Share as clip" (editor) | signed URL | System share sheet with the link; editor is P2 | — |
| 15 | Privacy: "Download my data"; "stored encrypted in the EU" | no export route; bucket is in Amsterdam | No download row; copy says "stored in the EU" | export route if wanted |

## Build and test status (12 Dec, 14:05)

- Web: built and deployed (`web-fan`). Tested on localhost against a local API at 375 px and 1280 px: sign-up →
  follow artists → photo step → Home; event → two ticket types + add-on → checkout → processing → confirmed →
  ticket QR; campaign sent from Management → offer on Home and inbox within seconds → claim 2 tickets → campaign
  results; calendar, profile, moments, privacy.
- Android: debug APK runs on an emulator (Pixel, API 35); release APK built against the production API.
- iOS: compiles for the simulator. Not run: the iOS 27.2 simulator runtime did not download (`xcodebuild
  -downloadPlatform iOS` failed with "missingAssetUrl", then stalled). Install it from Xcode → Settings → Components.
- Not tested: the selfie upload end to end (needs the face threshold), the native camera, push notifications (the
  app has an inbox; there are no OS push notifications in this build).

## Desktop web (Figma section 72:704, ≥ 1024 px)

The web build has its own desktop screens (`apps/fan/fan-web/src/desktop/`) for Home, Show, Checkout, Calendar, Tickets
(also `/tickets/:id`), Inbox (also `/offers/:id`, the claim panel opens in place), Artist, Moments, Profile and Log in /
Sign up / onboarding (brand panel on the left). Other routes show the phone layout in a 720 px column beside the
sidebar. Native apps keep the phone layout on every size. Below ~1300 px the right rail moves under the main column.

The native and narrow-web Welcome and Log in screens show a compact slideshow using the same five photos as the
desktop auth panel. The photos are bundled with each app from `apps/fan/shared/assets/auth/`.

Decided with the team: tiers stay Fan 0 / Silver 200 / Gold 500 (the design shows Platinum 1000 and Silver 250);
points history added to `GET /fan/loyalty` (`tiers`, `history`, with a "Starting points" line for the sign-up bonus);
"Continue as demo fan" is not built (no password in the web bundle).

| Desktop design | Not in the API | What the web app does |
| --- | --- | --- |
| Checkout: phone field, "held for 9:41" timer, card form | No phone, no seat holds, no card payments | Name and e-mail read-only from the account; "Demo wallet" (`payMethod: saved`); Card shown disabled |
| Checkout: "Send me offers" checkbox | — | Saves `pushOptIn` when paying |
| Show: "3 friends are going" | No friends graph | Not shown; shows "You have n tickets" instead |
| Show panel: one ticket type + count | API takes several types per order | Desktop picks one type (as designed); phone can mix types |
| Calendar: City alerts / Edit alerts / Notify me | No alert subscriptions | "Your city" card; presale shows "Get tickets" |
| Tickets: friend transfer banner, Transfer, Resell, Phone wallet | Not in the API | Not shown; "Show details" link instead |
| Artist: genre tags, "signed since", "Get show alerts", "Fans also follow", "24 shows in 2026" | Not in the API | Genre + followers; stats counted from upcoming shows and cities; "More Arcadia Sound artists" with Follow |
| Moments: song name, time of day | Footage has no song or time | Caption is the show and date; inline `<video>` player, Download, Share (copies link), Not me |
| Profile: "Fan since", City alerts, Language, Payment methods, Download data, E-mail & password | Not in the API | Not shown; Your city, Push toggle, Following, Face matching, e-mail (read-only), Edit first name |
| Log in: Forgot password | No reset flow | Not shown |
| Log in / Sign up: Continue with Apple, Continue with Google (not in Figma; added on request) | No social login in the API | Placeholder buttons (`ui/SocialAuth.tsx`); tapping does nothing yet |
| Search bar | No search endpoint | Searches the shows and artists already loaded |
