import React from 'react';
import { Text as RNText, TextProps } from 'react-native';
import { colors, fanType, FanTextVariant } from '@ui/tokens';

type Tone = 'primary' | 'muted' | 'subtle' | 'accent' | 'purple' | 'onAccent' | 'onLightMuted' | 'danger';
const TONE: Record<Tone, string> = {
  primary: colors.textPrimary, muted: colors.textMuted, subtle: colors.textSubtle, accent: colors.accent, purple: colors.purpleText,
  onAccent: colors.textOnAccent, onLightMuted: colors.textOnLightMuted, danger: colors.danger,
};

export function Text({ variant = 'body', tone = 'primary', align, style, ...rest }: TextProps & { variant?: FanTextVariant; tone?: Tone; align?: 'left' | 'center' | 'right' }) {
  return <RNText {...rest} style={[fanType[variant], { color: TONE[tone] }, align && { textAlign: align }, style]} />;
}
