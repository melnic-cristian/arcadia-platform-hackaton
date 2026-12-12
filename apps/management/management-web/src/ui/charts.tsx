import type { ReactNode } from 'react';

type Pt = { x: number; y: number | null };

/** A line chart drawn in SVG: the "you" series in lime, compare series dashed grey (DESIGN §2). Values are scaled per chart. */
export function LineChart({ series, height = 140, ticks, max: fixedMax, note }: {
  series: { points: (number | null)[]; compare?: boolean; dashed?: boolean; color?: string }[];
  height?: number; ticks?: string[]; max?: number; note?: ReactNode;
}) {
  const w = 700;
  const all = series.flatMap((s) => s.points.filter((v): v is number => v != null));
  const max = fixedMax ?? Math.max(1, ...all) * 1.08;
  const n = Math.max(2, ...series.map((s) => s.points.length));
  const path = (pts: Pt[]) => {
    let d = '';
    let pen = false;
    for (const p of pts) {
      if (p.y == null) { pen = false; continue; }
      const X = (p.x / (n - 1)) * w;
      const Y = height - (p.y / max) * (height - 6) - 3;
      d += `${pen ? 'L' : 'M'}${X.toFixed(1)} ${Y.toFixed(1)} `;
      pen = true;
    }
    return d;
  };
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }} role="img">
        {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={w} y1={height * g} y2={height * g} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
        {series.map((s, i) => (
          <path key={i} d={path(s.points.map((y, x) => ({ x, y })))} fill="none" stroke={s.color ?? (s.compare ? 'var(--compare)' : 'var(--accent)')}
            strokeWidth={s.compare ? 1.6 : 2.6} strokeDasharray={s.dashed ? '6 5' : undefined} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        ))}
      </svg>
      {ticks?.length ? <div className="chart-ticks">{ticks.map((t, i) => <span key={i} className="micro">{t}</span>)}</div> : null}
      {note ? <p className="small warning" style={{ marginTop: 10 }}>{note}</p> : null}
    </div>
  );
}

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
