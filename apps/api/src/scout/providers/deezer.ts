import { db } from '../../core/db';
import { Candidate, DISTRIBUTORS, getJson, Provider, Ref, ReleaseInfo } from './types';

// Deezer public API: no key. Fan counts, release lists, label text for the unsigned check.
const API = 'https://api.deezer.com';
const QUERIES: Record<string, string[]> = {
  RO: ['muzica romaneasca noua', 'romanian indie', 'indie romania', 'romania underground', 'trap romania', 'pop romanesc nou'],
  MD: ['muzica moldova', 'moldova indie', 'chisinau'],
};
/** "Emerging": enough of an audience to measure, small enough to be unsigned. */
const MIN_FANS = 300;
const MAX_FANS = 60_000;
const get = (path: string) => getJson('deezer', `${API}${path}`);
const idFrom = (url: string): string | null => url.match(/deezer\.com\/(?:[a-z]{2}\/)?artist\/(\d+)/i)?.[1] ?? null;

/** Already in the pool: no need to ask Deezer about this id again. */
const known = async (id: string): Promise<boolean> => Boolean(await db.one(`select 1 from scout_provider_refs where provider = 'deezer' and external_id = $1`, [id]));

let genreNames: Map<number, string> | null = null;
async function genres(): Promise<Map<number, string>> {
  if (!genreNames) {
    const g = await get('/genre');
    genreNames = new Map((g.data ?? []).map((x: any) => [x.id, x.name]));
  }
  return genreNames;
}

async function candidate(id: string, country?: string): Promise<(Candidate & { fans: number }) | null> {
  const a = await get(`/artist/${id}`);
  if (!a?.id || a.error) return null;
  return { ref: { provider: 'deezer', externalId: String(a.id) }, realName: String(a.name ?? ''), country, genres: [], kind: 'unknown', fans: Number(a.nb_fan ?? 0) };
}

export const deezer: Provider = {
  id: 'deezer', label: 'Deezer', metrics: ['deezer_fans'], rate: 6,
  enabled: () => true,
  handles: (url) => idFrom(url) != null,

  async resolveUrl(url) {
    const id = idFrom(url);
    return id ? candidate(id) : null;
  },

  /** Pool building: artists on public playlists for each market, kept when their audience is in the emerging range. */
  async discover(markets, limit) {
    const seen = new Set<string>();
    const out: Candidate[] = [];
    for (const market of markets) {
      for (const query of QUERIES[market] ?? []) {
        if (out.length >= limit) return out;
        const lists = await get(`/search/playlist?q=${encodeURIComponent(query)}&limit=4`).catch(() => ({ data: [] }));
        for (const list of lists.data ?? []) {
          const tracks = await get(`/playlist/${list.id}/tracks?limit=60`).catch(() => ({ data: [] }));
          for (const t of tracks.data ?? []) {
            const id = t?.artist?.id ? String(t.artist.id) : null;
            if (!id || seen.has(id)) continue;
            seen.add(id);
            if (await known(id)) continue;
            const c = await candidate(id, market).catch(() => null);
            if (!c || c.fans < MIN_FANS || c.fans > MAX_FANS) continue;
            out.push(c);
            if (out.length >= limit) return out;
          }
        }
      }
    }
    return out;
  },

  async snapshot(ref: Ref) {
    const a = await get(`/artist/${ref.externalId}`);
    if (a?.error || a?.nb_fan == null) return [];
    return [{ metric: 'deezer_fans', value: Number(a.nb_fan) }];
  },

  async releases(ref: Ref): Promise<ReleaseInfo[]> {
    const [artist, albums] = await Promise.all([get(`/artist/${ref.externalId}`), get(`/artist/${ref.externalId}/albums?limit=20`)]);
    const own = String(artist?.name ?? '').toLowerCase();
    const names = await genres().catch(() => new Map<number, string>());
    const list = ((albums.data ?? []) as any[]).filter((a) => a.release_date && a.release_date !== '0000-00-00').sort((a, b) => String(b.release_date).localeCompare(String(a.release_date))).slice(0, 8);
    const out: (ReleaseInfo & { genre?: string })[] = [];
    for (const [i, a] of list.entries()) {
      let label: ReleaseInfo['label'] = 'unknown';
      let distributor: string | undefined;
      let tracks = 1;
      // The label line is read for the newest releases only, compared, and dropped: it is never stored.
      if (i < 4) {
        const full = await get(`/album/${a.id}`).catch(() => null);
        const text = String(full?.label ?? '').trim().toLowerCase();
        tracks = Number(full?.nb_tracks ?? 1);
        distributor = DISTRIBUTORS.find((d) => text.includes(d.toLowerCase()));
        label = !text ? 'unknown' : distributor ? 'distributor' : own && (text === own || text.includes(own) || own.includes(text)) ? 'self' : 'label';
      }
      out.push({
        externalId: String(a.id), releasedOn: String(a.release_date), kind: a.record_type === 'album' ? 'album' : a.record_type === 'ep' ? 'ep' : 'single', tracks, label, distributor,
        genre: names.get(Number(a.genre_id)),
      });
    }
    return out;
  },
};
