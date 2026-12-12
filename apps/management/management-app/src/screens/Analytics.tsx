import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { AiBullets } from '@contracts/common';
import type { SongListItem } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { useFilters } from '../lib/filters';
import { dayMonth, f, pct } from '../lib/format';
import type { Nav, RootParamList } from '../nav';
import { AlertCard } from '../ui/blocks';
import { Legend, LineChart, StackedBars, pickTicks } from '../ui/charts';
import { DiscoHost } from '../ui/Disco';
import { FilterBar } from '../ui/Filters';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Shell';
import { colors } from '../ui/tokens';
import { Button, Card, KpiGrid, KpiTile, Row, ScreenState, ShareRow, T } from '../ui/ui';

const C = { spotify: colors.accent, youtube: colors.danger, apple_music: colors.purpleText } as Record<string, string>;
const KEYS = [{ label: 'Spotify', color: C.spotify! }, { label: 'YouTube', color: C.youtube! }, { label: 'Apple Music', color: C.apple_music! }];
const change = (n: number | null | undefined) => (n == null ? null : f.signedPercent(n));
const tone = (n: number | null | undefined) => (n == null ? '' : n >= 0 ? 'good' : 'danger');
const k = (n: number) => f.compact(n);
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

function Insights({ data, title = 'What changed' }: { data: AiBullets; title?: string }) {
  if (!data.bullets.length) return null;
  return (
    <Card tone="purple">
      <Row><Icon name="spark" size={14} color={colors.purpleText} /><T v="smallStrong" color={colors.purpleText} style={{ flex: 1 }}>{title}</T><T v="micro">{data.label}</T></Row>
      {data.bullets.map((b) => <Row key={b} gap={8} style={{ alignItems: 'flex-start' }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.purpleText, marginTop: 7 }} /><T v="small" style={{ flex: 1 }}>{b}</T></Row>)}
    </Card>
  );
}

function MediaRow({ title, sub, value, changePct, on, onPress, icon = 'music' }: { title: string; sub: string; value: string; changePct?: number | null; on?: boolean; onPress: () => void; icon?: 'music' | 'play' }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 10, backgroundColor: on ? colors.accentSoft : 'transparent', borderWidth: on ? 1 : 0, borderColor: colors.accent }}>
      <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: colors.purpleSurface, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={16} color={icon === 'play' ? colors.danger : colors.purpleText} /></View>
      <View style={{ flex: 1 }}><T v="smallStrong" lines={1}>{title}</T><T v="micro" lines={1}>{sub}</T></View>
      <View style={{ alignItems: 'flex-end' }}><T v="smallStrong">{value}</T>{changePct != null ? <T v="micro" color={changePct >= 0 ? colors.good : colors.danger}>{change(changePct)}</T> : null}</View>
    </Pressable>
  );
}
const songRow = (s: SongListItem, on: boolean, onPress: () => void) => <MediaRow key={s.id} title={s.title} sub={`${s.artist} · ${dayMonth(s.releasedOn)}`} value={k(s.plays)} changePct={s.changePct} on={on} onPress={onPress} />;

