import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { Icon } from './Icon';
import { Text } from './Text';

/** Two or more options in a track (Figma "Segmented"). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.seg} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[s.segItem, on && s.segOn]}>
            <Text variant={on ? 'smallStrong' : 'small'} tone={on ? 'primary' : 'muted'}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** − n + (Figma ticket stepper). */
export function Stepper({ value, min = 0, max, onChange, label }: { value: number; min?: number; max: number; onChange: (n: number) => void; label: string }) {
  const btn = (icon: 'minus' | 'plus', next: number, off: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${icon === 'minus' ? 'Fewer' : 'More'} ${label}`} accessibilityState={{ disabled: off }}
      disabled={off} onPress={() => onChange(next)} hitSlop={4} style={[s.step, off && s.off]}>
      <Icon name={icon} />
    </Pressable>
  );
  return (
    <View style={s.stepper}>
      {btn('minus', value - 1, value <= min)}
      <Text variant="bodyStrong" style={s.count} accessibilityLabel={`${value} ${label}`}>{value}</Text>
      {btn('plus', value + 1, value >= max)}
    </View>
  );
}

export function Toggle({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value, disabled }} disabled={disabled}
      onPress={() => onChange(!value)} hitSlop={8} style={[s.toggle, value ? s.toggleOn : s.toggleOff, disabled && s.off]}>
      <View style={[s.knob, value ? s.knobOn : s.knobOff]} />
    </Pressable>
  );
}

export function Checkbox({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={s.checkRow} hitSlop={6}>
      <View style={[s.box, value ? s.boxOn : s.boxOff]}>{value ? <Icon name="check" /> : null}</View>
      <Text variant="small" tone="muted" style={s.flex}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View style={s.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <View style={[s.fill, { width: `${pct}%` }]} />
    </View>
  );
}

/** Radio dot (Figma "Radio on/off"). */
export function Radio({ on }: { on: boolean }) {
  return <Icon name={on ? 'radio-on' : 'radio-off'} />;
}

export function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <View style={s.badge} accessibilityLabel={`${n} unread`}>
      <Text variant="micro" tone="onAccent">{n > 9 ? '9+' : n}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: colors.bgSurface, borderRadius: radius.button, padding: 4, alignSelf: 'stretch' },
  segItem: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.bgSurface2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 14, textAlign: 'center' },
  off: { opacity: 0.35 },
  toggle: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.accent },
  toggleOff: { backgroundColor: colors.bgSurface2, borderWidth: 1, borderColor: colors.borderStrong },
  knob: { width: 20, height: 20, borderRadius: 10 },
  knobOn: { backgroundColor: colors.bgBase, alignSelf: 'flex-end' },
  knobOff: { backgroundColor: colors.textSubtle, alignSelf: 'flex-start' },
  checkRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', alignSelf: 'stretch' },
  box: { width: 20, height: 20, borderRadius: radius.tag, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.accent },
  boxOff: { borderWidth: 1.5, borderColor: colors.borderStrong },
  flex: { flex: 1 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.bgSurface2, overflow: 'hidden', alignSelf: 'stretch' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
  badge: { position: 'absolute', top: -4, right: -6, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
