import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { qk } from '@client/query-keys';
import { colors, fanType, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { initials } from '@shared/format';
import { useSession } from '../lib/session';
import { useUnread } from '../lib/unread';
import type { IconName } from '../assets/icons';
import { CityPicker } from '../ui/CityPicker';
import { Icon } from '../ui/Icon';
import { Text } from '../ui/Text';

export type DeskNav = 'Home' | 'Calendar' | 'Tickets' | 'Moments' | 'Inbox' | 'Profile';
const ITEMS: { key: DeskNav; label: string; icon: IconName; active: IconName }[] = [
  { key: 'Home', label: 'Home', icon: 'd-home-muted', active: 'd-home' },
  { key: 'Calendar', label: 'Calendar', icon: 'd-calendar', active: 'd-calendar-active' },
  { key: 'Tickets', label: 'Tickets', icon: 'd-ticket', active: 'd-ticket-active' },
  { key: 'Moments', label: 'Moments', icon: 'd-moments', active: 'd-moments-active' },
  { key: 'Inbox', label: 'Inbox', icon: 'd-inbox', active: 'd-inbox-active' },
  { key: 'Profile', label: 'Profile', icon: 'd-profile', active: 'd-profile-active' },
];

/** Figma "Desktop/Sidebar" (70:260): logo, six items, unread pill on Inbox, the fan's card at the bottom. */
function Sidebar({ active }: { active?: DeskNav }) {
  const nav = useNavigation();
  const unread = useUnread();
  const { user } = useSession();
  // Loyalty is refetched after every order and claim, so the card stays current without a new session.
  const loyalty = useQuery({ queryKey: qk.fan.loyalty, queryFn: api.fan.loyalty, enabled: Boolean(user) });
  return (
    <View style={s.side}>
      <View style={s.logo}>
        <Text variant="overline" tone="accent">Arcadia Sound</Text>
        <Text variant="caption" tone="muted">Fan app</Text>
      </View>
      <View style={s.items}>
        {ITEMS.map((it) => {
          const on = it.key === active;
          return (
            <Pressable key={it.key} accessibilityRole="link" accessibilityLabel={it.label} accessibilityState={{ selected: on }}
              onPress={() => (it.key === 'Inbox' ? nav.navigate('Inbox') : nav.navigate('Tabs', { screen: it.key }))}
              style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [s.item, on && s.itemOn, hovered && !on && s.itemHover]}>
              <Icon name={on ? it.active : it.icon} />
              <Text variant={on ? 'smallStrong' : 'small'} tone={on ? 'accent' : 'muted'} style={s.flex}>{it.label}</Text>
              {it.key === 'Inbox' && unread > 0 ? <View style={s.pill}><Text variant="micro" tone="onAccent">{unread > 99 ? '99+' : unread}</Text></View> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={s.flex} />
      {user ? (
        <Pressable accessibilityRole="link" accessibilityLabel="Your profile" onPress={() => nav.navigate('Tabs', { screen: 'Profile' })} style={s.userCard}>
          <View style={s.avatar}><Text variant="smallStrong">{initials(user.displayName)}</Text></View>
          <View style={s.flex}>
            <Text variant="smallStrong" numberOfLines={1}>{user.displayName}</Text>
            <Text variant="caption" tone="muted">{loyalty.data?.tier ?? user.tier ?? 'Fan'} · {loyalty.data?.points ?? user.points ?? 0} points</Text>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Search over the shows and artists the app already loads (there is no search endpoint). */
function Search() {
  const nav = useNavigation();
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const narrow = useDeskWidth() < 1000;
  const events = useQuery({ queryKey: qk.fan.events({}), queryFn: () => api.fan.events({}) });
  const artists = useQuery({ queryKey: qk.fan.artists, queryFn: api.fan.artists });
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const a = (artists.data ?? []).filter((x) => x.name.toLowerCase().includes(t)).map((x) => ({ key: `a${x.id}`, title: x.name, sub: x.genre ?? 'Artist', go: () => nav.navigate('Artist', { id: x.id }) }));
    const e = (events.data?.events ?? []).filter((x) => [x.artist, x.title, x.venue, x.city].some((v) => v?.toLowerCase().includes(t)))
      .map((x) => ({ key: `e${x.id}`, title: x.title ? `${x.artist} · ${x.title}` : x.artist, sub: `${x.weekday} ${x.day} ${x.month} · ${x.venue}, ${x.city}`, go: () => nav.navigate('Event', { id: x.id }) }));
    return [...a, ...e].slice(0, 8);
  }, [q, artists.data, events.data, nav]);
  return (
    <View style={[s.searchWrap, narrow && s.searchNarrow]}>
      <View style={[s.search, focus && s.searchFocus]}>
        <Icon name="d-search" />
        <TextInput value={q} onChangeText={setQ} placeholder="Search artists, shows, venues" placeholderTextColor={colors.textSubtle}
          onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} style={s.searchInput} accessibilityLabel="Search artists, shows, venues" />
      </View>
      {focus && q.trim().length >= 2 ? (
        <View style={s.results}>
          {results.length ? results.map((r) => (
            <Pressable key={r.key} onPress={() => { setQ(''); r.go(); }} style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [s.result, hovered && s.itemHover]}>
              <Text variant="smallStrong" numberOfLines={1}>{r.title}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>{r.sub}</Text>
            </Pressable>
          )) : <Text variant="small" tone="muted" style={s.noResult}>Nothing found for “{q.trim()}”.</Text>}
        </View>
      ) : null}
    </View>
  );
}

function TopActions() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const unread = useUnread();
  const { user, setUser } = useSession();
  const events = useQuery({ queryKey: qk.fan.events({}), queryFn: () => api.fan.events({}) });
  const setCity = useMutation({ mutationFn: (city: string) => api.updateMe({ city }), onSuccess: (u) => { setUser(u); void qc.invalidateQueries({ queryKey: qk.fan.home }); } });
  const city = user?.city ?? 'București';
  return (
    <View style={s.actions}>
      <Search />
      <CityPicker city={city} cities={events.data?.cities.length ? events.data.cities : [city]} onChange={(c) => setCity.mutate(c)} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Notifications${unread ? `, ${unread} unread` : ''}`} onPress={() => nav.navigate('Inbox')} style={s.bell}>
        <Icon name="bell" />
        {unread > 0 ? <View style={s.bellDot} /> : null}
      </Pressable>
    </View>
  );
}

/**
 * Desktop web (≥1024 px), Figma section "9 · Desktop web": sidebar, a top bar (title or greeting, search, city, bell),
 * and the screen's own two-column body.
 */
export function DesktopShell({ nav, title, subtitle, back, eyebrow, children, column }: {
  nav?: DeskNav; title?: string; subtitle?: string | null; back?: { label: string; onPress: () => void }; eyebrow?: string;
  children: React.ReactNode; column?: boolean;
}) {
  return (
    <View style={s.root}>
      <Sidebar active={nav} />
      <ScrollView style={s.flex} contentContainerStyle={s.main} keyboardShouldPersistTaps="handled">
        <View style={s.top}>
          <View style={s.titles}>
            {back ? (
              <Pressable accessibilityRole="link" onPress={back.onPress} style={s.back} hitSlop={6}>
                <Icon name="d-left" /><Text variant="smallStrong" tone="muted">{back.label}</Text>
              </Pressable>
            ) : null}
            {eyebrow ? <Text variant="small" tone="muted">{eyebrow}</Text> : null}
            {title ? <Text variant="h1" numberOfLines={1}>{title}</Text> : null}
            {subtitle ? <Text variant="small" tone="muted" numberOfLines={1}>{subtitle}</Text> : null}
          </View>
          <TopActions />
        </View>
        {column ? <View style={s.column}>{children}</View> : children}
      </ScrollView>
    </View>
  );
}

const SIDEBAR = 232;
const MAIN_PADDING = 80;
/** Width of the page body beside the sidebar. */
export function useDeskWidth(): number {
  return useWindowDimensions().width - SIDEBAR - MAIN_PADDING;
}

/**
 * Body of a two-column desktop screen: the main column grows, the rail is fixed. When the main column would be
 * narrower than `minMain` (small laptops, 1024 px), the rail moves under it.
 */
export function TwoColumns({ children, rail, railWidth = 360, gap = 24, minMain = 600 }: {
  children: React.ReactNode; rail: React.ReactNode; railWidth?: number; gap?: number; minMain?: number;
}) {
  const stacked = useDeskWidth() - railWidth - gap < minMain;
  if (stacked) {
    return (
      <View style={[s.colMain, { gap: 20 }]}>
        {children}
        {rail ? <View style={s.railStacked}>{rail}</View> : null}
      </View>
    );
  }
  return (
    <View style={[s.cols, { gap }]}>
      <View style={[s.flex, s.colMain]}>{children}</View>
      <View style={[s.rail, { width: railWidth }]}>{rail}</View>
    </View>
  );
}

/** A desktop card: surface, border, 18 px radius. */
export function Panel({ children, style, tone = 'surface' }: { children: React.ReactNode; style?: object; tone?: 'surface' | 'accent' | 'purple' | 'highlight' }) {
  return <View style={[s.panel, tone === 'accent' && s.panelAccent, tone === 'purple' && s.panelPurple, tone === 'highlight' && s.panelHighlight, style]}>{children}</View>;
}

/** − n + in a pill (desktop ticket count). */
export function PillStepper({ value, min = 1, max, onChange, label = 'ticket' }: { value: number; min?: number; max: number; onChange: (n: number) => void; label?: string }) {
  return (
    <View style={deskStyles.pillStepper}>
      <Pressable accessibilityRole="button" accessibilityLabel={`One ${label} less`} disabled={value <= min} onPress={() => onChange(value - 1)} style={[deskStyles.pillStep, value <= min && s.off]}><Icon name="d-minus" /></Pressable>
      <Text variant="bodyStrong" accessibilityLabel={`${value} ${label}s`}>{value}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`One ${label} more`} disabled={value >= max} onPress={() => onChange(value + 1)} style={[deskStyles.pillStep, value >= max && s.off]}><Icon name="d-plus" /></Pressable>
    </View>
  );
}

/** Radio list of ticket types (desktop purchase and offer panels). */
export function TypeOptions({ types, value, onChange }: {
  types: { key: string; label: string; description?: string; priceLabel: string; soldOut: boolean }[]; value: string | null; onChange: (key: string) => void;
}) {
  return (
    <>
      {types.map((t) => {
        const on = t.key === value;
        return (
          <Pressable key={t.key} disabled={t.soldOut} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: t.soldOut }} accessibilityLabel={`${t.label}, ${t.priceLabel}`}
            onPress={() => onChange(t.key)} style={[deskStyles.option, on && deskStyles.optionOn, t.soldOut && s.off]}>
            <Icon name={on ? 'd-radio-on' : 'd-radio-off'} />
            <View style={s.flex}>
              <Text variant="smallStrong">{t.label}</Text>
              {t.description ? <Text variant="caption" tone="muted">{t.description}</Text> : null}
            </View>
            <Text variant="smallStrong">{t.soldOut ? 'Sold out' : t.priceLabel}</Text>
          </Pressable>
        );
      })}
    </>
  );
}

export const deskStyles = StyleSheet.create({
  dateBox: { backgroundColor: colors.bgBase, borderRadius: radius.input, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', minWidth: 52 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 14, borderRadius: radius.card, backgroundColor: colors.bgSurface, borderWidth: 1, borderColor: colors.borderDefault },
  rowOn: { borderColor: colors.accent },
  photo: { width: 96, height: 64, borderRadius: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  pillStepper: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 6, borderRadius: radius.pill, backgroundColor: colors.bgSurface2 },
  pillStep: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.bgSurface, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.button, backgroundColor: colors.bgSurface2, borderWidth: 1, borderColor: colors.borderDefault },
  optionOn: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  divider: { height: 1, backgroundColor: colors.borderDefault, alignSelf: 'stretch' },
});

const s = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.bgBase },
  off: { opacity: 0.4 },
  flex: { flex: 1 },
  side: { width: 232, backgroundColor: colors.bgNav, borderRightWidth: 1, borderRightColor: colors.borderDefault, paddingTop: 28, paddingBottom: 24, paddingHorizontal: 16, gap: 28 },
  logo: { paddingLeft: 12, gap: 2 },
  items: { gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderRadius: radius.input },
  itemOn: { backgroundColor: colors.accentSoft },
  itemHover: { backgroundColor: colors.bgSurface },
  pill: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
  userCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.button, backgroundColor: colors.bgSurface, borderWidth: 1, borderColor: colors.borderDefault },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bgSurface2, alignItems: 'center', justifyContent: 'center' },
  main: { paddingHorizontal: 40, paddingVertical: 32, gap: 28, flexGrow: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24, zIndex: 10 },
  titles: { gap: 4, flexShrink: 1 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  searchWrap: { width: 320, zIndex: 20 },
  searchNarrow: { width: 220 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 46, borderRadius: 22, backgroundColor: colors.bgSurface, borderWidth: 1, borderColor: colors.borderDefault },
  searchFocus: { borderColor: colors.borderStrong },
  searchInput: { ...fanType.small, flex: 1, color: colors.textPrimary, paddingVertical: 0, outlineStyle: 'none' } as object,
  results: { position: 'absolute', top: 52, left: 0, right: 0, backgroundColor: colors.bgSurface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.borderStrong, padding: 6 },
  result: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.input, gap: 2 },
  noResult: { padding: 12 },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.bgSurface, borderWidth: 1, borderColor: colors.borderDefault, alignItems: 'center', justifyContent: 'center' },
  bellDot: { position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  column: { width: '100%', maxWidth: 720, gap: 20 },
  cols: { flexDirection: 'row', alignItems: 'flex-start' },
  colMain: { gap: 20, minWidth: 0 },
  rail: { gap: 20 },
  railStacked: { gap: 20, marginTop: 8 },
  panel: { backgroundColor: colors.bgSurface, borderRadius: 18, borderWidth: 1, borderColor: colors.borderDefault, padding: 18, gap: 12 },
  panelAccent: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  panelPurple: { backgroundColor: colors.purpleSurface, borderColor: colors.purpleBorder },
  panelHighlight: { borderColor: colors.accent },
});
