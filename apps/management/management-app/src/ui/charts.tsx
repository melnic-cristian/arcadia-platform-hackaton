import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { colors, fonts } from './tokens';
import { Row, T } from './ui';

/** Line chart: lime "you" series, dashed grey compare series (DESIGN §2). */
export function LineChart({ series, height = 130, ticks, max: fixedMax, note, labels, format = chartNumber }: {
  series: { points: (number | null)[]; compare?: boolean; dashed?: boolean; color?: string; name?: string }[]; height?: number; ticks?: string[]; max?: number; note?: ReactNode;
  /** One label per point, shown in the touch readout. */
  labels?: string[]; format?: (v: number) => string;
}) {
  const [w, setW] = useState(300);
  const all = series.flatMap((s) => s.points.filter((v): v is number => v != null));
  const max = fixedMax ?? Math.max(1, ...all) * 1.08;
  const n = Math.max(2, ...series.map((s) => s.points.length));
  const path = (pts: (number | null)[]) => {
    let d = ''; let pen = false;
    pts.forEach((y, x) => {
      if (y == null) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${((x / (n - 1)) * (w - 4) + 2).toFixed(1)} ${(height - (y / max) * (height - 8) - 4).toFixed(1)} `; pen = true;
    });
    return d;
  };
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ height }}>
        <Svg width={w} height={height}>
          {[0.25, 0.5, 0.75].map((g) => <Line key={g} x1={0} x2={w} y1={height * g} y2={height * g} stroke={colors.border} strokeWidth={1} />)}
          {series.map((s, i) => <Path key={i} d={path(s.points)} fill="none" stroke={s.color ?? (s.compare ? colors.compare : colors.accent)} strokeWidth={s.compare ? 1.6 : 2.6} strokeDasharray={s.dashed ? '6 5' : undefined} strokeLinejoin="round" strokeLinecap="round" />)}
        </Svg>
        <ChartTouch width={w} height={height} n={n} x={(i) => (i / (n - 1)) * (w - 4) + 2} label={(i) => labels?.[i] ?? null} format={format}
          rows={series.map((s) => ({ name: s.name ?? (s.compare ? 'Compare' : 'Value'), color: s.color ?? (s.compare ? colors.compare : colors.accent), values: s.points, y: (v: number) => height - (v / max) * (height - 8) - 4 }))} />
      </View>
      {ticks?.length ? <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>{ticks.map((t, i) => <T key={i} v="micro">{t}</T>)}</Row> : null}
      {note ? <T v="small" color={colors.warning} style={{ marginTop: 8 }}>{note}</T> : null}
    </View>
  );
}

/** Touch readout for a line chart: press and drag to see a guide line, a dot per series and the exact values. */
function ChartTouch({ width, height, n, x, rows, label, format }: {
  width: number; height: number; n: number; x: (i: number) => number; label: (i: number) => string | null; format: (v: number) => string;
  rows: { name: string; color: string; values: (number | null)[]; y: (v: number) => number }[];
}) {
  const [i, setI] = useState<number | null>(null);
  const pick = (lx: number) => setI(Math.round(Math.min(1, Math.max(0, lx / Math.max(1, width))) * Math.max(1, n - 1)));
  const at = i == null ? [] : rows.map((r, k) => ({ ...r, k, v: r.values[i] ?? null })).filter((r): r is typeof r & { v: number } => r.v != null);
  const left = i == null ? 0 : x(i);
  const tipW = 176;
  return (
    <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => true}
      onResponderGrant={(e) => pick(e.nativeEvent.locationX)} onResponderMove={(e) => pick(e.nativeEvent.locationX)}
      onResponderRelease={() => setI(null)} onResponderTerminate={() => setI(null)}>
      {i != null && at.length ? (
        <>
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left, width: 1, backgroundColor: colors.borderStrong }} />
          {at.map((r) => <View key={r.k} pointerEvents="none" style={{ position: 'absolute', left: left - 5, top: r.y(r.v) - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: r.color, borderWidth: 2, borderColor: colors.surface }} />)}
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: left > width * 0.55 ? Math.max(0, left - tipW - 10) : Math.min(width - tipW, left + 10), width: tipW, padding: 8, borderRadius: 10, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.borderStrong, gap: 3 }}>
            {label(i) ? <Text style={[TIP_TEXT, { color: colors.muted, fontWeight: '600' }]}>{label(i)}</Text> : null}
            {[...at].reverse().map((r) => (
              <View key={r.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: r.color }} />
                <Text style={[TIP_TEXT, { flex: 1, color: colors.muted }]} numberOfLines={1}>{r.name}</Text>
                <Text style={[TIP_TEXT, { color: colors.text, fontWeight: '700' }]}>{format(r.v)}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

const chartNumber = (v: number) => {
  const a = Math.abs(v);
  const r = (x: number) => (Math.round(x * 10) / 10).toString();
  return a >= 1e6 ? `${r(v / 1e6)}M` : a >= 1e4 ? `${r(v / 1e3)}K` : r(v);
};

const TIP_TEXT = { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 } as const;

export function StackedBars({ bars, keys, height = 130 }: { bars: { label: string; values: number[] }[]; keys: { label: string; color: string }[]; height?: number }) {
  const [w, setW] = useState(300);
  const max = Math.max(1, ...bars.map((b) => b.values.reduce((a, v) => a + v, 0)));
  const bw = bars.length ? (w - (bars.length - 1) * 4) / bars.length : 0;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ gap: 6 }}>
      <Svg width={w} height={height}>
        {bars.map((b, i) => {
          let y = height;
          return b.values.map((v, j) => { const h = (v / max) * height; y -= h; return <Rect key={`${i}-${j}`} x={i * (bw + 4)} y={y} width={bw} height={h} fill={keys[j]?.color} />; });
        })}
      </Svg>
      <Row style={{ justifyContent: 'space-between' }}>{pickTicks(bars.map((b) => b.label), 4).map((t, i) => <T key={i} v="micro">{t}</T>)}</Row>
      <Row gap={12} style={{ flexWrap: 'wrap' }}>{keys.map((k) => <Row key={k.label} gap={4}><View style={{ width: 10, height: 3, backgroundColor: k.color }} /><T v="micro">{k.label}</T></Row>)}</Row>
    </View>
  );
}

export function Legend({ items }: { items: { label: string; compare?: boolean }[] }) {
  return <Row gap={12} style={{ flexWrap: 'wrap' }}>{items.map((i) => <Row key={i.label} gap={4}><View style={{ width: 10, height: 3, backgroundColor: i.compare ? colors.compare : colors.accent }} /><T v="micro">{i.label}</T></Row>)}</Row>;
}

export function pickTicks(labels: string[], count = 4): string[] {
  if (labels.length <= count) return labels;
  const step = (labels.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => labels[Math.round(i * step)] ?? '');
}
