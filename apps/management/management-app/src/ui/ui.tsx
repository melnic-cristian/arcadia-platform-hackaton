import { useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DISCO_SVG } from '../assets/disco';
import { Icon, type IconName } from './icons';
import { colors, fonts, radius } from './tokens';

export const type = StyleSheet.create({
  h1: { fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, color: colors.text },
  h2: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 24, color: colors.text },
  h3: { fontFamily: fonts.displayMedium, fontSize: 17, lineHeight: 22, color: colors.text },
  kpi: { fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 28, color: colors.text },
  big: { fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, color: colors.good },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.text },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.text },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.text },
  smallStrong: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, color: colors.text },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.muted },
  micro: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: colors.muted },
  button: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 17, color: colors.onAccent },
  overline: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.muted },
  brand: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.accent },
});

export type Tone = 'good' | 'warning' | 'danger' | 'accent' | 'muted';
export const TONE: Record<Tone, { bg: string; fg: string }> = {
  good: { bg: colors.goodSoft, fg: colors.good }, warning: { bg: colors.warningSoft, fg: colors.warning }, danger: { bg: colors.dangerSoft, fg: colors.danger },
  accent: { bg: colors.accentSoft, fg: colors.accent }, muted: { bg: colors.surface2, fg: colors.muted },
};
export const toneColor = (t: string | undefined) => (t === 'good' ? colors.good : t === 'danger' ? colors.danger : t === 'warning' ? colors.warning : t === 'accent' ? colors.accent : colors.muted);

export function T({ v = 'body', color, style, children, lines }: { v?: keyof typeof type; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number }) {
  return <Text numberOfLines={lines} style={[type[v], color ? { color } : null, style]}>{children}</Text>;
}

export function Button({ label, onPress, disabled, tone = 'primary', icon, small, style, loading }: {
  label: string; onPress: () => void; disabled?: boolean; tone?: 'primary' | 'secondary' | 'danger' | 'ghost'; icon?: IconName; small?: boolean; style?: StyleProp<ViewStyle>; loading?: boolean;
}) {
  const bg = tone === 'primary' ? colors.accent : 'transparent';
  const fg = tone === 'primary' ? colors.onAccent : tone === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled || !!loading }} disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => [{
        height: small ? 36 : 46, borderRadius: small ? 10 : radius.control, paddingHorizontal: small ? 12 : 16, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
        backgroundColor: bg, borderWidth: tone === 'secondary' || tone === 'danger' ? 1 : 0, borderColor: tone === 'danger' ? colors.danger : colors.borderStrong,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
      }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <>{icon ? <Icon name={icon} size={16} color={fg} /> : null}<Text style={[type.button, { color: fg, fontSize: small ? 13 : 14 }]}>{label}</Text></>}
    </Pressable>
  );
}

export function Field({ label, value, onChangeText, secure, placeholder, multiline, maxLength, email, numeric, editable = true }: {
  label: string; value: string; onChangeText?: (v: string) => void; secure?: boolean; placeholder?: string; multiline?: boolean; maxLength?: number; email?: boolean; numeric?: boolean; editable?: boolean;
}) {
  return (
    <View style={{ gap: 6, flex: 1 }}>
      {label ? <T v="caption">{label}</T> : null}
      <TextInput value={value} onChangeText={onChangeText} secureTextEntry={secure} placeholder={placeholder} placeholderTextColor={colors.subtle} multiline={multiline} maxLength={maxLength} editable={editable}
        autoCapitalize={secure || email ? 'none' : 'sentences'} keyboardType={email ? 'email-address' : numeric ? 'number-pad' : 'default'} autoComplete={email ? 'email' : secure ? 'password' : 'off'} autoCorrect={false}
        style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: editable ? colors.borderStrong : colors.border, borderRadius: 10, padding: 12, color: editable ? colors.text : colors.muted, fontFamily: fonts.regular, fontSize: 14, minHeight: multiline ? 88 : 46, textAlignVertical: multiline ? 'top' : 'center' }} />
    </View>
  );
}

