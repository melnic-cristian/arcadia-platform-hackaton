import { NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { demoNow } from '../core/clock';
import { config } from '../core/config';
import { db, tx } from '../core/db';
import { llmJson } from '../core/llm';
import { management } from '../contracts';
import { textOk } from '../platform/ai-guard';
import { emit } from '../platform/events.service';
import { phraseFacts } from './ai';
import { computeAlerts } from './alerts';
import { DEMO_DATA, echo, fmt, pct, Range } from './filters';
import { loadTemplates } from './templates';

const KIND: Record<string, string> = { press: 'Press', radio: 'Radio', tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', reddit: 'Reddit' };

function stat(n: { source_type: string; reach: number | null; shares: number | null; mentions: number | null }): string {
  const parts: string[] = [];
  if (n.reach) parts.push(`${n.source_type === 'radio' ? 'audience' : n.source_type === 'press' ? 'reach' : 'views'} ${fmt.k(n.reach)}`);
  if (n.shares) parts.push(`${fmt.k(n.shares)} shares`);
  if (n.mentions) parts.push(`${fmt.k(n.mentions)} ${n.source_type === 'press' || n.source_type === 'radio' ? 'mentions' : 'comments'}`);
  return parts.join(' · ');
}

function toItem(n: any): management.NewsItem {
  return {
    id: n.id, headline: n.headline, source: n.source, sourceType: n.source_type, kind: KIND[n.source_type] ?? n.source_type, artist: n.artist, artistId: n.artist_id,
    publishedAt: n.published_at.toISOString(), category: n.category ?? 'neutral', sentiment: Number(n.sentiment ?? 0), risk: n.risk ?? 'low', summary: n.summary ?? '',
    reach: n.reach, shares: n.shares, mentions: n.mentions, stat: stat(n), aiAnalysed: Boolean(n.model), watched: Boolean(n.watched),
  };
}

const SELECT = `
  select n.id, n.headline, n.source, n.source_type, n.artist_id, a.name as artist, n.published_at, n.reach, n.shares, n.mentions, n.body, n.author, n.url, n.timeline,
         x.category, x.sentiment, x.risk, x.summary, x.model, x.overview, x.likely_impact, x.analysed_at,
         exists (select 1 from news_watches w where w.news_id = n.id) as watched
  from news_items n left join news_analysis x on x.news_id = n.id left join artists a on a.id = n.artist_id`;

/** Stories inside a window that ends at the demo clock, newest first. */
export async function newsItems(opts: { artistIds?: string[] | null; sinceDays?: number; from?: string; to?: string }): Promise<management.NewsItem[]> {
  const rows = await db.query(
    `${SELECT}
     where n.published_at <= $1::timestamptz and n.published_at > $1::timestamptz - make_interval(days => $2::int)
       and ($3::uuid[] is null or n.artist_id = any($3))
     order by n.published_at desc`,
    [demoNow().toISOString(), opts.sinceDays ?? 7, opts.artistIds ?? null],
  );
  return rows.map(toItem);
}

let running = false;

export async function newsFeed(r: Range, tone: string): Promise<management.NewsFeed> {
  // The feed covers the last 7 days (the period filter picks the artists; older stories are only used for the comparison).
  const all = await newsItems({ artistIds: r.artistIds, sinceDays: 7 });
  const prev = (await newsItems({ artistIds: r.artistIds, sinceDays: 14 })).filter((n) => !all.some((a) => a.id === n.id));
  const count = (c: string) => all.filter((n) => n.category === c).length;
  const ok = (list: management.NewsItem[]) => pct(list.filter((n) => n.sentiment > -0.1).length, list.length, 0);
  const artists = [...new Set(all.map((n) => n.artist).filter(Boolean))] as string[];
  const mentions = all.reduce((s, n) => s + 1 + (n.mentions ?? 0), 0);
  const sourceTypes = [...new Set(all.map((n) => n.kind))];
  const risk = all.filter((n) => n.category === 'risk');
  const promo = all.filter((n) => n.category === 'promo');
  const facts = [
    risk.length ? `${risk.length} ${risk.length === 1 ? 'story needs' : 'stories need'} attention: ${risk.map((n) => `"${n.headline}"`).slice(0, 2).join(' and ')}.` : 'No story needs attention today.',
    promo.length ? `${promo.length} promo ${promo.length === 1 ? 'moment' : 'moments'} you could use: ${promo.map((n) => `"${n.headline}"`).slice(0, 2).join(' and ')}.` : '',
    all.length && prev.length ? `${ok(all)}% of this week's mentions are neutral or positive, against ${ok(prev)}% the week before.` : '',
  ];
  const analysed = await db.one<{ total: number; analysed: number; model: string | null }>(
    `select count(*)::int as total, count(*) filter (where x.model is not null)::int as analysed, max(x.model) as model
     from news_items n left join news_analysis x on x.news_id = n.id where n.published_at > $1::timestamptz - interval '7 days'`, [demoNow().toISOString()]);
  return {
    demoData: DEMO_DATA, filters: echo(r), tone,
    header: { mentions, sources: new Set(all.map((n) => n.source)).size, sourceTypes },
    counts: { all: all.length, risk: count('risk'), promo: count('promo'), positive: count('positive'), negative: count('negative'), neutral: count('neutral') },
    items: tone === 'all' ? all : all.filter((n) => n.category === tone),
    toneByArtist: artists.map((artist) => {
      const mine = all.filter((n) => n.artist === artist);
      return { artist, mentions: mine.length, okPct: ok(mine) };
    }).sort((a, b) => b.mentions - a.mentions),
    digest: await phraseFacts(facts),
    analysis: { total: analysed?.total ?? 0, analysed: analysed?.analysed ?? 0, model: analysed?.model ?? null, available: Boolean(config().ANTHROPIC_API_KEY), running },
  };
}

export async function newsDetail(id: string): Promise<management.NewsDetail> {
  const n = await db.one(`${SELECT} where n.id = $1`, [id]);
  if (!n) throw new NotFoundException('Story not found');
  const points = ((n.timeline ?? []) as { at: string; n: number }[]).map((p) => ({ at: p.at, n: p.n }));
  // Trend from the mention timeline: the last third against the middle third.
  let trend: 'spreading' | 'steady' | 'fading' | null = null;
  if (points.length >= 6) {
    const third = Math.floor(points.length / 3);
    const sum = (xs: typeof points) => xs.reduce((s, p) => s + p.n, 0);
    const mid = sum(points.slice(third, 2 * third));
    const last = sum(points.slice(2 * third));
    trend = last > mid * 1.2 ? 'spreading' : last < mid * 0.7 ? 'fading' : 'steady';
  }
  const [alerts, templates, followers] = await Promise.all([
    computeAlerts(), loadTemplates({ enabledOnly: true }),
    n.artist_id ? db.one<{ n: number }>('select count(*)::int as n from follows where artist_id = $1', [n.artist_id]) : null,
  ]);
  const alert = alerts.find((a) => a.newsId === id) ?? null;
  const usable = templates.filter((t) => (alert ? alert.templateIds.includes(t.id) : t.triggers.some((x) => x.rule === 'news_flag')));
  const push = n.artist_id ? usable.find((t) => t.type === 'push') : null;
  const offer = alert ? usable.find((t) => t.type === 'offer') : null;
  return {
    item: { ...toItem(n), body: n.body, author: n.author, url: n.url },
    analysis: { overview: n.overview ?? [], likelyImpact: n.likely_impact ?? null, model: n.model ?? null, aiAnalysed: Boolean(n.model), analysedAt: n.analysed_at?.toISOString() ?? null },
    trend, timeline: { title: 'Mentions since it was first seen', points },
    actions: {
      alertKey: alert?.key ?? null, push: push ? { templateId: push.id, template: push.name } : null, offer: offer ? { templateId: offer.id, template: offer.name } : null,
      followers: followers?.n ?? 0,
    },
  };
}

export async function watchStory(id: string, userId: string): Promise<{ watched: true }> {
  const n = await db.one('select 1 from news_items where id = $1', [id]);
  if (!n) throw new NotFoundException('Story not found');
  await db.exec(`insert into news_watches (news_id, user_id) values ($1, $2) on conflict do nothing`, [id, userId]);
  return { watched: true };
}

const NEWS_SYSTEM = `You analyse one news item or social media mention about an artist on Arcadia Sound, a music label, for the label's managers. Most items are positive, neutral or negative by tone. Use the two action categories rarely. risk: an unverified claim, rumour or controversy that is spreading and could hurt the artist or ticket sales unless the label responds (for example a cancellation rumour with thousands of shares). Ordinary complaints (queues, sound, resale prices) and questions are negative or neutral, not risk. promo: a notable, newsworthy moment the label could use right now to reach fans: a festival booking, a national chart or national radio A-list entry, or a viral trend with thousands of videos. Nice comments, reviews, covers, fan threads and regional radio plays are positive, not promo. Sentiment from −1 to 1; risk high only for a spreading claim with no official answer. Summary: one or two short sentences written as an analyst, never about "the item". promo_flag true only for promo. Overview: up to 3 short bullets with the key facts; likely_impact: one sentence on what it could mean for the label. Use only facts and numbers in the item. Never claim causation between platforms. Never say where fans or ticket buyers live. Plain words, no hype.`;

const NewsOut = z.object({
  category: z.enum(['risk', 'promo', 'positive', 'neutral', 'negative']), sentiment: z.number(), risk: z.enum(['low', 'medium', 'high']),
  summary: z.string(), promo_flag: z.boolean(), overview: z.array(z.string()), likely_impact: z.string(),
});

/** One model call per story, five at a time. Stories the model already analysed are skipped unless forced. */
export async function analyseNews(force: boolean): Promise<{ queued: number }> {
  if (!config().ANTHROPIC_API_KEY || running) return { queued: 0 };
  const items = await db.query(
    `select n.id, n.artist_id, a.name as artist, n.headline, n.body, n.source, n.source_type, n.reach, n.shares, n.mentions
     from news_items n left join news_analysis x on x.news_id = n.id left join artists a on a.id = n.artist_id
     where n.published_at > $1::timestamptz - interval '7 days' and ($2::boolean or x.model is null)
     order by n.featured desc, n.published_at desc`,
    [demoNow().toISOString(), force],
  );
  if (!items.length) return { queued: 0 };
  running = true;
  void (async () => {
    const done: { id: string; artistId: string | null }[] = [];
    try {
      for (let i = 0; i < items.length; i += 5) {
        await Promise.all(items.slice(i, i + 5).map(async (n) => {
          const input = { artist: n.artist, headline: n.headline, text: n.body, source: n.source, source_type: n.source_type, reach: n.reach, shares: n.shares, mentions: n.mentions };
          const out = await llmJson({
            system: NEWS_SYSTEM, input, schema: NewsOut, maxTokens: 1500, waitMs: 40_000,
            validate: (v) => v.sentiment >= -1 && v.sentiment <= 1 && v.overview.length <= 3 && textOk(v.summary, input, { maxChars: 400 }) && v.overview.every((b) => textOk(b, input, { maxChars: 240 })) && textOk(v.likely_impact, input, { maxChars: 300 }),
          });
          if (!out) return; // the seeded analysis stays
          await db.exec(
            `insert into news_analysis (news_id, category, sentiment, risk, summary, promo_flag, overview, likely_impact, model, analysed_at)
             values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, now())
             on conflict (news_id) do update set category = excluded.category, sentiment = excluded.sentiment, risk = excluded.risk, summary = excluded.summary,
               promo_flag = excluded.promo_flag, overview = excluded.overview, likely_impact = excluded.likely_impact, model = excluded.model, analysed_at = now()`,
            [n.id, out.category, Math.round(out.sentiment * 100) / 100, out.risk, out.summary, out.category === 'promo', JSON.stringify(out.overview), out.likely_impact, config().DISCO_MODEL],
          );
          done.push({ id: n.id, artistId: n.artist_id });
        }));
      }
      if (done.length) {
        const artistIds = [...new Set(done.map((d) => d.artistId).filter(Boolean))] as string[];
        await tx((q) => emit(q, 'news.analysed', { roles: ['manager'], artistIds }, { newsIds: done.map((d) => d.id), artistIds }));
      }
    } catch (e) {
      console.log('[news] analysis job stopped:', (e as Error).message);
    } finally {
      running = false;
    }
  })();
  return { queued: items.length };
}
