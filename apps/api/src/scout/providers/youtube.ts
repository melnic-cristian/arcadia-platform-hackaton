import { config } from '../../core/config';
import { getJson, Provider, Ref } from './types';

// YouTube Data API v3. channels.list, playlistItems.list and videos.list cost 1 unit each; search is never used.
const API = 'https://www.googleapis.com/youtube/v3';
const key = () => config().YOUTUBE_API_KEY;
const get = (path: string) => getJson('youtube', `${API}${path}&key=${key()}`);
const parse = (url: string): { id?: string; handle?: string } | null => {
  const id = url.match(/youtube\.com\/channel\/(UC[\w-]{20,})/i)?.[1];
  if (id) return { id };
  const handle = url.match(/youtube\.com\/@([\w.-]+)/i)?.[1];
  return handle ? { handle } : null;
};

export const youtube: Provider = {
  id: 'youtube', label: 'YouTube', metrics: ['youtube_subscribers', 'youtube_views', 'likes_per_view'], rate: 5,
  enabled: () => Boolean(key()),
  handles: (url) => parse(url) != null,

  async resolveUrl(url) {
    const p = parse(url);
    if (!p) return null;
    const res = await get(`/channels?part=snippet&${p.id ? `id=${p.id}` : `forHandle=${encodeURIComponent(p.handle!)}`}`);
    const c = res.items?.[0];
    if (!c) return null;
    return { ref: { provider: 'youtube', externalId: c.id }, realName: String(c.snippet?.title ?? ''), country: c.snippet?.country, genres: [], kind: 'unknown' };
  },

  async snapshot(ref: Ref) {
    const res = await get(`/channels?part=statistics,contentDetails&id=${ref.externalId}`);
    const c = res.items?.[0];
    if (!c) return [];
    const out = [];
    if (!c.statistics?.hiddenSubscriberCount && c.statistics?.subscriberCount != null) out.push({ metric: 'youtube_subscribers', value: Number(c.statistics.subscriberCount) });
    if (c.statistics?.viewCount != null) out.push({ metric: 'youtube_views', value: Number(c.statistics.viewCount) });
    // Likes per view over the ten newest uploads.
    const uploads = c.contentDetails?.relatedPlaylists?.uploads;
    if (uploads) {
      const items = await get(`/playlistItems?part=contentDetails&maxResults=10&playlistId=${uploads}`).catch(() => null);
      const ids = (items?.items ?? []).map((i: any) => i.contentDetails?.videoId).filter(Boolean);
      if (ids.length) {
        const vids = await get(`/videos?part=statistics&id=${ids.join(',')}`).catch(() => null);
        let likes = 0;
        let views = 0;
        for (const v of vids?.items ?? []) {
          if (v.statistics?.likeCount == null) continue;
          likes += Number(v.statistics.likeCount);
          views += Number(v.statistics.viewCount ?? 0);
        }
        if (views > 0) out.push({ metric: 'likes_per_view', value: Math.round((likes / views) * 1000) / 10 });
      }
    }
    return out;
  },
};