export function Card({ children, style, onPress, selected, tone }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; selected?: boolean; tone?: 'purple' | 'warning' | 'danger' | 'good' }) {
  const toneStyle = tone === 'purple' ? { backgroundColor: colors.purpleSurface, borderColor: colors.purpleBorder } : tone === 'warning' ? { backgroundColor: colors.warningSoft, borderColor: colors.warning }
    : tone === 'danger' ? { backgroundColor: colors.dangerSoft, borderColor: colors.danger } : tone === 'good' ? { backgroundColor: colors.goodSoft, borderColor: colors.good } : null;
  const s = [styles.card, toneStyle, selected ? { borderColor: colors.accent } : null, style];
  if (onPress) return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s, pressed ? { opacity: 0.85 } : null]}>{children}</Pressable>;
  return <View style={s}>{children}</View>;
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Overline({ children, right }: { children: string; right?: ReactNode }) {
  return <Row style={{ marginTop: 4 }}><T v="overline" style={{ flex: 1 }}>{children}</T>{right}</Row>;
}

export function KpiTile({ label, value, sub, tone }: { label: string; value: string; sub?: string | null; tone?: string }) {
  return (
    <View style={styles.kpi}>
      <T v="caption">{label}</T>
      <T v="kpi">{value}</T>
      {sub ? <T v="caption" color={toneColor(tone)}>{sub}</T> : null}
    </View>
  );
}

export function KpiGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  const c = TONE[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.bg, borderRadius: radius.chip, paddingHorizontal: 10, paddingVertical: 5 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.fg }} /><T v="caption" color={c.fg}>{label}</T>
    </View>
  );
}

export function Tag({ label, tone, icon }: { label: string; tone: Tone; icon?: IconName }) {
  const c = TONE[tone];
  return <Row gap={5} style={{ backgroundColor: c.bg, borderRadius: radius.tag, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' }}>{icon ? <Icon name={icon} size={10} color={c.fg} /> : null}<T v="micro" color={c.fg}>{label}</T></Row>;
}

export function ProgressBar({ value, tone = 'accent', thick }: { value: number | null | undefined; tone?: 'accent' | 'warning' | 'danger' | 'good'; thick?: boolean }) {
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  const h = thick ? 8 : 6;
  const fg = tone === 'warning' ? colors.warning : tone === 'danger' ? colors.danger : tone === 'good' ? colors.good : colors.accent;
  return <View style={{ height: h, borderRadius: h / 2, backgroundColor: colors.surface2, overflow: 'hidden' }}><View style={{ width: `${pct}%`, height: h, borderRadius: h / 2, backgroundColor: fg }} /></View>;
}

export function ShareRow({ label, pct, value, tone }: { label: string; pct: number; value?: string; tone?: 'accent' | 'warning' | 'danger' | 'good' }) {
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}><T v="small" style={{ flex: 1 }} lines={1}>{label}</T><T v="caption">{value ?? `${Math.round(pct)}%`}</T></Row>
      <ProgressBar value={pct} tone={tone} />
    </View>
  );
}

export function Check({ on }: { on: boolean }) {
  return <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: on ? colors.accent : colors.borderStrong, backgroundColor: on ? colors.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={14} color={colors.onAccent} /> : null}</View>;
}

export function CheckRow({ on, onChange, label, locked }: { on: boolean; onChange?: (v: boolean) => void; label: string; locked?: boolean }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: locked }} disabled={locked} onPress={() => onChange?.(!on)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
      <Check on={on} /><T v="body" color={on ? colors.text : colors.muted} style={{ flex: 1 }}>{label}</T>{locked ? <Icon name="lock" size={14} color={colors.subtle} /> : null}
    </Pressable>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => onChange(!on)} hitSlop={8}
      style={{ width: 42, height: 26, borderRadius: 13, backgroundColor: on ? colors.accent : colors.surface2, borderWidth: 1, borderColor: on ? colors.accent : colors.borderStrong, justifyContent: 'center' }}>
      <View style={{ width: 18, height: 18, borderRadius: 9, marginLeft: on ? 20 : 3, backgroundColor: on ? colors.onAccent : colors.muted }} />
    </Pressable>
  );
}

