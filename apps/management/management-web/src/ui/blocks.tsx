import { useNavigate } from 'react-router-dom';
import type { Alert, EventMetrics, NewsItem } from '@contracts/management';
import { useDisco } from './Disco';
import { ago, num, pct } from '../lib/format';
import { Icon } from './icons';
import { AiLine, Mascot, ProgressBar, StatusBadge, type Tone } from './ui';

export const STATUS: Record<EventMetrics['status'], { label: string; tone: Tone; bar: 'accent' | 'warning' | 'danger' | 'good' }> = {
  on_track: { label: 'On track', tone: 'good', bar: 'accent' },
  behind: { label: 'Behind', tone: 'warning', bar: 'warning' },
  at_risk: { label: 'At risk', tone: 'danger', bar: 'danger' },
  sold_out: { label: 'Sold out', tone: 'accent', bar: 'accent' },
  past: { label: 'Past', tone: 'muted', bar: 'accent' },
};

/** Figma "Shared/Event row v2": date, artist · city, venue · capacity, sell-through bar, status. */
export function ShowRow({ e, was }: { e: EventMetrics; was?: number | null }) {
  const navigate = useNavigate();
  const s = STATUS[e.status];
  return (
    <div className="show-row" role="link" tabIndex={0} onClick={() => navigate(`/events/${e.id}`)} onKeyDown={(k) => { if (k.key === 'Enter') navigate(`/events/${e.id}`); }}>
      <div className="d"><b>{e.day}</b><span className="micro">{e.month}</span></div>
      <div className="info">
        <span className="small-strong">{e.artist} · {e.city}{e.title ? <span className="caption"> · {e.title}</span> : null}</span>
        <span className="caption">{e.venue} · {num(e.capacity)} cap.</span>
        <ProgressBar value={e.soldPct} tone={s.bar} thick />
        <span className="micro">{pct(e.soldPct)} sold · {num(e.sold)} / {num(e.capacity)}{was != null ? ` · was ${pct(was)}` : ''}</span>
      </div>
      <StatusBadge label={s.label} tone={s.tone} />
    </div>
  );
}

/** An alert with "Ask Disco" when a template matches (Disco appears only then). */
export function AlertCard({ a, onOpen }: { a: Alert; onOpen?: () => void }) {
  const disco = useDisco();
  const navigate = useNavigate();
  const open = onOpen ?? (() => (a.eventId ? navigate(`/events/${a.eventId}`) : a.newsId ? navigate(`/news/${a.newsId}`) : null));
  return (
    <div className={`alert ${a.severity}`}>
      <Icon name="warning" size={18} />
      <button type="button" className="t" onClick={open} style={{ textAlign: 'left' }}>
        <span className="small-strong">{a.title}</span>
        <span className="caption" style={{ color: 'var(--text)', opacity: 0.85 }}>{a.detail}</span>
      </button>
      {a.templateIds.length ? <button type="button" className="disco-btn" onClick={() => disco.open(a)}><Mascot size={14} />Ask Disco</button> : null}
    </div>
  );
}

export const SENTIMENT: Record<NewsItem['category'], string> = { promo: 'Promo opportunity', risk: 'Risk', positive: 'Positive', negative: 'Negative', neutral: 'Neutral' };

/** Figma "Shared/News item": AI sentiment, source type · artist, age, headline, AI summary, source · reach. */
export function NewsCard({ n, now }: { n: NewsItem; now?: string }) {
  const navigate = useNavigate();
  return (
    <div className="news-card" role="link" tabIndex={0} onClick={() => navigate(`/news/${n.id}`)} onKeyDown={(k) => { if (k.key === 'Enter') navigate(`/news/${n.id}`); }}>
      <div className="row">
        <span className={`sentiment ${n.category}`}><Icon name="spark" size={10} />{SENTIMENT[n.category]}</span>
        <span className="caption grow">{cap(n.sourceType)}{n.artist ? ` · ${n.artist}` : ''}</span>
        <span className="caption">{ago(n.publishedAt, now)}</span>
      </div>
      <p className="small-strong" style={{ fontSize: 14 }}>{n.headline}</p>
      <AiLine>{n.aiAnalysed ? 'AI: ' : ''}{n.summary}</AiLine>
      <p className="micro" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="globe" size={12} />{n.source}{n.stat ? ` · ${n.stat}` : ''}</p>
    </div>
  );
}

export const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
