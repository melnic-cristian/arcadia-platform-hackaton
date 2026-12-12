import { NotFoundException } from '@nestjs/common';
import { demoNow } from '../core/clock';
import { db } from '../core/db';
import { artist, management } from '../contracts';
import { newsDetail, newsItems } from '../management/news';

// The artist's own stories, read-only. No risk score, no actions, nothing about campaigns.
const FOOTER = 'News is read-only here. Your manager handles replies and announcements.';
const LABEL = { promo: 'Promo opportunity', positive: 'Positive', neutral: 'Neutral', heads_up: 'Heads-up' } as const;
const toneOf = (category: string): keyof typeof LABEL => (category === 'promo' ? 'promo' : category === 'positive' ? 'positive' : category === 'risk' || category === 'negative' ? 'heads_up' : 'neutral');

function age(at: string): string {
  const h = Math.max(0, Math.round((demoNow().getTime() - new Date(at).getTime()) / 3_600_000));
  return h < 1 ? 'Just now' : h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}
function toItem(n: management.NewsItem): artist.ArtistNewsItem {
  const category = toneOf(n.category);
  return {
    id: n.id, category, categoryLabel: LABEL[category], sourceType: n.sourceType, source: n.source, ageLabel: age(n.publishedAt), publishedAt: n.publishedAt,
    headline: n.headline, aiSummary: n.summary, reachLabel: n.stat || null,
  };
}

export async function list(artistId: string, tone: string): Promise<artist.ArtistNews> {
  const all = (await newsItems({ artistIds: [artistId], sinceDays: 30 })).map(toItem);
  const weekAgo = demoNow().getTime() - 7 * 86_400_000;
  const counts: Record<string, number> = { all: all.length, positive: 0, promo: 0, neutral: 0, heads_up: 0 };
  for (const i of all) counts[i.category]++;
  return { weekCount: all.filter((i) => new Date(i.publishedAt).getTime() > weekAgo).length, counts, items: tone === 'all' ? all : all.filter((i) => i.category === tone), footer: FOOTER };
}

export async function detail(artistId: string, id: string): Promise<artist.ArtistNewsDetail> {
  const own = await db.one<{ published_at: Date }>(`select published_at from news_items where id = $1 and artist_id = $2 and published_at <= $3::timestamptz`, [id, artistId, demoNow().toISOString()]);
  if (!own) throw new NotFoundException('Story not found');
  const d = await newsDetail(id);
  const others = await db.query<{ source: string }>(
    `select distinct source from news_items where artist_id = $1 and id <> $2 and source <> $4 and published_at between $3::timestamptz - interval '2 days' and least($3::timestamptz + interval '2 days', $5::timestamptz) limit 5`,
    [artistId, id, own.published_at.toISOString(), d.item.source, demoNow().toISOString()]);
  const s = d.item.sentiment;
  return {
    ...toItem(d.item), excerpt: (d.item.body ?? '').slice(0, 600), originalUrl: d.item.url ?? null,
    overview: { bullets: (d.analysis.overview ?? []) as string[], ai: d.analysis.aiAnalysed, label: d.analysis.aiAnalysed ? 'AI read' : 'From your data' },
    reach: d.item.reach ?? null, sentiment: { value: s, label: s > 0.15 ? 'Positive' : s < -0.15 ? 'Negative' : 'Neutral' },
    otherOutlets: others.map((o) => o.source), footer: FOOTER,
  };
}
