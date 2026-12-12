// Shared validators every prompt's output goes through (AI.md §1).

const NUMBER = /[+\-−]?\d[\d.,]*\s?(?:K|M|%)?/g;

function normalise(token: string): number | null {
  let t = token.trim().replace('−', '-').replace(/^\+/, '');
  let mult = 1;
  if (/K$/i.test(t)) mult = 1e3;
  else if (/M$/.test(t)) mult = 1e6;
  t = t.replace(/[KM%]$/i, '').trim().replace(/[.,]$/, '');
  // "41,000" → 41000 ; "2.41" stays ; "9,4" is not used in our copy
  t = t.replace(/,(?=\d{3}\b)/g, '');
  const n = Number(t);
  return Number.isFinite(n) ? Math.abs(n) * mult : null;
}

function collect(value: unknown, out: Set<number>): void {
  if (typeof value === 'number') out.add(Math.abs(value));
  else if (typeof value === 'string') {
    for (const m of value.match(NUMBER) ?? []) {
      const n = normalise(m);
      if (n != null) out.add(n);
    }
  } else if (Array.isArray(value)) value.forEach((v) => collect(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collect(v, out));
}

/** Every number in the text must appear in the input, in the same or a trivially equivalent form (41,000 ↔ 41K). */
export function onlyKnownNumbers(text: string, input: unknown): boolean {
  const known = new Set<number>();
  collect(input, known);
  for (const m of text.match(NUMBER) ?? []) {
    const n = normalise(m);
    if (n == null) continue;
    let ok = false;
    for (const k of known) {
      if (k === n) ok = true;
      // 41,040 in the input may be written 41K; 2,410,000 as 2.41M
      else if (n >= 1000 && Math.abs(k - n) / n < 0.006) ok = true;
      if (ok) break;
    }
    if (!ok) return false;
  }
  return true;
}

const LOCATION = /\b(fans|buyers|ticket buyers|ticket holders)\s+(in|from|near|around)\s+[A-ZȘȚĂÂÎ]|\b(lives?|living|based)\s+in\b|\bnear\s+[A-ZȘȚĂÂÎ]|\bwithin\s+\d+\s?km\b/;
/** Rejects any wording that says where fans or buyers are (we never know). */
export function impliesFanLocation(text: string): boolean {
  return LOCATION.test(text);
}

const CAUSAL = /\b(because of|caused|drove|driven by|thanks to|led to|as a result of)\b/i;
/** Rejects causal claims unless the same sentence says it is a correlation. */
export function causalClaim(text: string): boolean {
  return text.split(/(?<=[.!?])\s+/).some((s) => CAUSAL.test(s) && !/correlation/i.test(s));
}

/** Scout only: none of the real names known in memory during a provider run may appear. */
export function noRealIdentity(text: string, realNames: string[]): boolean {
  const lower = text.toLowerCase();
  return !realNames.some((n) => n.length >= 3 && lower.includes(n.toLowerCase()));
}

const ARTIST_FORBIDDEN = /\b(lei|revenue|income|gold|silver|tier|followers? in the fan app|fan app followers|campaign)\b/i;
/** Artist app: no money, tiers, Fan app followers or campaigns. */
export function artistSafe(text: string): boolean {
  return !ARTIST_FORBIDDEN.test(text);
}

export interface GuardOptions {
  maxWords?: number;
  maxChars?: number;
  artist?: boolean;
  realNames?: string[];
}

/** The standard check for one piece of AI text against the facts it was given. */
export function textOk(text: string, input: unknown, opts: GuardOptions = {}): boolean {
  if (!text || !text.trim()) return false;
  if (opts.maxChars && text.length > opts.maxChars) return false;
  if (opts.maxWords && text.trim().split(/\s+/).length > opts.maxWords) return false;
  if (!onlyKnownNumbers(text, input)) return false;
  if (impliesFanLocation(text)) return false;
  if (causalClaim(text)) return false;
  if (opts.artist && !artistSafe(text)) return false;
  if (opts.realNames && !noRealIdentity(text, opts.realNames)) return false;
  return true;
}

export function allOk(texts: string[], input: unknown, opts: GuardOptions = {}): boolean {
  return texts.every((t) => textOk(t, input, opts));
}
