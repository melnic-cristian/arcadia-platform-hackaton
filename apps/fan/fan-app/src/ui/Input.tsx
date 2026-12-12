import React, { useState } from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { colors, fanType, radius } from '@ui/tokens';
import { Text } from './Text';

export function Input({ label, error, hint, style, ...rest }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={s.wrap}>
      <Text variant="caption" tone="muted">{label}</Text>
      <TextInput
        placeholderTextColor={colors.textSubtle}
        selectionColor={colors.accent}
        accessibilityLabel={label}
        {...rest}
        onFocus={(e) => { setFocus(true); rest.onFocus?.(e); }}
        onBlur={(e) => { setFocus(false); rest.onBlur?.(e); }}
        style={[s.field, focus && s.focus, error ? s.error : null, style]}
      />
      {error ? <Text variant="caption" tone="danger">{error}</Text> : hint ? <Text variant="caption" tone="subtle">{hint}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8, alignSelf: 'stretch' },
  field: { ...fanType.body, color: colors.textPrimary, height: 52, borderRadius: radius.button, borderWidth: 1, borderColor: colors.borderDefault, backgroundColor: colors.bgSurface, paddingHorizontal: 16, paddingVertical: 0 },
  focus: { borderColor: colors.borderStrong },
  error: { borderColor: colors.danger },
});
