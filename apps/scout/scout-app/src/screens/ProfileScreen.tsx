import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { ProspectProfile } from '@contracts/scout';
import {
  CONTACTS_NOTE, compactValue, confidenceText, contactIcon, dayMonth, errorText, metricChange, MOVABLE_STAGES, orderedMetrics,
  profileSub, releaseMeta, scoreText, STAGE_LABEL, verdictTone,
} from '@shared/copy';
import { useEntry } from '../lib/guard';
import { compareStore, useScoutAction, useWatchToggle } from '../lib/actions';
import type { Nav, RootParamList } from '../nav';
import { Icon } from '../ui/icons';
import { BackButton, Shell } from '../ui/shell';
import { colors } from '../ui/tokens';
import { AiTag, Avatar, Bullets, Button, Card, KpiTile, LineChart, Overline, PageHead, ScoreBox, ScreenState, type } from '../ui/ui';

export function ProfileScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const { id } = useRoute<RouteProp<RootParamList, 'Profile'>>().params;
  const profile = useQuery({ queryKey: qk.scout.prospect(id), queryFn: () => api.scout.prospect(id) });
  const card = useQuery({ queryKey: qk.scout.card(id), queryFn: () => api.scout.card(id) });
  const watch = useWatchToggle();
  const [menu, setMenu] = useState(false);
  const setStage = useScoutAction((a, stage: (typeof MOVABLE_STAGES)[number] | null) => a.scout.setStage(id, { stage }), () => setMenu(false));
  const p = profile.data;

  return (
    <Shell>
      <ScreenState loading={profile.isPending} error={profile.isError ? errorText(profile.error) : null} onRetry={() => { void profile.refetch(); }}>
        {p ? (
          <>
            <PageHead
              title={p.pseudonym}
              sub={profileSub(p)}
              demo={p.demo}
              left={<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><BackButton onPress={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Discover'))} /><Avatar initials={p.initials} size={44} /></View>}
              right={<ScoreBox score={scoreText(p.score)} big />}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button small tone="secondary" icon={p.watching ? 'star-on' : 'star'} label={p.watching ? 'Watching' : 'Watch'} onPress={() => watch.mutate(p)} />
              <Button small tone="secondary" icon="plus" label="Add to compare" onPress={() => nav.navigate('Compare', { ids: compareStore.add(p.id).join(',') })} />
              {p.stage === 'signed' ? <Button small label="Signed" icon="check" disabled onPress={() => undefined} />
                : !p.stage || p.stage === 'passed' ? <Button small icon="plus" label="Add to pipeline" disabled={setStage.isPending} onPress={() => setStage.mutate('discovered')} />
                : <Button small icon="chev-down" label={STAGE_LABEL[p.stage]} onPress={() => setMenu((m) => !m)} />}
            </View>
            {menu && p.stage && p.stage !== 'signed' && p.stage !== 'passed' ? (
              <Card>
                <Overline>Pipeline stage</Overline>
                {MOVABLE_STAGES.map((s) => (
                  <Pressable key={s} onPress={() => (p.stage === s ? setMenu(false) : setStage.mutate(s))} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
                    <Text style={[type.small, { flex: 1 }]}>{STAGE_LABEL[s]}</Text>
                    {p.stage === s ? <Text style={type.micro}>{p.stageSince ? `since ${dayMonth(p.stageSince)}  ` : ''}</Text> : null}
                    {p.stage === s ? <Icon name="check" color={colors.accent} size={14} /> : null}
                  </Pressable>
                ))}
                <Pressable onPress={() => { setMenu(false); nav.navigate('Sign', { id: p.id }); }} style={{ flexDirection: 'row', gap: 8, paddingVertical: 8 }}><Icon name="check" color={colors.good} size={14} /><Text style={[type.small, { color: colors.good }]}>Mark as signed…</Text></Pressable>
                <Pressable onPress={() => { setMenu(false); nav.navigate('Outreach', { id: p.id }); }} style={{ flexDirection: 'row', gap: 8, paddingVertical: 8 }}><Icon name="pencil" size={14} /><Text style={type.small}>Log outreach…</Text></Pressable>
                <Pressable onPress={() => setStage.mutate(null)} style={{ flexDirection: 'row', gap: 8, paddingVertical: 8 }}><Icon name="trash" color={colors.danger} size={14} /><Text style={[type.small, { color: colors.danger }]}>Remove from pipeline</Text></Pressable>
              </Card>
            ) : null}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {orderedMetrics(p.metrics).slice(0, 5).map(({ key, metric }) => (
                <KpiTile key={key} label={metric.label} value={compactValue(metric, key)} sub={metricChange(metric)} tone={metric.change != null && metric.change < 0 ? 'danger' : 'good'} foot={metric.source} />
              ))}
            </View>
            <Series p={p} />
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={type.smallStrong}>Why this one, why now</Text>
                {p.why.ai ? <AiTag /> : <Text style={type.micro}>{p.why.label}</Text>}
              </View>
              <Bullets items={p.why.bullets} />
            </Card>
            <Card>
              <Text style={type.smallStrong}>Likely contact methods</Text>
              {card.data?.contacts.length === 0 ? <Text style={type.caption}>No public contact found yet.</Text> : null}
              {card.data?.contacts.map((c) => (
                <View key={`${c.kind}-${c.display}`} style={{ flexDirection: 'row', gap: 10 }}>
                  <Icon name={contactIcon(c.kind)} color={colors.muted} size={16} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={type.smallStrong} selectable>{c.display}</Text>
                    <Text style={type.micro}>{c.label} · {c.source} · {confidenceText(c.confidence)}</Text>
                  </View>
                </View>
              ))}
              <Text style={[type.micro, { color: colors.subtle }]}>{CONTACTS_NOTE}</Text>
            </Card>
            <Releases p={p} />
            <LabelCheck p={p} />
          </>
        ) : null}
      </ScreenState>
    </Shell>
  );
}

function Series({ p }: { p: ProspectProfile }) {
  const s = p.series;
  if (!s || s.points.length < 2) return <Card><Text style={type.smallStrong}>Growth over 90 days</Text><Text style={type.caption}>Not enough daily data yet.</Text></Card>;
  const n = s.points.length;
  return (
    <Card>
      <Text style={type.smallStrong}>{s.label}, last {n} days</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 10, height: 3, backgroundColor: colors.accent }} /><Text style={type.micro}>{p.pseudonym}</Text></View>
        {s.median.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 10, height: 3, backgroundColor: colors.chartCompare }} /><Text style={type.micro}>Median tracked artist</Text></View> : null}
      </View>
      <LineChart you={s.points.map((x) => x.value)} compare={s.median.map((x) => x.value)} ticks={[`${n} days ago`, `${Math.round(n / 2)} days`, 'Today']}
        labels={s.points.map((x) => new Date(x.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))} names={[p.pseudonym, 'Median tracked artist']} />
      {s.annotation ? <Text style={[type.caption, { color: colors.warning }]}>{s.annotation.text}</Text> : null}
    </Card>
  );
}

