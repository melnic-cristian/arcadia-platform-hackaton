import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, radius, space } from './tokens';

export const type = StyleSheet.create({
  display: { fontFamily: 'Space Grotesk', fontWeight: '700', fontSize: 30, lineHeight: 33, color: colors.text },
  h1: { fontFamily: 'Space Grotesk', fontWeight: '700', fontSize: 26, lineHeight: 30, color: colors.text },
  h2: { fontFamily: 'Space Grotesk', fontWeight: '700', fontSize: 20, lineHeight: 24, color: colors.text },
  h3: { fontFamily: 'Space Grotesk', fontWeight: '500', fontSize: 17, lineHeight: 22, color: colors.text },
  kpi: { fontFamily: 'Space Grotesk', fontWeight: '700', fontSize: 24, lineHeight: 26, color: colors.text },
  body: { fontFamily: 'Inter', fontWeight: '400', fontSize: 14, lineHeight: 21, color: colors.text },
  bodyStrong: { fontFamily: 'Inter', fontWeight: '600', fontSize: 14, lineHeight: 20, color: colors.text },
  small: { fontFamily: 'Inter', fontWeight: '400', fontSize: 13, lineHeight: 19, color: colors.text },
  smallStrong: { fontFamily: 'Inter', fontWeight: '600', fontSize: 13, lineHeight: 18, color: colors.text },
  caption: { fontFamily: 'Inter', fontWeight: '500', fontSize: 12, lineHeight: 16, color: colors.muted },
  micro: { fontFamily: 'Inter', fontWeight: '500', fontSize: 11, lineHeight: 14, color: colors.muted },
  button: { fontFamily: 'Inter', fontWeight: '700', fontSize: 14, lineHeight: 17, color: colors.onAccent },
  overline: { fontFamily: 'Inter', fontWeight: '600', fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.muted },
});

