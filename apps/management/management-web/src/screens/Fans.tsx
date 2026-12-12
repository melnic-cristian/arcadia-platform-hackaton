import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText, useApi, useToast } from '../lib/api';
import { useFilters } from '../lib/filters';
import { f, lei, num, pct } from '../lib/format';
import { FilterBar } from '../ui/Filters';
import { Shell } from '../ui/Shell';
import { TopActions } from '../ui/TopBar';
import { AiLine, Button, KpiTile, PageHead, ScreenState, ShareRow } from '../ui/ui';
import { Icon } from '../ui/icons';

const TIER_COLOR: Record<string, string> = { Gold: 'var(--accent)', Silver: 'var(--purple-text)', Fan: 'var(--compare)' };

/**
 * Fans & loyalty (Figma 13:2955, phone 16:4296). "Clips shared" and "Reward Gold fans" are not built (not in the API);
 * the fifth KPI is "Following an artist". Most engaged fans are pseudonymous tags, never a city.
 */
export function FansPage() {
  const api = useApi();
  const toast = useToast();
  const navigate = useNavigate();
  const flt = useFilters({ period: 'quarter' });
  const q = useQuery({ queryKey: qk.management.fans(flt.query), queryFn: () => api.m.fans(flt.query) });
  const gold = useMutation({ mutationFn: () => api.m.goldOffer(), onSuccess: (c) => navigate(`/campaigns/${c.id}`), onError: (e) => toast(errorText(e)) });
  const d = q.data;
  const maxCity = Math.max(1, ...(d?.cities.map((c) => c.listeners) ?? [1]));
  return (
    <Shell>
      <div className="page">
        <PageHead title="Fans & loyalty" sub="Everything fans do in the Fan app, turned into insight" demo={d?.demoData} right={<TopActions />} />
        <FilterBar events={false} defaultPeriod="quarter" />
        <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
          {d ? (
            <>
              <div className="kpis five">
                <KpiTile label="Fan app users" value={f.compact(d.kpis.users.value)} sub={`+${num(d.kpis.users.newInPeriod)} new · ${d.filters.label.toLowerCase()}`} tone="good" />
                <KpiTile label="Active last 30 days" value={f.compact(d.kpis.active30.value)} sub={`${pct(d.kpis.active30.pct)} of users`} tone="good" />
                <KpiTile label="Repeat attendance" value={pct(d.kpis.repeat.pct)} sub="came to 2+ shows" tone="good" />
                <KpiTile label="Gold fans" value={f.number(d.kpis.gold.value)} sub={`${pct(d.kpis.gold.pct)} of users`} tone="good" />
                <KpiTile label="Following an artist" value={f.compact(d.kpis.following.value)} sub={`${pct(d.kpis.following.pct)} of users`} tone="good" />
              </div>
              <div className="cols">
                <div className="col">
                  <div className="card">
                    <h3 className="h3">Loyalty tiers</h3>
                    <div className="bar thick" style={{ display: 'flex', gap: 3, background: 'none' }}>
                      {d.tiers.map((t) => <span key={t.tier} style={{ width: `${t.sharePct}%`, background: TIER_COLOR[t.tier], display: 'block', borderRadius: 4 }} />)}
                    </div>
                    <div className="legend">{d.tiers.map((t) => <span key={t.tier}><i style={{ background: TIER_COLOR[t.tier], width: 8, height: 8, borderRadius: 4 }} />{t.tier} · {num(t.users)} · {pct(t.sharePct)}</span>)}</div>
                    <div style={{ overflowX: 'auto' }}>
                      <table className="data" style={{ minWidth: 520 }}>
                        <thead><tr><th>Tier</th><th>Shows a year</th><th>Add-on attach</th><th>Offer conversion</th><th>Avg. ticket spend</th></tr></thead>
                        <tbody>{d.tiers.map((t) => (
                          <tr key={t.tier}><td>{t.tier}</td><td className="num">{t.showsPerYear.toFixed(1)}</td><td className="num">{pct(t.addonAttachPct)}</td><td className="num">{t.offerConversionPct != null ? pct(t.offerConversionPct, 1) : '—'}</td><td className="num">{t.avgSpendLei != null ? lei(t.avgSpendLei) : '—'}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </div>
                  <div className="card">
                    <div className="row"><span className="overline grow">What Disco noticed</span><span className="micro">{d.insights.label}</span></div>
                    {d.insights.bullets.map((b) => <AiLine key={b}>{b}</AiLine>)}
                  </div>
                </div>
                <div className="col">
                  <div className="card">
                    <span className="overline">Top streaming cities · all artists</span>
                    {d.cities.map((c) => <ShareRow key={c.city} label={c.city} pct={(c.listeners / maxCity) * 100} value={f.compact(c.listeners)} />)}
                    <p className="micro">{d.citiesLabel}</p>
                  </div>
                  <div className="card">
                    <span className="overline">Most engaged fans</span>
                    {d.topFans.map((t) => (
                      <div key={t.tag} className="row"><span className="avatar-sm">{t.tier[0]}</span><div className="grow stack-xs"><span className="small-strong">Fan {t.tag.replace(/^FAN-/, '#')} · {t.tier}</span><span className="micro">{t.shows} shows · {t.addons} add-ons{t.upcoming ? ` · ${t.upcoming} upcoming` : ''}</span></div></div>
                    ))}
                    <p className="micro">Fan IDs are pseudonymous. Personal data stays in the Fan app.</p>
                  </div>
                  <Button disabled={gold.isPending} onClick={() => gold.mutate()}><Icon name="star" size={16} />{gold.isPending ? 'Preparing…' : 'Create Gold-only offer'}</Button>
                </div>
              </div>
            </>
          ) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}
