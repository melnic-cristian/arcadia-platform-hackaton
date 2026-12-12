import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { colors, radius, space } from './tokens';
import { Icon, type IconName } from './icons';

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
  label, onPress, disabled, tone = 'primary', icon, small, style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'primary' | 'secondary' | 'ghost';
  icon?: IconName;
  small?: boolean;
  style?: ViewStyle;
}) {
  const bg = tone === 'primary' ? colors.accent : 'transparent';
  const color = tone === 'primary' ? colors.onAccent : tone === 'ghost' ? colors.accent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{
        height: small ? 36 : 44, borderRadius: small ? 10 : radius.control, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
        backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        borderWidth: tone === 'secondary' ? 1 : 0, borderColor: colors.borderStrong, paddingHorizontal: small ? 12 : 16,
      }, style]}
    >
      {icon ? <Icon name={icon} color={color} size={16} /> : null}
      <Text style={[type.button, { color }, small ? { fontSize: 13 } : null]}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label, value, onChangeText, secure, placeholder, multiline, maxLength, email, icon, returnKeyType, onSubmitEditing,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  secure?: boolean;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  email?: boolean;
  icon?: IconName;
  returnKeyType?: 'next' | 'go' | 'done';
  onSubmitEditing?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6, alignSelf: 'stretch' }}>
      <Text style={type.caption}>{label}</Text>
      <View style={[styles.input, styles.row, { minHeight: multiline ? 80 : 44, paddingVertical: 0, alignItems: multiline ? 'flex-start' : 'center' }, focused ? { borderColor: colors.accent } : null]}>
        {icon ? <Icon name={icon} color={colors.muted} size={14} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          secureTextEntry={secure}
          placeholder={placeholder}
          placeholderTextColor={colors.subtle}
          multiline={multiline}
          maxLength={maxLength}
          autoCapitalize={secure || email ? 'none' : 'sentences'}
          keyboardType={email ? 'email-address' : 'default'}
          autoComplete={email ? 'email' : secure ? 'password' : 'off'}
          textContentType={email ? 'emailAddress' : secure ? 'password' : 'none'}
          autoCorrect={false}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          style={{ flex: 1, color: colors.text, fontFamily: 'Inter', fontSize: 13, paddingVertical: 12, minHeight: multiline ? 78 : 42, textAlignVertical: multiline ? 'top' : 'center' }}
        />
      </View>
    </View>
  );
}

/** A row of choices (stands in for a select on phones). */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.caption}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {options.map((o) => <Chip key={o.key} label={o.label} on={value === o.key} onPress={() => onChange(o.key)} />)}
      </View>
    </View>
  );
}

export function Card({ children, style, onPress, selected }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; selected?: boolean }) {
  const s = [styles.card, selected ? { borderColor: colors.accent, backgroundColor: colors.accentSoft } : null, style];
  if (onPress) return <Pressable onPress={onPress} style={({ pressed }) => [...s, { opacity: pressed ? 0.85 : 1 }]}>{children}</Pressable>;
  return <View style={s}>{children}</View>;
}

export function Overline({ children, color }: { children: string; color?: string }) {
  return <Text style={[type.overline, color ? { color } : null]}>{children}</Text>;
}

export function PageHead({ title, sub, demo, left, right }: { title: string; sub?: string | null; demo?: boolean; left?: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
      {left}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={type.h1}>{title}</Text>
        <Text style={type.caption}>{[sub, demo ? 'Demo data' : null].filter(Boolean).join(' · ')}</Text>
      </View>
      {right}
    </View>
  );
}

export function KpiTile({ label, value, sub, tone = 'good', foot }: { label: string; value: string; sub?: string | null; tone?: 'good' | 'danger' | 'muted'; foot?: string | null }) {
  const c = tone === 'good' ? colors.good : tone === 'danger' ? colors.danger : colors.muted;
  return (
    <View style={styles.kpi}>
      <Text style={type.caption}>{label}</Text>
      <Text style={type.kpi}>{value}</Text>
      {sub ? <Text style={[type.caption, { color: c }]}>{sub}</Text> : null}
      {foot ? <Text style={[type.micro, { color: colors.subtle }]}>{foot}</Text> : null}
    </View>
  );
}

export function Avatar({ initials, size = 36 }: { initials: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.purpleSurface, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={[type.caption, { color: colors.purpleText, fontSize: size >= 44 ? 15 : 12 }]}>{initials}</Text>
    </View>
  );
}