export function Button({
  label, onPress, disabled, tone = 'primary',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'primary' | 'secondary' | 'ghost';
}) {
  const bg = tone === 'primary' ? colors.accent : tone === 'secondary' ? colors.surface2 : 'transparent';
  const color = tone === 'primary' ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{
        height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center',
        backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        borderWidth: tone === 'ghost' ? 0 : tone === 'secondary' ? 1 : 0,
        borderColor: colors.borderStrong, paddingHorizontal: 14,
      }]}
    >
      <Text style={[type.button, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label, value, onChangeText, secure, editable = true, placeholder, multiline, maxLength, email,
}: {
  label: string;
  value: string;
  onChangeText?: (v: string) => void;
  secure?: boolean;
  editable?: boolean;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  email?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.caption}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        secureTextEntry={secure}
        placeholder={placeholder}
        placeholderTextColor={colors.subtle}
        multiline={multiline}
        maxLength={maxLength}
        autoCapitalize={secure || email ? 'none' : 'sentences'}
        keyboardType={email ? 'email-address' : 'default'}
        autoComplete={email ? 'email' : secure ? 'password' : 'off'}
        autoCorrect={false}
        style={{
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: editable ? colors.borderStrong : colors.border,
          borderRadius: 10,
          padding: 12,
          color: colors.text,
          fontFamily: 'Inter',
          fontSize: 13,
          minHeight: multiline ? 88 : 44,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Overline({ children }: { children: string }) {
  return <Text style={type.overline}>{children}</Text>;
}

export function KpiTile({ label, value, change }: { label: string; value: string; change: string | null }) {
  const tone = !change || change === '0%' ? colors.muted : change.startsWith('+') ? colors.good : change.startsWith('−') || change.startsWith('-') ? colors.danger : colors.muted;
  return (
    <View style={styles.kpi}>
      <Text style={type.caption}>{label}</Text>
      <Text style={type.kpi}>{value}</Text>
      {change ? <Text style={[type.caption, { color: tone }]}>{change}</Text> : null}
    </View>
  );
}

const badgeTone = {
  good: { bg: colors.goodSoft, fg: colors.good },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
  accent: { bg: colors.accentSoft, fg: colors.accent },
  muted: { bg: colors.surface2, fg: colors.muted },
} as const;

export function StatusBadge({ label, tone }: { label: string; tone: keyof typeof badgeTone }) {
  const c = badgeTone[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.bg, borderRadius: radius.chip, paddingHorizontal: 10, paddingVertical: 5 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.fg }} />
      <Text style={[type.caption, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

export function Tag({ label, tone }: { label: string; tone: keyof typeof badgeTone }) {
  const c = badgeTone[tone];
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: radius.tag, paddingHorizontal: 8, paddingVertical: 4 }}>
      <Text style={[type.micro, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, tone = 'accent' }: { value: number | null; tone?: 'accent' | 'warning' }) {
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: tone === 'warning' ? colors.warning : colors.accent }} />
    </View>
  );
}

export function AiTag() {
  return <Text style={[type.overline, { color: colors.purpleText, letterSpacing: 0.4 }]}>AI</Text>;
}

export function LineChart({ you, compare, labels, names = ['You', 'Your average'], format = chartNumber }: { you: number[]; compare?: (number | null)[]; labels: string[]; names?: [string, string?]; format?: (v: number) => string }) {
  const [width, setWidth] = useState(280);
  const h = 132;
  const values = [...you, ...(compare ?? []).filter((n): n is number => n != null)];
  const max = Math.max(...values, 1);
  const step = you.length > 1 ? (width - 12) / (you.length - 1) : 0;
  const y = (v: number) => 10 + (1 - v / max) * (h - 28);
  const path = (series: (number | null)[]) => series.map((v, i) => (v == null ? '' : `${i > 0 && series[i - 1] != null ? 'L' : 'M'}${6 + i * step} ${y(v)}`)).join(' ');
  const ticks = labels.length <= 3 ? labels.map((l, i) => ({ l, i })) : [0, Math.floor((labels.length - 1) / 2), labels.length - 1].map((i) => ({ l: labels[i], i }));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ height: h }}>
        <Svg width={width} height={h}>
          {compare ? <Path d={path(compare)} stroke={colors.chartCompare} strokeDasharray="4 4" strokeWidth={2} fill="none" /> : null}
          <Path d={path(you)} stroke={colors.accent} strokeWidth={2} fill="none" />
        </Svg>
        <ChartTouch width={width} height={h} n={you.length} x={(i) => 6 + i * step} label={(i) => labels[i] ?? null} format={format}
          rows={[...(compare ? [{ name: names[1] ?? 'Average', color: colors.chartCompare, values: compare, y }] : []), { name: names[0], color: colors.accent, values: you, y }]} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {ticks.map((t) => <Text key={`${t.i}-${t.l}`} style={type.micro}>{t.l}</Text>)}
      </View>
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

const TIP_TEXT = { ...type.micro, fontSize: 12, lineHeight: 16 } as const;

export function ScreenState({
  loading, error, onRetry, empty, children,
}: {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  empty?: ReactNode;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <View style={{ gap: 12 }}>
        <View style={styles.bone} />
        <View style={[styles.bone, { height: 120 }]} />
        <View style={[styles.bone, { height: 88 }]} />
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (error) {
    return (
      <Card>
        <Text style={type.h3}>Could not load this page</Text>
        <Text style={type.caption}>{error}</Text>
        {onRetry ? <Button label="Try again" onPress={onRetry} /> : null}
      </Card>
    );
  }
  if (empty) return <>{empty}</>;
  return <>{children}</>;
}

export function EmptyCard({ title, body }: { title: string; body: string }) {
  return (
    <Card>
      <Text style={type.h3}>{title}</Text>
      <Text style={type.caption}>{body}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.control,
    padding: 14,
    gap: space.md,
  },
  kpi: {
    flex: 1,
    minWidth: 140,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: space.lg,
    gap: 6,
  },
  bone: { height: 28, borderRadius: 8, backgroundColor: colors.surface },
});

export function pagePad(desktop: boolean): ViewStyle {
  return { paddingHorizontal: desktop ? 32 : 16, paddingTop: desktop ? 28 : 18, paddingBottom: 24, gap: 12, width: '100%', maxWidth: 1080, alignSelf: 'center' };
}
