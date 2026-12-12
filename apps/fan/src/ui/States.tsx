import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { Button } from './Button';
import { Text } from './Text';

/** Grey blocks shaped like the content, pulsing while it loads. */
export function Skeleton({ rows = 3, height = 64 }: { rows?: number; height?: number }) {
  const o = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(o, { toValue: 0.5, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [o]);
  return (
    <View style={s.stack} accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => <Animated.View key={i} style={[s.block, { height, opacity: o }]} />)}
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={s.box}>
      <Text variant="h3" align="center">{title}</Text>
      {body ? <Text variant="small" tone="muted" align="center">{body}</Text> : null}
      {action ? <Button label={action.label} kind="secondary" onPress={action.onPress} style={s.btn} /> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong. Try again.';
  return (
    <View style={s.box}>
      <Text variant="h3" align="center">This did not load</Text>
      <Text variant="small" tone="muted" align="center">{message}</Text>
      {onRetry ? <Button label="Try again" kind="secondary" onPress={onRetry} style={s.btn} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: 12, alignSelf: 'stretch' },
  block: { borderRadius: radius.card, backgroundColor: colors.bgSurface },
  box: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 16, alignSelf: 'stretch' },
  btn: { alignSelf: 'center', marginTop: 8, minWidth: 180 },
});
