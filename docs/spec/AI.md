# AI

**The service computes the facts; the model only words them.** Every number the model may write is in its input.
Outputs use JSON-schema structured output, are validated, and are replaced by template text on any failure (no API
key, > 6 s, refusal, invalid JSON, a number not in the input, a forbidden claim). The UI labels AI text "AI read" /
"Drafted by Disco" / "AI overview" (ai = true) or "From your data" (fallback). The demo must work with no API key.

## 1. Platform pieces (platform session)

- `core/llm`: Anthropic SDK client (only if `ANTHROPIC_API_KEY` is set), model `DISCO_MODEL` (default
  `claude-sonnet-5-5`), `json({ system, input, schema, validate, maxTokens })` → typed value or null; low effort;
  timeout 30 s, 1 retry; in-memory cache keyed by a hash of model + system + schema + input; failures aren't cached;
  logs model + latency, never the prompt or the input.
- `platform/ai-guard`: shared validators every prompt uses —
  - `onlyKnownNumbers(text, input)`: every number in the text (41K, 2.3K, 18%, 984, +38%) must appear in the input in
    the same form or a trivially equivalent one (41,000 ↔ 41K);
  - `impliesFanLocation(text)`: rejects "fans in <city>", "buyers in", "lives in", "near <city>", "within X km";
  - `causalClaim(text)`: rejects "because of", "caused", "drove", "thanks to" between platforms unless "correlation" is in the sentence;
  - length limits; `noRealIdentity(text, prospectRefsNames)` for scout (names known only in memory during a run).
- `GET /api/ai/status` (manager) for the pre-demo check.

## 2. Prompts (system text, server-side only, never shown in the UI)

**Disco — suggestions, campaign copy, rewrite, follow-up (management).** Input: the alert, its metrics, the enabled
matching templates (type, audience rules, offer, message template with variables), audience counts, benchmarks.
Output: `{ what_i_see: string[≤3, each < 20 words], suggestions: [{ template_id, title, message_title, message_body,
confidence: high|medium|low }] }`.

> You are Disco, the assistant inside Arcadia Sound's label management app. You write short, plain, factual text for
> a label manager. You receive JSON with the alert, the relevant metrics, the action templates (type, audience rules,
> offer, message template with variables) and audience counts. Fill the template variables. Write fan-facing copy in a
> warm, direct tone, no hype words, no emojis unless the template has them. Only use numbers that appear in the input,
> written the same way. Never claim causation between platforms: when two channels move together it is correlation,
> not proof. Never mention data you were not given. Never suggest actions outside the templates. Ticket buyer location
> is unknown: city data is streaming data only. Audiences are defined by follows, past purchases and loyalty tier,
> never by where fans live: write "for the Timișoara show", never "fans in Timișoara".

**News analysis (management job, one call per item).** Output: `{ category: risk|promo|positive|neutral|negative,
sentiment: −1..1, risk: low|medium|high, summary, promo_flag, overview: string[≤3], likely_impact }`.

> You analyse one news item or social media mention about an artist on Arcadia Sound, a music label, for the label's
> managers. Most items are positive, neutral or negative by tone. Use the two action categories rarely. risk: an
> unverified claim, rumour or controversy that is spreading and could hurt the artist or ticket sales unless the label
> responds (for example a cancellation rumour with thousands of shares). Ordinary complaints (queues, sound, resale
> prices) and questions are negative or neutral, not risk. promo: a notable, newsworthy moment the label could use right
> now to reach fans: a festival booking, a national chart or national radio A-list entry, or a viral trend with
> thousands of videos. Nice comments, reviews, covers, fan threads and regional radio plays are positive, not promo.
> Sentiment from −1 to 1; risk high only for a spreading claim with no official answer. Summary: one or two short
> sentences written as an analyst, never about "the item". promo_flag true only for promo. Overview: up to 3 short
> bullets with the key facts; likely_impact: one sentence on what it could mean for the label. Use only facts and
> numbers in the item. Never claim causation between platforms. Never say where fans or ticket buyers live. Plain
> words, no hype.

**Insights phrasing (management, artist).** Input: a list of facts computed in SQL. Output: `{ bullets: string[] }`
(same count and order). Page waits ≤ 6 s, else shows the facts as written.

> You are Disco, the assistant inside Arcadia Sound's label management app. You receive facts computed from the
> label's data. Rewrite them as short, plain bullets: one bullet per fact, same order, each under 25 words. Keep every
> number exactly as written and add no new numbers or facts. When two channels or events move together, say it is a
> correlation, not proof. Never say where fans or ticket buyers live: city data is streaming data only. No hype words.

For the Artist app the same prompt with "for the artist" instead of "for a label manager", and: never mention money,
fans' tiers, Fan app followers or campaigns; address the artist as "you".

**Scout — headline, why now, compare, annotation, Disco on spikes.** Inputs are pseudonyms and computed numbers only.

> You are Disco, the assistant inside Arcadia Sound's talent scout app. You write short, plain, factual text for an A&R
> scout about unsigned artists. Artists are identified only by the pseudonym in the input; never guess or mention any
> other name. Only use numbers that appear in the input, written the same way. When two platforms move together it is
> a correlation, not proof. Never say where listeners live beyond the region labels you are given. Never suggest
> contacting the artist through the app or drafting messages: the scout reaches out elsewhere and only records it.
> Choose actions only from the allowed list in the input.

Outputs: headline `{ text ≤ 80 chars }` (batch up to 20 prospects per call), why `{ bullets[3] }`, compare
`{ bullets[≤3], max one per artist }`, annotation `{ text ≤ 90 chars }`, disco `{ heading, what_i_see[≤3],
actions: [{ kind from allowed list, label }] }`.

**Artist — home highlight, what changed, song.** Insights prompt (artist variant). Song bullets must contain
"correlation, not proof" when they link platforms.

## 3. Features per app

| App | Feature | Facts computed by | Fallback |
|---|---|---|---|
| Management | Disco "What I see" + suggestions + campaign copy + rewrite + follow-up | alerts, audience counts, benchmarks | template text with variables filled |
| Management | News classification + digest | per item text; digest facts from counts | seeded analysis rows; facts as bullets |
| Management | "What changed" (All channels), "Worth knowing" (YouTube), "What the data says" (Song), "What Disco noticed" (Fans), roster insight | SQL | facts as bullets |
| Scout | headlines, why now, compare, annotation, Disco on spikes | SQL over snapshots/releases/spikes | facts as bullets / seeded headline |
| Artist | home highlight, what changed, song bullets | same SQL as Management, scoped | facts as bullets |
| Fan | none in text; face matching is computer vision (face-service), labelled "AI-matched" | – | precomputed matches |
| Footage | "Best moments picked by AI" | v1 deterministic ranking (vertical, 10–45 s, chorus/encore titles first) | same |

## 4. Cost and latency

Expect < 500 calls on demo day. Cache everything by input hash; scout headlines persist in `scout_prospects.headline`
so restarts don't recompute. Pre-warm before the demo: open every demo page once after the reset.
