import { format } from '@client';
import type { Metric } from '@contracts/common';
import type { DiscoverQuery, OutreachMethod, ProspectProfile, ProspectRow, SignedRow, Stage } from '@contracts/scout';

// Display rules shared by the Scout website and the Scout phone app. No UI imports here.

/** "Today" in the demo (CLAUDE.md: frozen at Sat 12 Dec 2026, Europe/Bucharest). */
export const DEMO_TODAY = '2026-12-12';

export const USER_NAME = 'Radu T.';
export const USER_ROLE = 'A&R scout';

export const STAGE_LABEL: Record<Stage, string> = {
  discovered: 'Discovered',
  contacted: 'Contacted',
  negotiating: 'Negotiating',
  signed: 'Signed',
  passed: 'Passed',
};

/** Stages the scout can pick by hand. Signed goes through the confirm dialog. */
export const MOVABLE_STAGES = ['discovered', 'contacted', 'negotiating'] as const;
export type MovableStage = (typeof MOVABLE_STAGES)[number];

export const PERIODS: { key: DiscoverQuery['period']; label: string; short: string }[] = [
  { key: '7d', label: 'Last 7 days', short: '7 d' },
  { key: '30d', label: 'Last 30 days', short: '30 d' },
  { key: '90d', label: 'Last 90 days', short: '90 d' },
];

export const REGIONS: { key: string; label: string }[] = [
  { key: 'RO', label: 'RO' },
  { key: 'MD', label: 'MD' },
  { key: 'diaspora', label: 'diaspora' },
];

export const PLATFORMS: { key: string; label: string }[] = [
  { key: 'spotify', label: 'Spotify' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'deezer', label: 'Deezer' },
  { key: 'lastfm', label: 'Last.fm' },
];

export const MIN_SCORES = [0, 40, 50, 60, 70, 80];

export const OUTREACH: { key: OutreachMethod; label: string }[] = [
  { key: 'youtube_business_email', label: 'YouTube business email' },
  { key: 'instagram_dm', label: 'Instagram DM' },
  { key: 'linktree_form', label: 'Linktree form' },
  { key: 'phone_other', label: 'Phone / other' },
];

export const DEALS = ['Single + option · 2 years', 'EP deal · 2 years', 'Album deal · 3 years', 'Distribution only · 1 year'];
export const LABEL_MANAGERS = ['Andrei P.'];

export const OUTREACH_NOTE = 'You reached out outside the app. Keep a record here so the team knows.';
export const CONTACTS_NOTE = "Outreach happens outside the app. Move the card in the pipeline once you've reached out.";
export const DISCO_FOOTER = 'Disco only suggests actions this app can run. Reaching out to the artist stays with you.';

export function metaLine(row: Pick<ProspectRow, 'genre' | 'city'>): string {
  return [row.genre, row.city].filter(Boolean).join(' · ');
}

export function growthText(row: Pick<ProspectRow, 'growth30'>): string | null {
  const change = row.growth30?.change;
  if (change == null) return null;
  return format.signedPercent(change, Math.abs(change) < 10 && !Number.isInteger(change) ? 1 : 0);
}

export function scoreText(score: number | null | undefined): string {
  return score == null ? '—' : String(Math.round(score));
}

export function compactValue(m: Pick<Metric, 'value'>, key?: string): string {
  if (key === 'likes_per_view') return `${format.percent(m.value, 1)}`;
  return format.compact(m.value);
}

/** "+71% in 30 days" under a profile number. */
export function metricChange(m: Metric): string | null {
  if (m.change == null) return null;
  const window = m.changeWindow === '30d' ? ' in 30 days' : m.changeWindow === '7d' ? ' in 7 days' : m.changeWindow === '24h' ? ' in 24 h' : '';
  return `${format.signedPercent(m.change, Math.abs(m.change) < 10 && !Number.isInteger(m.change) ? 1 : 0)}${window}`;
}

/** Profile KPI order from the Figma frame, then whatever else the API returns. */
const METRIC_ORDER = ['spotify_monthly_listeners', 'spotify_followers', 'tiktok_sound_uses', 'youtube_subscribers', 'instagram_followers', 'deezer_fans', 'lastfm_listeners', 'youtube_views', 'lastfm_playcount', 'likes_per_view'];