export function ChannelsView() {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const flt = useFilters('90d');
  const q = useQuery({ queryKey: qk.management.channels(flt.query), queryFn: () => api.m.channels(flt.query) });
  const d = q.data;
  return (
    <>
      <FilterBar events={false} defaultPeriod="90d" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {d ? (
          <>
            <KpiGrid>
              <KpiTile label="Streams + views" value={k(d.kpis.total.value)} sub={change(d.kpis.total.changePct)} tone={tone(d.kpis.total.changePct)} />
              {d.kpis.channels.map((c) => <KpiTile key={c.channel} label={c.label} value={k(c.value)} sub={change(c.changePct)} tone={tone(c.changePct)} />)}
            </KpiGrid>
            <Card><T v="h3">Streams and views by channel</T><StackedBars keys={KEYS} bars={d.bars.map((b) => ({ label: b.label, values: [b.spotify, b.youtube, b.apple_music] }))} /></Card>
            <Card><T v="h3">Top songs · all channels</T>{d.topSongs.map((s) => songRow(s, false, () => nav.navigate('Song', { id: s.id })))}</Card>
            <Card>{d.table.map((r) => <ShareRow key={r.channel} label={`${r.label} · ${k(r.plays)}${r.changePct != null ? ` · ${change(r.changePct)}` : ''}`} pct={r.sharePct} />)}</Card>
            <Insights data={d.insights} />
            <T v="micro">Source: {d.source}</T>
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

export function ReleasesView() {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const flt = useFilters('90d');
  const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({ queryKey: qk.management.releases(flt.query), queryFn: () => api.m.releases(flt.query) });
  const id = sel ?? q.data?.releases[0]?.id ?? null;
  const r = useQuery({ queryKey: qk.management.release(id ?? ''), queryFn: () => api.m.release(id!), enabled: !!id });
  const d = r.data;
  return (
    <>
      <FilterBar events={false} defaultPeriod="90d" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()} empty={q.data && !q.data.releases.length ? 'No releases in this period.' : null}>
        {q.data ? (
          <>
            <Card>{q.data.releases.map((x) => <MediaRow key={x.id} title={x.title} sub={`${x.artist} · ${x.kind} · ${dayMonth(x.releasedOn)}`} value={k(x.plays)} changePct={x.changePct} on={x.id === id} onPress={() => setSel(x.id)} />)}</Card>
            {r.isPending ? <ScreenState loading>{null}</ScreenState> : d ? (
              <DiscoHost scope={{ releaseId: d.release.id }}>
                {(fab) => (
                  <View style={{ gap: 12 }}>
                    {d.alert ? <AlertCard a={d.alert} /> : null}
                    <KpiGrid>
                      <KpiTile label={`Plays · first ${Math.min(28, d.release.days)} days`} value={k(d.kpis.plays.value)} sub={change(d.kpis.plays.changePct)} tone={tone(d.kpis.plays.changePct)} />
                      <KpiTile label="Spotify save rate" value={pct(d.kpis.saveRate.value, 1)} sub={d.kpis.saveRate.labelAvg != null ? `label avg ${pct(d.kpis.saveRate.labelAvg, 1)}` : null} tone="good" />
                      <KpiTile label="Playlist reach" value={k(d.kpis.playlistReach.value)} sub={`${d.kpis.playlistReach.playlists} playlists`} tone="good" />
                      <KpiTile label="Shazams" value={k(d.kpis.shazams.value)} tone="good" />
                    </KpiGrid>
                    <Card>
                      <T v="h3">{d.release.title} · daily plays</T>
                      <Legend items={[{ label: d.release.title }, ...(d.release.prevTitle ? [{ label: d.release.prevTitle, compare: true }] : [])]} />
                      <LineChart series={[{ points: d.chart.points.map((p) => p.previous), compare: true, dashed: true, name: d.release.prevTitle ?? 'Previous release' }, { points: d.chart.points.map((p) => p.current), name: d.release.title }]} labels={d.chart.points.map((p) => (p.day === 0 ? 'Release day' : `Day ${p.day}`))} format={(v) => `${f.compact(v)} plays`} ticks={pickTicks(d.chart.points.map((p) => `Day ${p.day}`), 3)} note={d.chart.note} />
                    </Card>
                    <Card>{d.split.map((s) => <ShareRow key={s.channel} label={s.label} pct={(s.plays / Math.max(1, ...d.split.map((x) => x.plays))) * 100} value={k(s.plays)} />)}</Card>
                    <Button label="See all channels" tone="secondary" onPress={() => nav.navigate('Song', { id: d.release.trackId })} />
                    {fab}
                  </View>
                )}
              </DiscoHost>
            ) : null}
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

export function SongsChannel({ channel }: { channel: 'spotify' | 'apple_music' }) {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const flt = useFilters('28d');
  const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({ queryKey: qk.management.songs(channel, flt.query), queryFn: () => api.m.songs(channel, flt.query) });
  const id = sel ?? q.data?.songs[0]?.id ?? null;
  const s = useQuery({ queryKey: qk.management.song(id ?? '', channel, flt.query), queryFn: () => api.m.song(id!, channel, flt.query), enabled: !!id });
  const d = s.data;
  return (
    <>
      <FilterBar events={false} defaultPeriod="28d" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {q.data ? (
          <>
            <Card><T v="h3">Songs</T>{q.data.songs.slice(0, 8).map((x) => songRow(x, x.id === id, () => setSel(x.id)))}</Card>
            {s.isPending ? <ScreenState loading>{null}</ScreenState> : d ? (
              <>
                <Row><View style={{ flex: 1 }}><T v="h2">{d.track.title}</T><T v="caption">{d.track.artist} · released {dayMonth(d.track.releasedOn)}</T></View><Button small tone="secondary" label="All channels" onPress={() => nav.navigate('Song', { id: d.track.id })} /></Row>
                <KpiGrid>{d.kpis.map((x) => <KpiTile key={x.key} label={x.label} value={x.key.includes('rate') ? pct(x.value, 1) : k(x.value)} sub={x.sub ?? change(x.changePct)} tone={x.changePct != null ? tone(x.changePct) : 'good'} />)}</KpiGrid>
                <Card>
                  <T v="h3">{channel === 'spotify' ? 'Streams' : 'Plays'} per day</T>
                  <Legend items={[{ label: d.track.title }, { label: `${d.track.artist} average`, compare: true }]} />
                  <LineChart series={[{ points: d.chart.points.map((p) => p.average), compare: true, dashed: true, name: `${d.track.artist} song average` }, { points: d.chart.points.map((p) => p.track), name: d.track.title }]} labels={d.chart.points.map((p) => p.label)} format={f.compact} ticks={pickTicks(d.chart.points.map((p) => p.label), 3)} note={d.chart.note} />
                </Card>
                {d.sources.length ? <Card><T v="overline">Where {channel === 'spotify' ? 'streams' : 'plays'} come from</T>{d.sources.map((x) => <ShareRow key={x.label} label={x.label} pct={x.sharePct} />)}</Card> : null}
                {d.playlists.length ? <Card><T v="overline">Top playlists</T>{d.playlists.map((p) => <View key={p.name}><T v="smallStrong">{p.name}</T><T v="micro">{[p.kind, p.followers != null ? `${k(p.followers)} followers` : null].filter(Boolean).join(' · ')}</T></View>)}</Card> : null}
                <Card><T v="overline">{channel === 'spotify' ? 'Top listener cities' : 'Shazams by city'}</T>{d.cities.map((c) => <ShareRow key={c.city} label={c.city} pct={c.sharePct} value={k(c.value)} />)}<T v="micro">{d.citiesLabel}</T></Card>
                {d.insights ? <Insights data={d.insights} title="What the data says" /> : null}
                <T v="micro">Source: {d.source}</T>
              </>
            ) : null}
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

export function YouTubeView() {
  const api = useApi();
  const flt = useFilters('28d');
  const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({ queryKey: qk.management.youtube(flt.query), queryFn: () => api.m.youtube(flt.query) });
  const id = sel ?? q.data?.videos[0]?.id ?? null;
  const v = useQuery({ queryKey: qk.management.video(id ?? '', flt.query), queryFn: () => api.m.video(id!, flt.query), enabled: !!id });
  const d = v.data;
  return (
    <>
      <FilterBar events={false} defaultPeriod="28d" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {q.data ? (
          <>
            <KpiGrid>{q.data.kpis.slice(0, 4).map((x) => <KpiTile key={x.key} label={x.label} value={x.key.includes('avg') || x.key.includes('duration') ? mmss(x.value) : k(x.value)} sub={x.sub ?? change(x.changePct)} tone={tone(x.changePct)} />)}</KpiGrid>
            <Card><T v="h3">Videos</T>{q.data.videos.slice(0, 8).map((x) => <MediaRow key={x.id} icon="play" title={x.title} sub={`${x.artist} · ${x.kind} · ${mmss(x.durationSec)}`} value={k(x.views)} changePct={x.changePct} on={x.id === id} onPress={() => setSel(x.id)} />)}</Card>
            {d ? (
              <>
                <Card><T v="h3">{d.video.title}</T><LineChart series={[{ points: d.chart.points.map((p) => p.views), color: colors.danger, name: 'Views' }]} labels={d.chart.points.map((p) => p.label)} format={f.compact} ticks={pickTicks(d.chart.points.map((p) => p.label), 3)} note={d.chart.note} /></Card>
                <Card><T v="overline">Audience retention</T>{d.retention.map((r) => <ShareRow key={r.label} label={r.label} pct={r.pct} />)}</Card>
                <Card><T v="overline">Traffic sources</T>{d.traffic.map((t) => <ShareRow key={t.label} label={t.label} pct={t.sharePct} />)}</Card>
              </>
            ) : null}
            <Insights data={q.data.insights} />
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

/** Song · all channels (phone 28:5568). */
export function SongScreen() {
  const { id } = useRoute<RouteProp<RootParamList, 'Song'>>().params;
  const api = useApi();
  const toast = useToast();
  const nav = useNavigation<Nav>();
  const q = useQuery({ queryKey: qk.management.songAll(id), queryFn: () => api.m.songAllChannels(id) });
  const d = q.data;
  const alert = d?.fanApp.alert ?? null;
  const push = useMutation({
    mutationFn: () => api.m.draftCampaign({ templateId: alert!.templateIds[0]!, alertKey: alert!.key, artistId: d!.track.artistId }),
    onSuccess: (c) => nav.navigate('Campaign', { id: c.id }),
    onError: (e) => toast(errorText(e)),
  });
  return (
    <DiscoHost scope={alert?.releaseId ? { releaseId: alert.releaseId } : d ? { artistId: d.track.artistId } : {}}>
      {(fab) => (
        <Screen back title={d ? d.track.title : 'Song'} sub={d ? `${d.track.artist} · all channels` : null} onRefresh={() => void q.refetch()} refreshing={q.isRefetching} overlay={fab}>
          <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
            {d ? (
              <>
                <KpiGrid>
                  <KpiTile label="All plays + views" value={k(d.kpis.total)} sub={`since ${dayMonth(d.track.releasedOn)}`} tone="good" />
                  <KpiTile label="Spotify" value={k(d.kpis.spotify.plays)} sub={`${pct(d.kpis.spotify.saveRate, 1)} save rate`} tone="good" />
                  <KpiTile label="YouTube" value={`${k(d.kpis.youtube.video)} + ${k(d.kpis.youtube.shorts)}`} sub="video + Shorts" tone="good" />
                  <KpiTile label="Shazams" value={k(d.kpis.shazams.value)} sub={d.kpis.shazams.topCity ? `most in ${d.kpis.shazams.topCity}` : null} tone="good" />
                </KpiGrid>
                <Card><T v="h3">Plays per channel · every {d.bucketDays} days</T><StackedBars keys={KEYS} bars={d.bars.map((b) => ({ label: b.label, values: [b.spotify, b.youtube, b.apple_music] }))} /></Card>
                <Card>{d.table.map((r) => <View key={r.channel} style={{ gap: 2 }}><Row><T v="smallStrong" style={{ flex: 1 }}>{r.label}</T><T v="smallStrong">{k(r.plays)}</T></Row><Row><T v="micro" style={{ flex: 1 }}>{r.engagement || '—'}</T>{r.trendPct != null ? <T v="micro" color={r.trendPct >= 0 ? colors.good : colors.danger}>{change(r.trendPct)}</T> : null}</Row></View>)}</Card>
                <Insights data={d.insights} title="What the data says" />
                <Card tone={d.fanApp.announced ? undefined : 'warning'}>
                  <Row><Icon name="bell" size={16} color={d.fanApp.announced ? colors.good : colors.warning} /><T v="smallStrong">{d.fanApp.announced ? 'Announced in the Fan app' : 'Not announced in the Fan app yet'}</T></Row>
                  <T v="caption">{f.number(d.fanApp.followers)} fans follow {d.track.artist} in the Fan app.</T>
                  {alert?.templateIds.length ? <Button label={push.isPending ? 'Preparing…' : 'Create push from template'} loading={push.isPending} onPress={() => push.mutate()} /> : null}
                </Card>
                <T v="micro">Source: {d.source}</T>
              </>
            ) : null}
          </ScreenState>
        </Screen>
      )}
    </DiscoHost>
  );
}
