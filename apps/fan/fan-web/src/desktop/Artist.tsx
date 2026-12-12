import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FanEvent } from '@contracts/fan';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { dateMedium, initials, plural } from '@shared/format';
import type { RootParams } from '../navigation/types';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { length } from './Moments';
import { deskStyles as d, DesktopShell, Panel, TwoColumns } from './Shell';
import { artistCover, artistPhoto, releaseCover } from '@ui/photos';

type Tab = 'shows' | 'moments' | 'about';
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Artist · desktop (76:958). Genre tags, "signed since", show alerts and "Fans also follow" are not in the API:
 * the header shows genre and followers, the stats are counted from the upcoming shows, and the last card lists the
 * label's other artists.
 */
export function ArtistDesktop() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { id } = useRoute<RouteProp<RootParams, 'Artist'>>().params;
  const [tab, setTab] = useState<Tab>('shows');
  const q = useQuery({ queryKey: qk.fan.artist(id), queryFn: () => api.fan.artist(id) });
  const artists = useQuery({ queryKey: qk.fan.artists, queryFn: api.fan.artists });
  const loyalty = useQuery({ queryKey: qk.fan.loyalty, queryFn: api.fan.loyalty });
  const footage = useQuery({ queryKey: ['footage', 'mine'], queryFn: () => api.footage.mine() });
  const tickets = useQuery({ queryKey: qk.fan.tickets('upcoming'), queryFn: () => api.fan.tickets('upcoming') });
  const follow = useMutation({
    mutationFn: ({ artistId, on }: { artistId: string; on: boolean }) => (on ? api.fan.unfollow(artistId) : api.fan.follow(artistId)),
    onSuccess: () => {
      for (const key of [qk.fan.artist(id), qk.fan.artists, qk.fan.home, ['fan', 'events'], ['fan', 'event']]) void qc.invalidateQueries({ queryKey: key });
    },
  });
  const back = { label: 'Back', onPress: () => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs', { screen: 'Calendar' })) };

  if (q.isPending) return <DesktopShell nav="Calendar" back={back} title="Artists"><Skeleton rows={2} height={200} /></DesktopShell>;
  if (q.isError) return <DesktopShell nav="Calendar" back={back} title="Artists"><ErrorState error={q.error} onRetry={() => q.refetch()} /></DesktopShell>;
  const a = q.data;
  const cities = new Set(a.upcoming.map((e) => e.city));
  const moments = (footage.data?.shows ?? []).filter((s) => s.label.startsWith(`${a.name} live`)).flatMap((s) => s.items.map((i) => ({ ...i, showId: s.showId })));
  const others = (artists.data ?? []).filter((x) => x.id !== a.id && !x.following).slice(0, 3);
  const openTicket = (e: FanEvent) => {
    const t = tickets.data?.find((g) => g.event.id === e.id)?.tickets[0]?.id;
    if (t) nav.navigate('Ticket', { id: t });
    else nav.navigate('Tabs', { screen: 'Tickets' });
  };

  const shows = (
    <>
      <Text variant="h3">Upcoming shows</Text>
      {a.upcoming.length ? a.upcoming.map((e) => (
        <Pressable key={e.id} accessibilityRole="link" accessibilityLabel={`${e.venue}, ${e.weekday} ${e.day} ${e.month}`} onPress={() => nav.navigate('Event', { id: e.id })}
          style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [d.row, hovered && s.hover]}>
          <View style={d.dateBox}>
            <Text variant="micro" tone="muted">{e.weekday.toUpperCase()}</Text>
            <Text variant="h3" tone="accent">{e.day}</Text>
            <Text variant="micro" tone="muted">{e.month.toUpperCase()}</Text>
          </View>
          <Text variant="bodyStrong" numberOfLines={1} style={s.flex}>{[`${e.venue}, ${e.city}`, e.title].filter(Boolean).join(' · ')}</Text>
          {e.owned ? <Chip label={plural(e.owned, 'ticket')} state="default" /> : e.offer ? <Chip label={e.offer.title} state="accent" /> : e.presale ? <Chip label="Presale" state="accent" /> : e.soldOut ? <Chip label="Sold out" state="default" /> : null}
          {e.owned ? <Button label="Open ticket" style={s.btn} onPress={() => openTicket(e)} />
            : e.offer ? <Button label="See offer" kind="secondary" style={s.btn} onPress={() => nav.navigate('Offer', { id: e.offer!.id })} />
              : <Button label={e.soldOut ? 'Sold out' : 'Get tickets'} kind="secondary" disabled={e.soldOut} style={s.btn} onPress={() => nav.navigate('Event', { id: e.id })} />}
        </Pressable>
      )) : <Text variant="small" tone="muted">No shows announced yet. Follow to hear first.</Text>}
    </>
  );
  const momentsBlock = (all: boolean) => (
    <>
      <View style={d.between}>
        <Text variant="h3">Your moments with {a.name}</Text>
        {!all && moments.length ? <Pressable accessibilityRole="link" onPress={() => setTab('moments')}><Text variant="smallStrong" tone="purple">See all</Text></Pressable> : null}
      </View>
      {moments.length ? (
        <View style={s.thumbs}>
          {(all ? moments : moments.slice(0, 3)).map((m) => (
            <Pressable key={`${m.mediaId}-${m.tStart}`} accessibilityRole="button" accessibilityLabel={`Moment, ${length(m)}`} onPress={() => nav.navigate('Tabs', { screen: 'Moments' })} style={s.thumb}>
              {m.thumbUrl ? <Image source={{ uri: m.thumbUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
              <View style={s.len}><Text variant="micro">{length(m)}</Text></View>
            </Pressable>
          ))}
        </View>
      ) : <Text variant="small" tone="muted">When you are matched in footage from a {a.name} show you attended, it shows up here.</Text>}
    </>
  );
  const about = (
    <>
      <Text variant="h3">About</Text>
      <Text variant="body" tone="muted">{a.bio ?? `${a.name} is an Arcadia Sound artist.`}</Text>
      {a.latestRelease ? (
        <Panel style={s.release}>
          <Tile label="Cover" style={s.cover} image={releaseCover(a.id)} />
          <View style={s.flex}>
            <Text variant="bodyStrong">{a.latestRelease.title}</Text>
            <Text variant="caption" tone="muted">{cap(a.latestRelease.kind)} · {dateMedium(a.latestRelease.releasedOn)}</Text>
          </View>
          <Icon name="music" />
        </Panel>
      ) : null}
    </>
  );

  return (
    <DesktopShell nav="Calendar" back={back} title="Artists" subtitle={a.name}>
      <Tile label={initials(a.name)} height={artistCover(a.id) ? undefined : 170} style={[s.cover170, artistCover(a.id) ? s.wide : null]} image={artistCover(a.id)} />
      <View style={s.head}>
        <Tile label={initials(a.name)} round={72} image={artistPhoto(a.id)} />
        <View style={s.flex}>
          <Text variant="h1">{a.name}</Text>
          <Text variant="small" tone="muted">{[a.genre, 'Arcadia Sound', a.followers ? plural(a.followers, 'follower') : null].filter(Boolean).join(' · ')}</Text>
        </View>
        <Button label={a.following ? 'Following' : `Follow ${a.name}`} kind={a.following ? 'secondary' : 'primary'} style={s.followBtn}
          loading={follow.isPending && follow.variables?.artistId === a.id} onPress={() => follow.mutate({ artistId: a.id, on: a.following })} />
      </View>
      <View style={s.tabs}>
        {(['shows', 'moments', 'about'] as Tab[]).map((t) => <Chip key={t} label={cap(t)} state={tab === t ? 'selected' : 'default'} onPress={() => setTab(t)} />)}
      </View>
      <TwoColumns rail={
        <>
          <Panel>
            <Text variant="h3">About</Text>
            <Text variant="small" tone="muted" numberOfLines={5}>{a.bio ?? `${a.name} is an Arcadia Sound artist.`}</Text>
            <View style={s.stats}>
              <View style={s.flex}><Text variant="h3" tone="accent">{a.upcoming.length}</Text><Text variant="caption" tone="muted">upcoming {a.upcoming.length === 1 ? 'show' : 'shows'}</Text></View>
              <View style={s.flex}><Text variant="h3" tone="accent">{cities.size}</Text><Text variant="caption" tone="muted">{cities.size === 1 ? 'city' : 'cities'} on tour</Text></View>
            </View>
          </Panel>
          {loyalty.data?.perks.length ? (
            <Panel tone="accent">
              <View style={s.perkHead}><Icon name="d-star-accent" /><Text variant="h3">Your {loyalty.data.tier} perks</Text></View>
              {loyalty.data.perks.map((p) => <View key={p} style={s.perk}><Icon name="d-check-14" /><Text variant="small" style={s.flex}>{p}</Text></View>)}
            </Panel>
          ) : null}
          {others.length ? (
            <Panel>
              <Text variant="h3">More Arcadia Sound artists</Text>
              {others.map((o) => (
                <View key={o.id} style={s.other}>
                  <Pressable accessibilityRole="link" onPress={() => nav.navigate('Artist', { id: o.id })} style={s.otherLink}>
                    <Tile label={initials(o.name)} round={36} image={artistPhoto(o.id)} />
                    <View style={s.flex}>
                      <Text variant="smallStrong">{o.name}</Text>
                      <Text variant="caption" tone="muted">{[o.genre, o.nextShow?.city].filter(Boolean).join(' · ')}</Text>
                    </View>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Follow ${o.name}`} onPress={() => follow.mutate({ artistId: o.id, on: false })} style={s.small}>
                    <Text variant="caption" tone="muted">Follow</Text>
                  </Pressable>
                </View>
              ))}
            </Panel>
          ) : null}
        </>
      }>
        {tab === 'shows' ? <>{shows}{momentsBlock(false)}</> : tab === 'moments' ? momentsBlock(true) : about}
      </TwoColumns>
    </DesktopShell>
  );
}

const s = StyleSheet.create({
  wide: { aspectRatio: 2, height: undefined, maxHeight: 360 },
  flex: { flex: 1, gap: 2 },
  hover: { borderColor: colors.borderStrong },
  cover170: { borderRadius: radius.cardLarge },
  head: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  followBtn: { alignSelf: 'auto', paddingHorizontal: 24, height: 46 },
  tabs: { flexDirection: 'row', gap: 8 },
  btn: { width: 136, height: 44, alignSelf: 'auto' },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  thumb: { flexBasis: '31%', flexGrow: 1, maxWidth: '33%', height: 96, borderRadius: radius.card, backgroundColor: colors.purpleSurface, borderWidth: 1, borderColor: colors.purpleBorder, overflow: 'hidden' },
  len: { position: 'absolute', right: 8, bottom: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.bgBase },
  release: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cover: { width: 52, height: 52, borderRadius: 10 },
  stats: { flexDirection: 'row', gap: 12 },
  perkHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  other: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  otherLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  small: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong },
});
