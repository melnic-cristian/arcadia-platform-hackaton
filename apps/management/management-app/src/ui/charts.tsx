import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { colors } from './tokens';
import { Row, T } from './ui';

/** Line chart: lime "you" series, dashed grey compare series (DESIGN §2). */
export function LineChart({ series, height = 130, ticks, max: fixedMax, note }: {
  series: { points: (number | null)[]; compare?: boolean; dashed?: boolean; color?: string }[]; height?: number; ticks?: string[]; max?: number; note?: ReactNode;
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
      <Svg width={w} height={height}>
        {[0.25, 0.5, 0.75].map((g) => <Line key={g} x1={0} x2={w} y1={height * g} y2={height * g} stroke={colors.border} strokeWidth={1} />)}
        {series.map((s, i) => <Path key={i} d={path(s.points)} fill="none" stroke={s.color ?? (s.compare ? colors.compare : colors.accent)} strokeWidth={s.compare ? 1.6 : 2.6} strokeDasharray={s.dashed ? '6 5' : undefined} strokeLinejoin="round" strokeLinecap="round" />)}
      </Svg>
      {ticks?.length ? <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>{ticks.map((t, i) => <T key={i} v="micro">{t}</T>)}</Row> : null}
      {note ? <T v="small" color={colors.warning} style={{ marginTop: 8 }}>{note}</T> : null}
    </View>
  );
}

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
