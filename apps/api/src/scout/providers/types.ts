import type { ArtistKind } from '../pseudonym';

/** A real artist on one provider. Lives in scout_provider_refs and in memory during a run, nowhere else. */
export interface Ref { provider: string; externalId: string; url?: string }
/** `realName` is for matching across providers during a run. It is never stored, logged or sent to a model. */
export interface Candidate { ref: Ref; realName: string; country?: string; genres: string[]; kind: ArtistKind }
export interface MetricValue { metric: string; value: number }
export interface ReleaseInfo { externalId: string; releasedOn: string; kind: string; tracks: number; plays?: number; label: 'self' | 'distributor' | 'label' | 'unknown'; distributor?: string }

export interface Provider {
  id: string;
  label: string;
  metrics: string[];
  /** Requests per second this provider allows us. */
  rate: number;
  enabled(): boolean;
  discover?(markets: string[], limit: number): Promise<Candidate[]>;
  resolveUrl?(url: string): Promise<Candidate | null>;
  handles?(url: string): boolean;
  snapshot(ref: Ref): Promise<MetricValue[]>;
  releases?(ref: Ref): Promise<ReleaseInfo[]>;
}

export const DISTRIBUTORS = ['DistroKid', 'TuneCore', 'Amuse', 'CD Baby', 'Ditto', 'UnitedMasters', 'Spinnup', 'RouteNote', 'Soundrop', 'Symphonic', 'ONErpm', 'AWAL', 'Believe', 'Too Lost', 'Level'];

/** An error that is safe to store and show: status only, never a URL or a name. */
export class ProviderError extends Error {
  constructor(provider: string, status: number | string) {
    super(`${provider} request failed (${status})`);
  }
}

// One request at a time per provider, spaced to stay under its limit (Deezer 50 per 5 s, MusicBrainz 1 per s).
const GAP_MS: Record<string, number> = { deezer: 140, youtube: 120, lastfm: 260, musicbrainz: 1100 };
const next = new Map<string, Promise<void>>();
function gate(provider: string): Promise<void> {
  const prev = next.get(provider) ?? Promise.resolve();
  const mine = prev.then(() => new Promise<void>((r) => setTimeout(r, GAP_MS[provider] ?? 200)));
  next.set(provider, mine);
  return prev;
}

export async function getJson(provider: string, url: string, headers: Record<string, string> = {}): Promise<any> {
  await gate(provider);
  let res: Response;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new ProviderError(provider, 'network');
  }
  if (!res.ok) throw new ProviderError(provider, `HTTP ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new ProviderError(provider, 'bad response');
  }
}

const GENRES: [RegExp, string][] = [
  [/hip.?hop|rap|trap/i, 'Hip-hop'], [/r&b|rnb|soul|funk/i, 'R&B'], [/electropop|synth.?pop/i, 'Electropop'], [/indie.*(electro|tronic)|chillwave/i, 'Indie electronic'],
  [/electro|dance|house|techno|edm|club/i, 'Electronic'], [/indie pop|dream pop/i, 'Indie pop'], [/indie|shoegaze|post.?punk/i, 'Indie rock'], [/alternativ/i, 'Alt rock'],
  [/folk|acoustic|singer.?songwriter|world/i, 'Folk'], [/metal|punk|hard rock/i, 'Rock'], [/rock/i, 'Rock'], [/jazz|blues/i, 'Jazz'], [/pop/i, 'Pop'],
];
/** Provider genre or tag text → one of our genre labels. */
export function mapGenre(names: string[]): string | null {
  for (const name of names) for (const [re, label] of GENRES) if (re.test(name)) return label;
  return null;
}
