import { Pressable, Text, View } from 'react-native';
import type { PipelineCard as PCard, ProspectRow as Row } from '@contracts/scout';
import { growthText, metaLine, scoreText } from '@shared/copy';
import { colors } from './tokens';
import { Icon } from './icons';
import { AiTag, Avatar, ScoreBox, type } from './ui';

/** Figma Shared/Prospect row (33:224), mobile size; the AI line shows on wide screens. */
export function ProspectRow({ row, rank, selected, line, wide, onPress, onStar }: { row: Row; rank: number; selected?: boolean; line?: string | null; wide?: boolean; onPress: () => void; onStar?: () => void }) {
  const growth = growthText(row);
  const text = line ?? row.headline;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1,
        borderColor: selected ? colors.accent : colors.border, backgroundColor: selected ? colors.accentSoft : colors.surface, opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={[type.micro, { color: colors.subtle, width: 16 }]}>{rank}</Text>
      <Avatar initials={row.initials} />
      <View style={{ flex: wide ? 0 : 1, width: wide ? 200 : undefined, gap: 2 }}>
        <Text style={type.smallStrong} numberOfLines={1}>{row.pseudonym}</Text>
        <Text style={type.micro} numberOfLines={1}>{metaLine(row)}</Text>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
          {text && row.headlineAi && !line ? <AiTag /> : null}
          {text ? <Text style={[type.caption, { color: colors.text, flex: 1 }]} numberOfLines={2}>{text}</Text> : null}
        </View>
      ) : null}
      {growth ? <Text style={[type.smallStrong, { color: growth.startsWith('+') ? colors.good : colors.danger }]}>{growth}</Text> : null}
      <ScoreBox score={scoreText(row.score)} />
      {onStar ? (
        <Pressable accessibilityLabel={row.watching ? 'Stop watching' : 'Watch'} onPress={onStar} hitSlop={8}>
          <Icon name={row.watching ? 'star-on' : 'star'} color={row.watching ? colors.accent : colors.muted} size={18} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

/** Figma Shared/Pipeline card (33:225). */
export function PipelineCard({ card, onPress }: { card: PCard; onPress: () => void }) {
  const growth = growthText(card);
  const signed = card.stage === 'signed';
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, gap: 8, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar initials={card.initials} size={34} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.smallStrong}>{card.pseudonym}</Text>
          <Text style={type.micro}>{metaLine(card)}</Text>
        </View>
        <ScoreBox score={signed ? '—' : scoreText(card.score)} muted />
      </View>
      <Text style={[type.micro, { color: colors.text }]}>{card.lastActivity}</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {signed || growth ? <Icon name="trend" color={colors.good} size={12} /> : null}
          <Text style={[type.micro, { color: colors.good }]}>{signed ? 'Now tracked in Management' : growth ? `${growth} ${card.growthLabel}` : ''}</Text>
        </View>
        {!signed ? <Text style={type.micro}>{card.daysInStage ? `${card.daysInStage} d in stage` : 'today'}</Text> : null}
      </View>
    </Pressable>
  );
}
