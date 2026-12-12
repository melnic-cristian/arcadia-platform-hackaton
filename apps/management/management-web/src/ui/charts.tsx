import { useState, type ReactNode } from 'react';

type Pt = { x: number; y: number | null };
type Series = { points: (number | null)[]; compare?: boolean; dashed?: boolean; color?: string; name?: string };

/**
 * A line chart drawn in SVG: the "you" series in lime, compare series dashed grey (DESIGN §2). Values are scaled per chart.
 * Hover (or touch) shows a guide line, a dot on each series and a tooltip with the exact values at that point.
 */
export function LineChart({ series, height = 140, ticks, max: fixedMax, note, labels, format = defaultFormat }: {
  series: Series[];
  height?: number; ticks?: string[]; max?: number; note?: ReactNode;
  /** One label per point, shown in the tooltip (for example the date). */
  labels?: string[];
  format?: (v: number) => string;
}) {
  const w = 700;
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.points.filter((v): v is number => v != null));
  const max = fixedMax ?? Math.max(1, ...all) * 1.08;
  const n = Math.max(2, ...series.map((s) => s.points.length));
  const yOf = (v: number) => height - (v / max) * (height - 6) - 3;
  const path = (pts: Pt[]) => {
    let d = '';
    let pen = false;
    for (const p of pts) {
      if (p.y == null) { pen = false; continue; }
      const X = (p.x / (n - 1)) * w;
      d += `${pen ? 'L' : 'M'}${X.toFixed(1)} ${yOf(p.y).toFixed(1)} `;
      pen = true;
    }
    return d;
  };
  const colorOf = (s: Series) => s.color ?? (s.compare ? 'var(--compare)' : 'var(--accent)');
  const pick = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setHover(Math.round(f * (n - 1)));
  };
  const rows = hover == null ? [] : series
    .map((s, i) => ({ s, i, v: s.points[hover] }))
    .filter((r): r is { s: Series; i: number; v: number } => r.v != null)
    .reverse();
  const left = hover == null ? 0 : (hover / (n - 1)) * 100;
  return (
    <div>
      <div className="chart-hover" style={{ position: 'relative', height }}
        onMouseMove={(e) => pick(e.clientX, e.currentTarget)} onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => pick(e.touches[0]!.clientX, e.currentTarget)} onTouchMove={(e) => pick(e.touches[0]!.clientX, e.currentTarget)} onTouchEnd={() => setHover(null)}>
        <svg className="chart" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height, display: 'block' }} role="img">
          {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={w} y1={height * g} y2={height * g} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          {series.map((s, i) => (
            <path key={i} d={path(s.points.map((y, x) => ({ x, y })))} fill="none" stroke={colorOf(s)}
              strokeWidth={s.compare ? 1.6 : 2.6} strokeDasharray={s.dashed ? '6 5' : undefined} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          ))}
        </svg>
        {hover != null && rows.length ? (
          <>
            <div className="chart-guide" style={{ left: `${left}%` }} />
            {rows.map((r) => <div key={r.i} className="chart-dot" style={{ left: `${left}%`, top: `${(yOf(r.v) / height) * 100}%`, background: colorOf(r.s) }} />)}
            <div className="chart-tip" style={{ left: `${left}%`, transform: `translateX(${left > 70 ? 'calc(-100% - 12px)' : '12px'})` }}>
              {labels?.[hover] ? <div className="chart-tip-label">{labels[hover]}</div> : null}
              {rows.map((r) => (
                <div key={r.i} className="chart-tip-row"><i style={{ background: colorOf(r.s) }} /><span>{r.s.name ?? (r.s.compare ? 'Compare' : 'Value')}</span><b>{format(r.v)}</b></div>
              ))}
            </div>
          </>
        ) : null}
      </div>
      {ticks?.length ? <div className="chart-ticks">{ticks.map((t, i) => <span key={i} className="micro">{t}</span>)}</div> : null}
      {note ? <p className="small warning" style={{ marginTop: 10 }}>{note}</p> : null}
    </div>
  );
}

const defaultFormat = (v: number) => (Math.abs(v) >= 10_000 ? new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(v).toUpperCase() : new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format(v));

/** Stacked bars (streaming by channel). */
export function StackedBars({ bars, keys, height = 150 }: { bars: { label: string; values: number[] }[]; keys: { label: string; color: string }[]; height?: number }) {
  const max = Math.max(1, ...bars.map((b) => b.values.reduce((a, v) => a + v, 0)));
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height }}>
        {bars.map((b) => (
          <div key={b.label} title={b.label} style={{ flex: 1, display: 'flex', flexDirection: 'column-reverse', height: '100%', minWidth: 0 }}>
            {b.values.map((v, i) => <div key={i} style={{ height: `${(v / max) * 100}%`, background: keys[i]?.color, borderRadius: i === b.values.length - 1 ? '3px 3px 0 0' : 0 }} />)}
          </div>
        ))}
      </div>
      <div className="chart-ticks">{bars.filter((_, i) => i % Math.ceil(bars.length / 6) === 0).map((b) => <span key={b.label} className="micro">{b.label}</span>)}</div>
      <div className="legend" style={{ marginTop: 8 }}>{keys.map((k) => <span key={k.label}><i style={{ background: k.color }} />{k.label}</span>)}</div>
    </div>
  );
}

/** Every Nth label from a long axis, so ticks never crowd. */
export function pickTicks(labels: string[], count = 4): string[] {
  if (labels.length <= count) return labels;
  const step = (labels.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => labels[Math.round(i * step)] ?? '');
}
