import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card } from './Card';
import { Text } from './Text';

/** Figma "Event row": day + weekday, title, meta, trailing label. `mine` = lime border and lime trailing text. */
export function EventRow({ day, weekday, title, meta, trailing, mine, onPress }: {
  day: string; weekday: string; title: string; meta: string; trailing?: string | null; mine?: boolean; onPress?: () => void;
}) {
  return (
    <Card tone={mine ? 'highlight' : 'surface'} onPress={onPress} accessibilityLabel={`${title}, ${weekday} ${day}`} style={s.card}>
      <View style={s.date}>
        <Text variant="h2">{day}</Text>
        <Text variant="micro" tone="muted">{weekday.toUpperCase()}</Text>
      </View>
      <View style={s.info}>
        <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{meta}</Text>
      </View>
      {trailing ? <Text variant="smallStrong" tone={mine ? 'accent' : 'primary'}>{trailing}</Text> : null}
    </Card>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12 },
  date: { width: 44, alignItems: 'center' },
  info: { flex: 1, gap: 2 },
});
