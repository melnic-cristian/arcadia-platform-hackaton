import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { ArtistHome, ScheduleItem } from '@contracts/artist';
import type { Nav } from '../nav';
import { useApi } from '../lib/api';
import { errorText, useEntry } from '../lib/guard';
import { badgeTone, changeText, inDaysLabel, placeTitle, scheduleMeta, showDateParts, soldLine } from '@shared/copy';
import { Shell, SignOutLink, useLayout } from '../ui/shell';
import { ClipPoster, CLIP_THUMB_ASPECT_RATIO } from '../ui/ClipPoster';
import { Icon } from '../ui/icons';
import { AiTag, Card, EmptyCard, KpiTile, LineChart, Overline, ProgressBar, ScreenState, StatusBadge, pagePad, type } from '../ui/ui';
import { colors } from '../ui/tokens';

export function HomeScreen() {
  const { auth } = useEntry('app');
  const api = useApi();
  const { desktop } = useLayout();
  const nav = useNavigation<Nav>();
  const home = useQuery({ queryKey: qk.artist.home, queryFn: () => api.artist.home(), enabled: !!auth.token });
  const me = useQuery({ queryKey: qk.artist.me, queryFn: () => api.artist.me(), enabled: !!auth.token });
  const data = home.data;
  const demo = !data || data.firstDay || data.kpis.some((kpi) => kpi.metric.demo);
  const title = data?.firstDay && me.data ? `Welcome, ${me.data.name}` : data?.greeting ?? '';

  return (
    <Shell>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <ScreenState loading={home.isLoading} error={home.isError ? errorText(home.error) : null} onRetry={() => { void home.refetch(); }}>
          {data ? (
            <View style={{ gap: 12 }}>
              <View>
                <Text style={type.h1}>{title}</Text>
                <Text style={type.caption}>{data.dateLabel}{demo ? ' · Demo data' : ''}</Text>
              </View>
              {data.firstDay ? <FirstDay data={data} /> : <Established data={data} onOpen={(id) => nav.navigate('Show', { id })} onSong={(id) => nav.navigate('Song', { id })} onNews={(id) => nav.navigate('NewsDetail', { id })} onFootage={() => nav.navigate('Footage')} />}
              <SignOutLink />
            </View>
          ) : null}
        </ScreenState>
      </ScrollView>
    </Shell>
  );
}

