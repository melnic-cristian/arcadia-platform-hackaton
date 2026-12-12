# Product

## 1. The idea in one paragraph

**Arcadia Sound** is a fictional Romanian/Moldovan record label. We build its whole operating system: a **Fan app**
where fans buy tickets, get offers and find themselves in show footage; a **Management app** where the label manager
watches ticket sales and streaming, and an AI assistant (**Disco**) turns problems into Fan app campaigns that a human
reviews and sends; a **Talent scout app** that ranks unsigned artists by momentum from real platform data and walks a
signing to the finish; and an **Artist app** where a signed artist sees their shows, numbers, news and clips. One API,
one database, and every app reacts to the others within seconds.

## 2. Cast

| Who | App | Persona in the demo |
|---|---|---|
| Label manager | Management | **Andrei P.**, "Label manager" |
| A&R scout | Talent scout | **Radu T.**, "A&R scout" |
| Established artist | Artist | **Mira Vale** (indie pop, București) |
| New signing | Artist | **Lumen Drift** (indie electronic, Chișinău), signed live in the demo |
| Fan | Fan | **Andrei Popescu** in the Figma; on stage a demo fan account (Silver, follows Mira Vale) |

Roster artists: **Mira Vale** (Indie pop), **KOSTA** (Electronic / club), **SILVA** (Alt-folk), **The Northline**
(Indie rock). The Figma also shows "Vesper" and "Dora Lin"; they are not in the roster. Leave them out.

## 3. The story the data tells (on Sat 12 Dec 2026)

- **Mira Vale · Iași** (Sala Polivalentă, 14 Mar 2027, 2,400 capacity): 984 sold (41%), only 62% of the usual pace.
  Iași is her #2 streaming city (18%, 41K listeners). → Disco suggests the after-party bundle to 3,120 fans.
- **KOSTA · Timișoara** (Sala Capitol, 7 Feb 2027, 1,800): 22% sold 8 weeks out, usual is 51%. At risk. Reddit thread:
  fans didn't know about the date.
- **The Northline · Cluj** (BT Arena, 13 Dec 2026, 4,000): 96% sold.
- **Club Volta** (KOSTA, released 14 Nov 2026): 2.41M plays in its first 28 days, +38% vs his previous single; 1.31M
  Spotify streams, 9.4% save rate; its YouTube Short has 2.04M views. Not announced in the Fan app; 9,420 fans follow
  KOSTA. → Disco suggests the release push.
- **SILVA**: an unsourced TikTok rumour that the winter show will be cancelled (Risk, 2.3K shares). → Push an update
  or watch the story.
- **Mira Vale** confirmed for Dunărea Sound Festival 2027 (Promo).
- **Fans**: 48,200 Fan app users. Tiers by points: Gold ≥ 500 (1,940), Silver ≥ 200 (8,680), Fan (37,580).
- **Scout**: Lumen Drift is in Negotiating after a call on 9 Dec; Ilinca Sava's YouTube subscribers jumped +4,100
  overnight after a live clip spread.

## 4. Realism rules

See the root `CLAUDE.md`. They are product rules, not styling: every screen and every AI text must respect them.

## 5. Demo script (6–7 minutes, laptop + two phones)

Before each run: Management → Campaigns → **Reset demo** (resets every app to the seeded story).

1. **Scout (laptop, 1.5 min)**: Discover → Lumen Drift profile (score, "Very likely unsigned", why now, data
   provenance) → Watchlist: Ilinca's spike → Ask Disco → "Log the spike on her pipeline card" → Pipeline → Lumen
   Drift → **Mark as signed**. The Signed page shows the Artist app invite with a QR code.
2. **Management (laptop, 1 min)**: the "New signing from Talent scout: Lumen Drift · 2 of 6" banner is already there.
3. **Artist (phone A, 1.5 min)**: scan the QR → accept invite → profile → connect platforms → first-day home. On the
   laptop, Management's onboarding steps tick by themselves.
4. **Management (laptop, 1.5 min)**: Create Fan app page + Add event for Lumen Drift → phone A's calendar shows the show.
   Then Mira Vale · Iași → Disco → Prepare the bundle → review → **Send**. Results start filling in live.
5. **Fan (phone B, 1 min)**: inbox badge appears → open the offer → Claim 2 tickets → on the laptop the campaign
   results and event sales go up by 2. Then the footage finder: a teammate's selfie → their clips from the showcase.
6. **Artist (laptop, 30 s)**: as Mira Vale: performance, the Iași show-day plan, footage.

## 6. What "done" means for the event

The demo path above works on production, on the phones, three times in a row after a reset, with the venue Wi‑Fi.
Everything else is bonus.