export function ScoreBox({ score, big, muted }: { score: string; big?: boolean; muted?: boolean }) {
  return (
    <View style={{ minWidth: big ? 48 : 40, height: big ? 40 : 28, paddingHorizontal: 8, borderRadius: big ? 10 : 8, borderWidth: 1, borderColor: muted ? 'transparent' : colors.accent, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={big ? [type.h2, { color: colors.accent }] : [type.smallStrong, { color: colors.accent }]}>{score}</Text>
    </View>
  );
}

export function Chip({ label, on, onPress, onRemove, icon }: { label: string; on?: boolean; onPress?: () => void; onRemove?: () => void; icon?: IconName }) {
  const c = on ? colors.accent : colors.muted;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: on ? colors.accent : colors.borderStrong, backgroundColor: on ? colors.accentSoft : 'transparent', borderRadius: 8 }}>
      <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7 }}>
        {icon ? <Icon name={icon} color={c} size={12} /> : null}
        <Text style={[type.caption, { color: c }]}>{label}</Text>
      </Pressable>
      {onRemove ? <Pressable accessibilityLabel={`Remove ${label}`} onPress={onRemove} style={{ paddingRight: 8, paddingVertical: 7 }}><Icon name="close" color={c} size={12} /></Pressable> : null}
    </View>
  );
}

export function AiTag() {
  return <Text style={[type.micro, { color: colors.purpleText, fontWeight: '600' }]}>AI</Text>;
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: 6, borderRadius: 3, backgroundColor: colors.accent }} />
    </View>
  );
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map((b) => (
        <View key={b} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={[type.caption, { color: colors.subtle }]}>•</Text>
          <Text style={[type.caption, { color: colors.text, flex: 1, lineHeight: 17 }]}>{b}</Text>
        </View>
      ))}
    </View>
  );
}

/** 90-day line: the artist in lime, the median tracked artist in grey. */
export function LineChart({ you, compare, ticks, labels, names = ['Artist', 'Median tracked artist'], format = chartNumber }: { you: number[]; compare?: number[]; ticks: string[]; labels?: string[]; names?: [string, string?]; format?: (v: number) => string }) {
  const [width, setWidth] = useState(300);
  const h = 130;
  const values = [...you, ...(compare ?? [])];
  const max = Math.max(...values, 1);
  const min = Math.min(...values, max);
  const len = Math.max(you.length, compare?.length ?? 0);
  const step = len > 1 ? width / (len - 1) : 0;
  const y = (v: number) => 6 + (1 - (v - min) / (max - min || 1)) * (h - 12);
  const path = (s: number[]) => s.map((v, i) => `${i ? 'L' : 'M'}${i * step} ${y(v)}`).join(' ');
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: 8 }}>
      <View style={{ height: h }}>
        <Svg width={width} height={h}>
          {[0, 1, 2, 3].map((i) => <Line key={i} x1={0} x2={width} y1={(h / 3) * i + (i === 3 ? -0.5 : 0.5)} y2={(h / 3) * i + (i === 3 ? -0.5 : 0.5)} stroke={colors.border} strokeWidth={1} />)}
          {compare && compare.length > 1 ? <Path d={path(compare)} stroke={colors.chartCompare} strokeWidth={2} fill="none" /> : null}
          <Path d={path(you)} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" />
        </Svg>
        <ChartTouch width={width} height={h} n={len} x={(i) => i * step} label={(i) => labels?.[i] ?? null} format={format}
          rows={[...(compare && compare.length > 1 ? [{ name: names[1] ?? 'Median', color: colors.chartCompare, values: compare, y }] : []), { name: names[0], color: colors.accent, values: you, y }]} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {ticks.map((t) => <Text key={t} style={[type.micro, { color: colors.subtle }]}>{t}</Text>)}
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

export function EmptyCard({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <Card>
      <Text style={type.h3}>{title}</Text>
      <Text style={type.caption}>{body}</Text>
      {action}
    </Card>
  );
}

/** Full-screen sheet content used by the modal stack screens (card, Disco, sign, outreach). */
export function SheetScreen({ title, sub, left, onClose, children, footer }: { title: string; sub?: string | null; left?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {left}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={type.h2}>{title}</Text>
            {sub ? <Text style={type.caption}>{sub}</Text> : null}
          </View>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" color={colors.muted} size={18} />
          </Pressable>
        </View>
        {children}
      </ScrollView>
      {footer ? <View style={{ padding: 16, paddingBottom: 28, gap: 10, flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, maxWidth: 560, width: '100%', alignSelf: 'center' }}>{footer}</View> : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, padding: 14, gap: space.md },
  sub: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, padding: 14, gap: 10 },
  kpi: { flex: 1, minWidth: 140, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: space.lg, gap: 6 },
  bone: { height: 28, borderRadius: 8, backgroundColor: colors.surface },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 10, padding: 12, color: colors.text, fontFamily: 'Inter', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

export function pagePad(desktop: boolean): ViewStyle {
  return { paddingHorizontal: desktop ? 28 : 16, paddingTop: desktop ? 28 : 18, paddingBottom: 24, gap: 12, width: '100%', maxWidth: 1200, alignSelf: 'center' };
}