export function Chip({ label, on, onPress, onClear }: { label: string; on?: boolean; onPress?: () => void; onClear?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress && !onClear} accessibilityRole="button" style={{ height: 34, borderRadius: 8, borderWidth: 1, borderColor: on ? colors.accent : colors.borderStrong, backgroundColor: on ? colors.accentSoft : 'transparent', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <T v="caption" color={on ? colors.accent : colors.text}>{label}</T>
      {onClear ? <Pressable hitSlop={8} accessibilityLabel={`Clear ${label}`} onPress={onClear}><Icon name="close" size={12} color={on ? colors.accent : colors.muted} /></Pressable> : null}
    </Pressable>
  );
}

export function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ height: 32, borderRadius: radius.chip, borderWidth: 1, borderColor: on ? colors.accent : colors.borderStrong, backgroundColor: on ? colors.accent : 'transparent', paddingHorizontal: 12, justifyContent: 'center' }}>
      <T v="caption" color={on ? colors.onAccent : colors.muted}>{label}</T>
    </Pressable>
  );
}

export function Mascot({ size = 16 }: { size?: number }) {
  return <SvgXml xml={DISCO_SVG} width={size} height={Math.round((size * 51) / 48)} />;
}

export function AiLine({ children }: { children: ReactNode }) {
  return <Row gap={6} style={{ alignItems: 'flex-start' }}><View style={{ marginTop: 3 }}><Icon name="spark" size={11} color={colors.accent} /></View><T v="small" color={colors.muted} style={{ flex: 1 }}>{children}</T></Row>;
}

export function ScreenState({ loading, error, empty, onRetry, children }: { loading?: boolean; error?: string | null; empty?: string | null; onRetry?: () => void; children: ReactNode }) {
  if (loading) return <View style={{ gap: 12 }}><View style={[styles.bone, { height: 96 }]} /><View style={[styles.bone, { height: 180 }]} /><View style={[styles.bone, { height: 72 }]} /><ActivityIndicator color={colors.accent} /></View>;
  if (error) return <Card><T v="h3">Could not load this</T><T v="caption">{error}</T>{onRetry ? <Button label="Try again" tone="secondary" onPress={onRetry} /> : null}</Card>;
  if (empty) return <Card><T v="small" color={colors.muted}>{empty}</T></Card>;
  return <>{children}</>;
}

/** A bottom sheet (phone frames 15:3190, 15:3703). */
export function Sheet({ visible, onClose, title, children, right }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: '#000000aa' }} onPress={onClose} accessibilityLabel="Close" />
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '88%', paddingBottom: insets.bottom + 12 }}>
          <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, alignSelf: 'center', marginTop: 10, marginBottom: 6 }} />
          {title ? <Row style={{ paddingHorizontal: 16, paddingVertical: 6 }}><T v="h2" style={{ flex: 1 }}>{title}</T>{right}</Row> : null}
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Confirm({ visible, title, body, confirm, danger, busy, onConfirm, onClose }: { visible: boolean; title: string; body: string; confirm: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <T v="body" color={colors.muted}>{body}</T>
      <Row><Button label="Cancel" tone="secondary" onPress={onClose} style={{ flex: 1 }} /><Button label={confirm} tone={danger ? 'danger' : 'primary'} loading={busy} onPress={onConfirm} style={{ flex: 1 }} /></Row>
    </Sheet>
  );
}

export function useToggle(initial = false): [boolean, () => void, (v: boolean) => void] {
  const [v, set] = useState(initial);
  return [v, () => set((x) => !x), set];
}

export const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, padding: 14, gap: 10 },
  kpi: { flexGrow: 1, flexBasis: '46%', minWidth: 140, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: 14, gap: 4 },
  bone: { borderRadius: 12, backgroundColor: colors.surface },
});