function Releases({ p }: { p: ProspectProfile }) {
  return (
    <Card>
      <Overline>Releases · last 6 months</Overline>
      {p.releases.length ? p.releases.slice(0, 6).map((r) => (
        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: colors.purpleSurface, alignItems: 'center', justifyContent: 'center' }}><Icon name="music" color={colors.purpleText} size={16} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={type.smallStrong}>{r.title}</Text>
            <Text style={type.micro}>{releaseMeta(r)}{r.demo ? ' · demo' : ''}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={type.smallStrong}>{r.plays != null ? format.compact(r.plays) : '—'}</Text>
            {r.playsGrowthPct != null ? <Text style={[type.micro, { color: r.playsGrowthPct >= 0 ? colors.good : colors.danger }]}>{format.signedPercent(r.playsGrowthPct)}</Text> : null}
          </View>
        </View>
      )) : <Text style={type.caption}>No releases found.</Text>}
    </Card>
  );
}

function LabelCheck({ p }: { p: ProspectProfile }) {
  const tone = verdictTone(p.labelVerdict);
  const c = tone === 'good' ? colors.good : tone === 'danger' ? colors.danger : colors.warning;
  return (
    <Card>
      <Overline>Why we think they're unsigned</Overline>
      {p.labelEvidence.map((e) => (
        <View key={e.source} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <Text style={type.caption}>{e.source}</Text>
          <Text style={[type.caption, { color: colors.text, flexShrink: 1, textAlign: 'right' }]}>{e.finding}</Text>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={tone === 'good' ? 'check' : 'info'} color={c} size={14} />
        <Text style={[type.smallStrong, { color: c }]}>{p.labelVerdict}</Text>
      </View>
    </Card>
  );
}
