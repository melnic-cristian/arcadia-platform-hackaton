import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { Alert, EventMetrics, NewsItem } from '@contracts/management';
import { ago, num, pct } from '../lib/format';
import type { Nav } from '../nav';
import { useDisco } from './Disco';
import { Icon } from './icons';
import { colors } from './tokens';
import { AiLine, Mascot, ProgressBar, Row, StatusBadge, T, Tag, type Tone } from './ui';

export const STATUS: Record<EventMetrics['status'], { label: string; tone: Tone; bar: 'accent' | 'warning' | 'danger' }> = {
  on_track: { label: 'On track', tone: 'good', bar: 'accent' }, behind: { label: 'Behind', tone: 'warning', bar: 'warning' },
  at_risk: { label: 'At risk', tone: 'danger', bar: 'danger' }, sold_out: { label: 'Sold out', tone: 'accent', bar: 'accent' }, past: { label: 'Past', tone: 'muted', bar: 'accent' },
};

export function ShowRow({ e, was }: { e: EventMetrics; was?: number | null }) {
  const nav = useNavigation<Nav>();
  const s = STATUS[e.status];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${e.artist}, ${e.city}`} onPress={() => nav.navigate('Event', { id: e.id })}
      style={({ pressed }) => ({ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, flexDirection: 'row', gap: 12, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}>
      <View style={{ width: 32, alignItems: 'center' }}><T v="h3">{e.day}</T><T v="micro">{e.month}</T></View>
      <View style={{ flex: 1, gap: 4 }}>
        <T v="smallStrong" lines={1}>{e.artist} · {e.city}</T>
        <T v="caption" lines={1}>{e.venue} · {num(e.capacity)} cap.</T>
        <ProgressBar value={e.soldPct} tone={s.bar} thick />
        <T v="micro">{pct(e.soldPct)} sold{was != null ? ` · was ${pct(was)}` : ''}</T>
      </View>
      <StatusBadge label={s.label} tone={s.tone} />
    </Pressable>
  );
}

export function AlertCard({ a }: { a: Alert }) {
  const disco = useDisco();
  const nav = useNavigation<Nav>();
  const c = a.severity === 'danger' ? colors.danger : a.severity === 'warning' ? colors.warning : colors.borderStrong;
  const bg = a.severity === 'danger' ? colors.dangerSoft : a.severity === 'warning' ? colors.warningSoft : colors.surface;
  return (
    <View style={{ backgroundColor: bg, borderColor: c, borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 }}>
      <Pressable onPress={() => (a.eventId ? nav.navigate('Event', { id: a.eventId }) : a.newsId ? nav.navigate('NewsDetail', { id: a.newsId }) : undefined)} style={{ flexDirection: 'row', gap: 10 }}>
        <Icon name="warning" size={18} color={c} />
        <View style={{ flex: 1, gap: 2 }}><T v="smallStrong">{a.title}</T><T v="caption" color={colors.text}>{a.detail}</T></View>
      </Pressable>
      {a.templateIds.length ? (
        <Pressable accessibilityRole="button" onPress={() => disco.open(a)} style={{ alignSelf: 'flex-end', flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.bg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 }}>
          <Mascot size={14} /><T v="caption" color={colors.accent}>Ask Disco</T>
        </Pressable>
      ) : null}
    </View>
  );
}

export const SENTIMENT: Record<NewsItem['category'], string> = { promo: 'Promo opportunity', risk: 'Risk', positive: 'Positive', negative: 'Negative', neutral: 'Neutral' };
export const SENT_TONE: Record<NewsItem['category'], Tone> = { promo: 'accent', risk: 'danger', positive: 'good', negative: 'warning', neutral: 'muted' };
export const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function NewsCard({ n, now }: { n: NewsItem; now?: string }) {
  const nav = useNavigation<Nav>();
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.navigate('NewsDetail', { id: n.id })} style={({ pressed }) => ({ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, gap: 8, opacity: pressed ? 0.85 : 1 })}>
      <Row><Tag label={SENTIMENT[n.category]} tone={SENT_TONE[n.category]} icon="spark" /><T v="caption" style={{ flex: 1 }} lines={1}>{cap(n.sourceType)}{n.artist ? ` · ${n.artist}` : ''}</T><T v="caption">{ago(n.publishedAt, now)}</T></Row>
      <T v="bodyStrong">{n.headline}</T>
      <AiLine>{n.aiAnalysed ? 'AI: ' : ''}{n.summary}</AiLine>
      <Row gap={6}><Icon name="globe" size={12} color={colors.subtle} /><T v="micro" lines={1}>{n.source}{n.stat ? ` · ${n.stat}` : ''}</T></Row>
    </Pressable>
  );
}
