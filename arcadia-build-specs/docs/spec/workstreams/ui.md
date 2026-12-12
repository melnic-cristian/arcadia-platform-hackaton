# Workstream: ui (`packages/ui`) — then design QA for all apps

Every app is built from your components. If the components match Figma, the apps match Figma. Speed matters most in
the first two hours: the primitives unblock everyone.

Read: root `CLAUDE.md`, `docs/spec/DESIGN.md` (all), `ARCHITECTURE.md` §4, `BUILD-PLAN.md`.
Figma: Shared modules page `0:1` (components 2:17 … 48:164) and variables collection "Label tokens".

## 1. Rules

- React Native components that run unchanged on iOS, Android and web (react-native-web). Charts with react-native-svg.
  No DOM-only or native-only APIs without a platform fallback.
- Props in, no data fetching. Every component accepts `style`/`testID`. Text uses the type styles only.
- Tokens exported as `tokens` (colors, spacing, radius, type) — the single place colours and fonts are defined.
- Each component has a story in the gallery route (`apps/management/src/screens/UiGallery.tsx`, route `/_ui`, created by you, hidden in nav) with
  every variant; the gallery is how other sessions find components.
- Accessibility: roles and labels on Pressables, 44 px touch targets on phones, contrast as in Figma.

## 2. Order of work

**H0–H2 (unblocks everyone):** tokens + fonts + type (`Text variant="H1|KPI|Body|Caption|Overline…"`), Button
(primary lime / secondary / ghost / danger; sizes; loading), IconButton, Card, Divider, Input, Select, Toggle,
Checkbox, Chip (removable), Badge/StatusBadge, AiTag, Avatar (initials), KpiTile, ProgressBar, Skeleton, EmptyState,
ErrorState (with retry), Toast, **AppShell** (desktop sidebar 232 px with logo, nav items, "Soon" pill, user chip;
phone top bar + bottom tabs; breakpoints phone < 768 ≤ tablet < 1024 ≤ desktop), PageHeader (title, subtitle,
"· Demo data" chip, right-side actions).

**H2–H9:** TrendChart (line/area; main series accent; compare series dashed `chart/compare`; forecast dashed accent;
x labels; annotation line under the chart; tooltip on hover/press), BarChart (stacked weekly by channel: Spotify
accent, YouTube purple/text, Apple Music good, legend), HBar (share bars with value labels), Sparkline, ScoreRing
(0–100), DonutShare, Table (sortable header, right-aligned numbers, row press; stacked cards on phone), Tabs/Segmented,
Sheet (bottom sheet phone / right panel desktop, 380 px), Modal, FilterButton + FilterPanel (desktop dropdown with
submenus Period/Artist/Event, search, multi-select, applied chips) + FilterSheet (phone drill-down), ViewSwitcher,
EventRow (v2), ArtistCard, NewsItem, NewsAlert, AiSentiment, MediaRow, ProspectRow, PipelineCard (draggable is not
needed — stage changes via menu), ClipCard, DiscoMascot (SVG), AiAssistantButton (floating, count badge), DiscoPanel
(header, "What I see" bullets with AiTag, suggestion cards with title/type/template/audience/impact/confidence and
"Prepare" button, footer text), FanAppPreview (phone frame showing an inbox item or offer card), QR (react-native-svg
QR from a string), Stepper (onboarding 1–4), Timeline (day plan rows), StatRow (label · value · sub).

**H9+ design QA:** for each app, compare P0 screens (web desktop, web phone width, a real phone) with the saved Figma
PNGs in `docs/design/<app>/`; file a short issue list per app in `docs/notes/qa-<app>.md` (what, where, expected).
Fix shared-component issues yourself; app-level issues go to the owner.

## 3. Acceptance

- Gallery shows every component and variant on web and on a phone.
- A screen built only from your components, compared to its Figma PNG at 1440 and 390 widths, differs only in data.
- No hex colour or font name appears in any `apps/*` file (grep).