function FirstDay({ data }: { data: ArtistHome }) {
  const nav = useNavigation<Nav>();
  return (
    <View style={{ gap: 12 }}>
      {data.kpis.length === 0 ? <EmptyCard title="Your numbers arrive tomorrow" body="First sync runs at 06:00." /> : null}
      {data.nextShow ? <NextShow show={data.nextShow} onOpen={() => nav.navigate('Show', { id: data.nextShow!.id })} /> : <EmptyCard title="No shows yet" body="Booked shows appear here with the full day plan." />}
      {data.footage ? <FootageBlock footage={data.footage} onOpen={() => nav.navigate('Footage')} /> : <EmptyCard title="No footage yet" body="Clips from your first label show land here." />}
      {data.checklist ? (
        <Card>
          <Overline>Getting started</Overline>
          {data.checklist.map((item) => (
            <View key={item.label} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="check" color={item.done ? colors.good : colors.subtle} size={16} />
              <Text style={[type.small, { color: item.done ? colors.muted : colors.text }]}>{item.label}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

function Established({
  data, onOpen, onSong, onNews, onFootage,
}: {
  data: ArtistHome;
  onOpen: (id: string) => void;
  onSong: (id: string) => void;
  onNews: (id: string) => void;
  onFootage: () => void;
}) {
  const later = data.upcoming.slice(data.nextShow ? 1 : 0);
  return (
    <View style={{ gap: 12 }}>
      {data.nextShow ? <NextShow show={data.nextShow} onOpen={() => onOpen(data.nextShow!.id)} /> : <EmptyCard title="No shows yet" body="Booked shows appear here with the full day plan." />}
      {data.highlight ? (
        <Pressable onPress={() => { if (data.highlight?.trackId) onSong(data.highlight.trackId); }} style={{ borderWidth: 1, borderLeftWidth: 3, borderColor: colors.accent, backgroundColor: colors.surface, borderRadius: 12, padding: 12, flexDirection: 'row', gap: 10 }}>
          <Icon name="trend" color={colors.accent} size={18} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={type.smallStrong}>{data.highlight.title}</Text>
            <Text style={type.caption}>{data.highlight.body}</Text>
          </View>
        </Pressable>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {data.kpis.map((kpi) => (
          <KpiTile key={kpi.key} label={kpi.label} value={format.compact(kpi.metric.value)} change={changeText(kpi.metric.change)} />
        ))}
      </View>
      {data.footage ? <FootageBlock footage={data.footage} onOpen={onFootage} /> : null}
      {data.trend.weeks.length ? (
        <Card>
          <Overline>You against your usual week</Overline>
          <LineChart you={data.trend.weeks.map((w) => w.you)} compare={data.trend.weeks.map((w) => w.average)} labels={data.trend.weeks.map((w) => w.week)} />
          {data.trend.annotation ? <Text style={type.caption}>{data.trend.annotation}</Text> : null}
        </Card>
      ) : null}
      {later.length ? (
        <View style={{ gap: 8 }}>
          <Overline>Coming up</Overline>
          {later.map((item) => <ScheduleRow key={item.id} item={item} onPress={() => onOpen(item.id)} />)}
        </View>
      ) : null}
      {data.news.length ? (
        <View style={{ gap: 8 }}>
          <Overline>News about you</Overline>
          {data.news.map((item) => (
            <Pressable key={item.id} onPress={() => onNews(item.id)}>
              <Card>
                <Text style={type.smallStrong}>{item.headline}</Text>
                <Text style={type.caption}>{item.aiSummary}</Text>
              </Card>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function NextShow({ show, onOpen }: { show: NonNullable<ArtistHome['nextShow']>; onOpen: () => void }) {
  const date = showDateParts(show.startsAt);
  const soundcheck = show.dayPlan.find((row) => /soundcheck/i.test(row.title));
  const set = show.dayPlan.find((row) => /your set/i.test(row.title));
  const meta = [soundcheck ? `Soundcheck ${soundcheck.time}` : null, set ? `set ${set.time}` : show.setTime ? `set ${show.setTime}` : null].filter(Boolean).join(' · ');
  const ridersOk = show.riders.length > 0 && show.riders.every((rider) => rider.status === 'approved');
  return (
    <Card style={{ borderColor: colors.borderStrong }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[type.overline, { flex: 1 }]}>Next show · {inDaysLabel(show.inDays)}</Text>
        <Pressable onPress={onOpen}><Text style={[type.caption, { color: colors.accent }]}>Details ›</Text></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center' }}>
          <Text style={type.h1}>{date.day}</Text>
          <Text style={type.micro}>{date.month}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.h3}>{placeTitle(show)}</Text>
          {meta ? <Text style={type.caption}>{meta}</Text> : <Text style={type.caption}>{show.dateLabel}</Text>}
          {ridersOk ? (
            <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
              <Icon name="check" color={colors.good} size={12} />
              <Text style={[type.micro, { color: colors.good }]}>Riders approved</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function FootageBlock({ footage, onOpen }: { footage: NonNullable<ArtistHome['footage']>; onOpen: () => void }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[type.overline, { flex: 1 }]}>New footage · {footage.showLabel}</Text>
        <Pressable onPress={onOpen}><Text style={[type.caption, { color: colors.accent }]}>{footage.count} clips ›</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {footage.clips.map((clip) => (
          <Pressable key={clip.id} onPress={onOpen} style={{ width: 150, gap: 8 }}>
            <View style={{ width: '100%', aspectRatio: CLIP_THUMB_ASPECT_RATIO, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.purpleSurface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
              <ClipPoster url={clip.thumbUrl} />
              <Icon name="play" color={colors.text} />
              {clip.durationS != null ? (
                <View style={{ position: 'absolute', right: 8, bottom: 8, backgroundColor: '#00000099', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                  <Text style={type.micro}>{format.duration(clip.durationS)}</Text>
                </View>
              ) : null}
            </View>
            <Text style={type.caption}>{clip.title}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Card>
  );
}

export function ScheduleRow({ item, onPress }: { item: ScheduleItem; onPress: () => void }) {
  const date = showDateParts(item.startsAt);
  const tone = item.status === 'behind' ? 'warning' : 'accent';
  return (
    <Pressable onPress={onPress}>
      <Card>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <View style={{ width: 36, alignItems: 'center' }}>
            <Text style={type.h3}>{date.day}</Text>
            <Text style={type.micro}>{date.month}</Text>
          </View>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={type.smallStrong}>{placeTitle(item)}</Text>
            <Text style={type.micro}>{scheduleMeta(item)}</Text>
            <ProgressBar value={item.soldPct} tone={tone} />
            <Text style={type.micro}>{soldLine(item)}</Text>
          </View>
          <StatusBadge label={item.status === 'not_on_sale' ? 'Draft' : item.statusLabel} tone={badgeTone(item.status)} />
        </View>
      </Card>
    </Pressable>
  );
}
