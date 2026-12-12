# Design

Two Figma files are the source of truth for layout, components and copy:
- **Label apps — internal** `q5NSPW7pb6TapWqcVGnpG1`: pages Shared modules (`0:1`), Management (`1:2`), Artist app
  (`1:3`), Talent scout (`1:4`), Reuse map (`1:5`).
- **Fan app — screens** `KT5ZqdE6NiT0dLuYdBf4eh`: page "Fan app flows".

## 1. How to use Figma (the plan has a small MCP budget)

Direct links (every node id in §6 is also a clickable link; the Figma MCP takes the URL or fileKey + nodeId with
`-` turned into `:`):
- Label apps: https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps — Shared modules
  `?node-id=0-1`, Management `?node-id=1-2`, Artist app `?node-id=1-3`, Talent scout `?node-id=1-4`
- Fan app: https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app
- Each Claude Code session needs the Figma MCP connected with an account that can open both files.

- Fetch each frame **once** with `get_design_context` (structure) and `get_screenshot` (visual), save both to
  `docs/design/<app>/<node-id>-<slug>.md|png`, then build from the saved copy. Re-fetch only if the human says the
  design changed. Don't screenshot a frame just to check your own build: compare against the saved PNG.
- The design output is a reference, not code to paste. Map it onto `packages/ui` components and tokens.
- Overrides that always apply: **lei, not €** (and the seed's numbers); lowest tier **"Fan", not "Bronze"**; song names
  and figures from SEED.md (e.g. "Paper Lanterns", not "Ape reci"); no "Email" channel; no "Clicked through" KPI (we
  track delivered/opened/converted); no "Share with the team"; no fan city anywhere.

## 2. Tokens (dark theme only) — Figma variables collection "Label tokens"

| Token | Value | Use |
|---|---|---|
| bg/base | #0B0B10 | app background |
| bg/surface | #15151D | cards |
| bg/surface-2 | #22222E | inputs, chips, nested cards |
| bg/nav | #0E0E14 | sidebar, tab bar |
| border/default | #2C2C38 | card borders, dividers |
| border/strong | #3A3A48 | focused inputs, selected rows |
| text/primary | #F4F4F6 | |
| text/muted | #A1A1AE | secondary text |
| text/subtle | #8E8E9C | captions, footnotes |
| text/on-accent | #0B0B10 | text on lime |
| accent/default | #D4FF3A | primary buttons, active nav, the "you" series in charts |
| accent/soft | #2A2F14 | accent backgrounds (VIP, selected chips) |
| purple/text | #C4B5FD | AI accents ("AI" tag, Disco), shared-module highlights |
| purple/surface | #1A1430 | AI cards, Disco panel |
| purple/border | #3B2C6E | |
| purple/strong | #2D2252 | AI icon backgrounds |
| status/good · good-soft | #4ADE80 · #13291C | On track, positive |
| status/warning · warning-soft | #FBBF24 · #2E2410 | Behind, promo |
| status/danger · danger-soft | #FF6B6B · #2E1416 | At risk, negative, risk |
| chart/compare | #6B6B7B | "usual"/"previous"/"average" series (dashed) |

Spacing scale 4/8/12/16/20/24/32/40. Radius: cards 16, inputs/buttons 12, chips 999, small tags 6.

## 3. Type (Figma text styles)

| Style | Font | Size/line |
|---|---|---|
| App/Display | Space Grotesk Bold | 30/110% |
| App/H1 | Space Grotesk Bold | 26/115% |
| App/H2 | Space Grotesk Bold | 20/120% |
| App/H3 | Space Grotesk Medium | 17/125% |
| App/KPI | Space Grotesk Bold | 24/110% |
| App/Body · Body strong | Inter Regular · Semi Bold | 14/150% · 14/140% |
| App/Small · Small strong | Inter Regular · Semi Bold | 13/145% · 13/140% |
| App/Caption | Inter Medium | 12/135% |
| App/Micro | Inter Medium | 11/130% |
| App/Button | Inter Bold | 14/120% |
| App/Overline | Inter Semi Bold | 11/130%, uppercase, letter-spacing 0.6 |

Inter and Space Grotesk font files live in `packages/ui/fonts/`; native apps link them as assets (`react-native.config.js`
+ `npx react-native-asset`), the web build loads them with `@font-face` in its `index.html`. Same family names on both.

## 4. Components (`packages/ui`) — Figma "Shared modules"

| Component | Figma | Variants / notes |
|---|---|---|
| KpiTile | 2:17 | label, value (KPI style), change with ▲/▼ and tone (up good / down danger / flat muted), sub line; Trend=Up/Down/Flat |
| StatusBadge | 2:42 | On track (good), Behind (warning), At risk (danger), Sold out (accent), Draft (muted) |
| TrendChart | 2:52 | line/area: main series accent, compare series dashed chart/compare, optional forecast dashed accent, x labels, one-line note below |
| EventRow | 11:621 (v2) | date block (day + month), artist · city, venue · capacity, ProgressBar, "41% sold · 984 / 2,400", StatusBadge |
| ArtistCard | 2:105 | initials avatar (never photos for scout prospects), name, meta |
| NewsItem | 11:641 | AiSentiment tag, source type · artist, age, headline, "AI: …" summary, source · reach |
| NewsAlert | 2:126 | compact news line for Overview |
| ProgressBar | 11:576 | Tone accent/warning/danger, 0–100 |
| AiSentiment | 11:611 | Positive / Promo opportunity / Neutral / Negative / Risk (artist app: Heads-up instead of Risk) |
| DiscoMascot | 11:818 | green pixel mascot (draw as SVG from the Figma vector) |
| AiAssistantButton | 11:819 | floating 64 px button, mascot + count badge, bottom-right |
| FilterButton | 11:982 | "Filters" + count; opens FilterPanel (desktop dropdown with submenus) / FilterSheet (phone, drill-down) |
| ViewSwitcher | 22:185 | ‹ title "View 2 of 6" › |
| MediaRow | 22:245 | Kind Song/Video × State Default/Selected: cover/thumb, title, artist · type · date, value, change |
| AiTag | 33:160 | small "AI" purple tag next to AI-written text |
| ProspectRow | 33:224 | Size Desktop/Mobile × State: initials, pseudonym, genre · city, AI headline, growth %, score ring |
| PipelineCard | 33:225 | initials, name, genre · city, score, last activity, growth, days in stage |
| ClipCard | 48:164 | 9:16 poster, duration, "Ready to post" chip, title |

Additional components to build (no Figma component, but used in frames): AppShell (sidebar/top bar/bottom tabs),
PageHeader (title, subtitle, "· Demo data" chip, actions), Card, Table (sortable header, stacked rows on phone),
Segmented/Tabs, Chip (removable filter chips), Button (primary lime / secondary / ghost / danger), IconButton, Input,
Select, Toggle, Checkbox, Sheet (bottom sheet on phone, side panel on desktop), Modal, Toast, Skeleton, EmptyState,
ErrorState, Avatar (initials), Tag, ScoreRing, BarChart (stacked weekly), HBar (share bars), Sparkline, DonutShare,
QR (ticket and invite), DiscoPanel (header with mascot, "What I see" bullets, suggestions cards, footer "Disco only
suggests actions this app can run. Nothing is sent without your review."), FanAppPreview (phone-shaped preview of an
inbox item/offer card).

Rules: components take data props only (no fetching); every component works on web and native; hover states on web via
Pressable `hovered`; minimum touch target 44 px on phones.

## 5. App shells

| App | Desktop sidebar (232 px) | Phone bottom tabs |
|---|---|---|
| Management | Overview · Calendar (Soon) · Events · Fans & loyalty · News · Campaigns · Roster · Talent pipeline (opens Scout) — user chip "Andrei P. · Label manager" | Overview · Events · Fans · News · More |
| Scout | Discover · Watchlist · Compare · Pipeline · Signed — "Radu T. · A&R scout" | Discover · Watchlist · Pipeline · Signed |
| Artist | Home · Calendar · Performance · News · Footage — "Mira Vale · Manager: Andrei P." | Home · Calendar · Stats · News · Footage |
| Fan | (web desktop) Home · Calendar · Tickets · Moments · Inbox · Profile, centred 720 px column | Home · Calendar · Tickets · Moments · Profile |

Header of every staff page: logo "ARCADIA SOUND", page title, subtitle, "· Demo data" chip, search (Management),
FilterButton where the frame has it.

## 6. Frame map

### Management (page 1:2)
Desktop: Overview [12:161](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=12-161) · Filter menu [12:885](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=12-885) · Event analytics + Disco [12:1082](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=12-1082) · Campaign review [13:1829](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=13-1829) · Campaign sent
[13:2391](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=13-2391) · Fans & loyalty [13:2955](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=13-2955) · News [14:2209](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=14-2209) · News detail [14:2991](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=14-2991) · Roster [14:3694](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=14-3694) · All channels [25:4111](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=25-4111) ·
Releases [25:4701](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=25-4701) · Spotify song [25:5311](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=25-5311) · Apple Music song [26:4775](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=26-4775) · YouTube video [26:5033](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=26-5033) · Song all channels [26:5303](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=26-5303) ·
Action templates [26:5733](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=26-5733) · Roster new signing onboarding [46:5840](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=46-5840).
Phone: Overview [15:2938](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=15-2938) · Filter sheet [15:3190](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=15-3190) / Period [15:3330](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=15-3330) · Event analytics [15:3467](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=15-3467) · Disco suggestions [15:3703](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=15-3703) ·
Campaign review [16:3524](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=16-3524) · Campaign results [16:3739](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=16-3739) · News [16:3958](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=16-3958) · News detail [16:4233](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=16-4233) · Fans & loyalty [16:4296](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=16-4296) · All
channels [27:5053](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=27-5053) · Releases [27:5233](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=27-5233) · Spotify songs [27:5538](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=27-5538) · Spotify song [27:5688](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=27-5688) · YouTube [27:5769](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=27-5769) · Apple Music song
[28:5491](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=28-5491) · Song all channels [28:5568](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=28-5568) · Disco release sheet [28:5786](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=28-5786) · Action templates [28:6021](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=28-6021) · Template editor [28:6093](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=28-6093) ·
Roster new signing [46:6084](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=46-6084).
No frame: Events list, Campaigns list, Login, Add event modal, Footage tab — build from the same components.

### Talent scout (page 1:4)
Desktop: Discover [34:164](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=34-164) · Filters open [42:1962](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=42-1962) · Profile [34:484](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=34-484) · Stage menu [41:1714](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=41-1714) · Compare [34:743](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=34-743) · Compare add
[42:2225](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=42-2225) · Watchlist + Disco [35:409](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=35-409) · Pipeline [35:968](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=35-968) · Card drawer [35:1156](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=35-1156) · Spike logged [41:1858](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=41-1858) · Log outreach
[41:2119](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=41-2119) · Add artist [42:2376](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=42-2376) · Sign confirm [35:1407](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=35-1407) · Signed [35:1652](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=35-1652).
Phone: Discover [37:1148](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=37-1148) · Filter sheet [45:2337](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=45-2337) · Profile [37:1285](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=37-1285) · Stage sheet [45:2235](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=45-2235) · Contact methods sheet [37:1377](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=37-1377) ·
Compare [37:1449](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=37-1449) · Compare add [45:2466](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=45-2466) · Watchlist [37:1576](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=37-1576) · Disco spike [38:1477](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=38-1477) · Pipeline [38:1755](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=38-1755) · Card sheet [38:1850](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=38-1850) ·
Spike logged [45:2138](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=45-2138) · Log outreach [45:2292](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=45-2292) · Sign confirm [38:1954](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=38-1954) · Signed [38:2019](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=38-2019).

### Artist app (page 1:3)
Desktop: Home [49:164](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=49-164) · Calendar + show [49:411](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=49-411) · Performance [49:627](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=49-627) · Song [50:412](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=50-412) · News [50:592](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=50-592) · Footage [50:792](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=50-792) ·
Onboarding [51:615](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=51-615) / [51:668](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=51-668) / [51:742](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=51-742) / [51:834](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=51-834) · Home first day [51:904](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=51-904).
Phone: Home [52:615](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=52-615) · Calendar [52:717](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=52-717) · Show [52:818](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=52-818) · Stats [52:892](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=52-892) · Song [52:1018](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=52-1018) · News [53:778](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-778) · News detail [53:887](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-887) ·
Footage [53:940](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-940) · Clip preview [53:1031](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-1031) · Onboarding [53:1063](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-1063) / [53:1100](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-1100) / [53:1139](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-1139) / [53:1194](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-1194) · Home first day [53:1244](https://www.figma.com/design/q5NSPW7pb6TapWqcVGnpG1/Label-apps?node-id=53-1244).

### Fan app (file KT5ZqdE6NiT0dLuYdBf4eh, page "Fan app flows", phone frames)
Welcome 9:3 · Sign up [9:16](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=9-16) · Verify code [9:55](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=9-55) · Log in [9:79](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=9-79) · Forgot password [9:110](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=9-110) · Profile setup [9:132](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=9-132) · Follow
artists [9:158](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=9-158) · Notifications permission [9:198](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=9-198) · Photo opt-in [9:232](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=9-232) · Home [10:95](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=10-95) · Event detail [10:188](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=10-188) · Choose
tickets [10:230](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=10-230) · Add-ons [10:291](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=10-291) · Checkout [10:332](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=10-332) · Order confirmed [10:376](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=10-376) · My tickets [11:186](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=11-186) · Ticket QR [11:255](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=11-255) ·
Transfer [11:529](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=11-529) · Ticket received [11:559](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=11-559) · Resell [11:582](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=11-582) · Calendar [12:303](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=12-303) · Artist profile [12:393](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=12-393) · City alerts
[12:448](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=12-448) · Presale [12:516](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=12-516) · Live mode [12:555](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=12-555) · Merch pickup [12:637](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=12-637) · All moments [14:459](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=14-459) · Moment player [14:536](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=14-536) · Share
clip editor [14:566](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=14-566) · Clip shared [14:598](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=14-598) · Profile [15:521](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=15-521) · Loyalty [15:610](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=15-610) · Notifications inbox [15:677](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=15-677) · Privacy & face
data [15:744](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=15-744) · Checkout payment options [30:617](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=30-617) · Add card [30:686](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=30-686) · Apple Pay sheet [30:729](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=30-729) · Processing payment [30:769](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=30-769) ·
Payment confirmed [30:778](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=30-778) · Ticket extras [31:654](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=31-654) · Add-on detail [31:705](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=31-705) · Add-on checkout [31:754](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=31-754) · Add-on confirmed [31:800](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=31-800).
No frame for the offer card/claim sheet: build them from the Presale ([12:516](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=12-516)) and Add-ons ([10:291](https://www.figma.com/design/KT5ZqdE6NiT0dLuYdBf4eh/Fan-app?node-id=10-291)) patterns.
Fan web on desktop: same screens in a centred 720 px column with the left nav from §5.
