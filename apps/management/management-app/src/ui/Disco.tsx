import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { DiscoQuery } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { range } from '../lib/format';
import type { Nav } from '../nav';
import { Icon } from './icons';
import { colors } from './tokens';
import { Button, Mascot, Row, ScreenState, Sheet, T } from './ui';

type Scope = Partial<{ eventId: string; artistId: string; releaseId: string; newsId: string }>;
export type AlertRef = { key: string; eventId: string | null; artistId: string | null; releaseId: string | null; newsId: string | null };
const Ctx = createContext<{ open: (a?: AlertRef) => void; count: number }>({ open: () => {}, count: 0 });
export const useDisco = () => useContext(Ctx);

const RANK = { high: 3, medium: 2, low: 1 } as const;
const bestOf = (l: { templateId: string; confidence: keyof typeof RANK; forecast: { high: number } }[]) =>
  [...l].sort((a, b) => RANK[b.confidence] - RANK[a.confidence] || b.forecast.high - a.forecast.high)[0]?.templateId;
const refScope = (a: AlertRef): Scope => (a.eventId ? { eventId: a.eventId } : a.releaseId ? { releaseId: a.releaseId } : a.newsId ? { newsId: a.newsId } : a.artistId ? { artistId: a.artistId } : {});

/**
 * Disco (phone 15:3703): a floating button on pages with an actionable alert, and a sheet with "What I see" and
 * suggestions from the action templates. Nothing is sent from here: "Prepare" makes a draft for review.
 */
export function DiscoHost({ scope, alerts, children }: { scope: Scope; alerts?: AlertRef[]; children: (fab: ReactNode) => ReactNode }) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<string>();
  const [picked, setPicked] = useState<Scope | null>(null);
  const scoped = Boolean(scope.eventId || scope.artistId || scope.releaseId || scope.newsId);
  const active: Partial<DiscoQuery> = picked ?? scope;
  const disco = useQuery({ queryKey: qk.management.disco(active), queryFn: () => api.m.disco(active), enabled: scoped || picked != null });
  const openPanel = useCallback((a?: AlertRef) => {
    const t = a ?? (scoped ? undefined : alerts?.[0]);
    if (t && !scoped) setPicked(refScope(t));
    setFocus(t?.key);
    setOpen(true);
  }, [alerts, scoped]);
  const count = scoped ? disco.data?.suggestionCount ?? 0 : alerts?.length ?? 0;
  const fab = count > 0 ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`Ask Disco, ${count} ${count === 1 ? 'suggestion' : 'suggestions'}`} onPress={() => openPanel()}
      style={{ position: 'absolute', right: 16, bottom: 92, width: 60, height: 60, borderRadius: 30, backgroundColor: colors.bg, borderWidth: 2, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Mascot size={34} />
      <View style={{ position: 'absolute', top: -4, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T v="micro" color="#fff">{count}</T></View>
    </Pressable>
  ) : null;
  return (
    <Ctx.Provider value={{ open: openPanel, count }}>
      {children(fab)}
      <Panel visible={open} onClose={() => setOpen(false)} data={disco.data} loading={disco.isPending && (scoped || picked != null)} error={disco.isError ? errorText(disco.error) : null} focus={focus} />
    </Ctx.Provider>
  );
}

function Panel({ visible, onClose, data, loading, error, focus }: {
  visible: boolean; onClose: () => void; data: Awaited<ReturnType<ReturnType<typeof useApi>['m']['disco']>> | undefined; loading: boolean; error: string | null; focus?: string;
}) {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const toast = useToast();
  const prepare = useMutation({
    mutationFn: (v: { templateId: string; alertKey: string; eventId: string | null; artistId: string | null }) =>
      api.m.draftCampaign({ templateId: v.templateId, alertKey: v.alertKey, eventId: v.eventId ?? undefined, artistId: v.artistId ?? undefined }),
    onSuccess: (c) => { onClose(); nav.navigate('Campaign', { id: c.id }); },
    onError: (e) => toast(errorText(e)),
  });
  const items = (data?.items ?? []).slice().sort((a, b) => Number(b.alert.key === focus) - Number(a.alert.key === focus));
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Row gap={10}><Mascot size={28} /><View style={{ flex: 1 }}><T v="h3">Disco</T><T v="caption">Suggestions for this page</T></View><Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close Disco"><Icon name="close" size={18} color={colors.muted} /></Pressable></Row>
      <ScreenState loading={loading} error={error} empty={!loading && !items.length ? 'Nothing needs action here.' : null}>
        {items.map((it) => {
          const best = bestOf(it.suggestions);
          return (
            <View key={it.alert.key} style={{ gap: 10 }}>
              {items.length > 1 ? <T v="smallStrong">{it.alert.title}</T> : null}
              <View style={{ backgroundColor: colors.bg, borderRadius: 12, padding: 12, gap: 6 }}>
                {it.whatISee.bullets.map((b) => <Row key={b} gap={8} style={{ alignItems: 'flex-start' }}><View style={{ marginTop: 3 }}><Icon name="spark" size={11} color={colors.accent} /></View><T v="small" style={{ flex: 1 }}>{b}</T></Row>)}
                <T v="micro">{it.whatISee.label}</T>
              </View>
              {it.suggestions.map((s) => (
                <View key={s.templateId} style={{ borderWidth: 1, borderColor: s.templateId === best ? colors.accent : colors.borderStrong, backgroundColor: s.templateId === best ? colors.accentSoft : colors.surface2, borderRadius: 12, padding: 14, gap: 6 }}>
                  <T v="bodyStrong">{s.title}</T>
                  <T v="caption">{s.subtitle}</T>
                  {s.benchmark ? <T v="micro">{s.benchmark}</T> : null}
                  <Row style={{ marginTop: 4 }}>
                    <T v="caption" color={colors.good} style={{ flex: 1 }}>{range(s.forecast.low, s.forecast.high, s.forecast.unit)} · {s.confidence}</T>
                    <Button small label={prepare.isPending && prepare.variables?.templateId === s.templateId ? 'Preparing…' : 'Prepare'} icon="spark" tone={s.templateId === best ? 'primary' : 'secondary'} disabled={prepare.isPending}
                      onPress={() => prepare.mutate({ templateId: s.templateId, alertKey: it.alert.key, eventId: s.eventId ?? it.alert.eventId, artistId: it.alert.artistId })} />
                  </Row>
                </View>
              ))}
            </View>
          );
        })}
        <Pressable onPress={() => { onClose(); nav.navigate('Templates'); }}><T v="small" color={colors.accent}>Disco builds actions from your templates. Edit action templates →</T></Pressable>
        <T v="caption" style={{ textAlign: 'center' }}>Only actions this app can run. Nothing is sent without your review.</T>
      </ScreenState>
    </Sheet>
  );
}