export function orderedMetrics(metrics: ProspectProfile['metrics']): { key: string; metric: ProspectProfile['metrics'][string] }[] {
  const keys = Object.keys(metrics).sort((a, b) => {
    const ia = METRIC_ORDER.indexOf(a);
    const ib = METRIC_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  return keys.map((key) => ({ key, metric: metrics[key] }));
}

const part = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', ...o }).format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso));

/** "9 Dec" */
export function dayMonth(iso: string): string {
  return `${part(iso, { day: 'numeric' })} ${part(iso, { month: 'short' })}`;
}

/** "12 Dec 2026" */
export function dayMonthYear(iso: string): string {
  return `${dayMonth(iso)} ${part(iso, { year: 'numeric' })}`;
}

/** "Mar 2025" */
export function monthYear(iso: string): string {
  return `${part(iso, { month: 'short' })} ${part(iso, { year: 'numeric' })}`;
}

export function profileSub(p: ProspectProfile): string {
  return [metaLine(p), p.firstReleaseOn ? `first release ${monthYear(p.firstReleaseOn)}` : null].filter(Boolean).join(' · ');
}

export function releaseMeta(r: ProspectProfile['releases'][number]): string {
  const kind = r.kind ? r.kind.charAt(0).toUpperCase() + r.kind.slice(1) : 'Release';
  const lead = r.tracks > 1 && kind !== 'Single' ? `${r.tracks} songs` : kind;
  return `${lead} · ${dayMonth(r.releasedOn)}`;
}

export function verdictTone(verdict: string): 'good' | 'warning' | 'danger' {
  if (verdict === 'Very likely unsigned') return 'good';
  if (verdict === 'Signed') return 'danger';
  return 'warning';
}

const BREAKDOWN: { key: string; label: string }[] = [
  { key: 'growth', label: 'Growth speed' },
  { key: 'acceleration', label: 'Acceleration' },
  { key: 'crossPlatform', label: 'Cross-platform' },
  { key: 'engagement', label: 'Engagement ratio' },
  { key: 'cadence', label: 'Release cadence' },
  { key: 'rosterFit', label: 'Roster fit' },
];

/** Score parts (0–1 in the API) as 0–100 bars. */
export function breakdownRows(b: Record<string, unknown> | null | undefined): { label: string; value: number }[] {
  if (!b) return [];
  return BREAKDOWN.filter((x) => typeof b[x.key] === 'number').map((x) => ({ label: x.label, value: Math.round((b[x.key] as number) * 100) }));
}

export function periodLabel(key: string): string {
  return PERIODS.find((p) => p.key === key)?.label ?? 'Last 30 days';
}

export function regionLabel(keys: string[]): string {
  if (!keys.length || keys.length === REGIONS.length) return 'RO · MD · diaspora';
  return keys.join(' · ');
}

export function inviteText(row: SignedRow): string {
  if (!row.invite) return 'No invite sent';
  const state = row.invite.status === 'accepted' ? 'joined' : row.invite.status === 'opened' ? 'opened' : 'not opened yet';
  return `Sent to ${row.invite.sentTo} · ${state}`;
}

export function signedSub(row: SignedRow): string {
  return [`Signed ${dayMonthYear(row.signedAt)}`, row.deal ? row.deal.toLowerCase().replace(' · ', ', ') : null, 'manager Andrei P.'].filter(Boolean).join(' · ');
}

export function stageAfterLabel(current: Stage | null, next: MovableStage): string {
  return current === next ? `Keep in ${STAGE_LABEL[next]}` : `Move to ${STAGE_LABEL[next]}`;
}

export function contactIcon(kind: string): 'mail' | 'at' | 'link' | 'phone' {
  if (kind.includes('email') || kind.includes('mail')) return 'mail';
  if (kind.includes('instagram') || kind.includes('tiktok')) return 'at';
  if (kind.includes('phone')) return 'phone';
  return 'link';
}

export function confidenceText(c: 'high' | 'medium' | 'low'): string {
  return `${c.charAt(0).toUpperCase()}${c.slice(1)} confidence`;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
