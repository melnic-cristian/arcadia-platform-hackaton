import type { ProspectRow as Row } from '@contracts/scout';
import { growthText, metaLine, scoreText } from '@shared/copy';
import { Icon } from './icons';
import { AiTag, Avatar, ScoreBox } from './ui';

/** Figma Shared/Prospect row (33:224): rank, initials, name, genre · city, AI line, growth, score, star. */
export function ProspectRow({
  row, rank, selected, line, onOpen, onStar, compact,
}: {
  row: Row;
  rank: number;
  selected?: boolean;
  line?: string | null;
  onOpen: () => void;
  onStar?: () => void;
  compact?: boolean;
}) {
  const growth = growthText(row);
  const text = line ?? row.headline;
  return (
    <div className={`prospect ${selected ? 'selected' : ''} ${compact ? 'compact' : ''}`} role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}>
      <span className="rank micro subtle">{rank}</span>
      <Avatar initials={row.initials} />
      <div className="info">
        <span className="small-strong">{row.pseudonym}</span>
        <span className="micro">{metaLine(row)}</span>
      </div>
      {text && !compact ? (
        <div className="why">
          {row.headlineAi && !line ? <AiTag /> : null}
          <span className="caption text">{text}</span>
        </div>
      ) : <div className="why" />}
      {growth ? (
        <div className="growth">
          <span className={`small-strong ${growth.startsWith('+') ? 'good' : growth.startsWith('−') ? 'danger' : ''}`}>{growth}</span>
          {!compact ? <span className="micro subtle">{row.growthLabel}</span> : null}
        </div>
      ) : null}
      <ScoreBox score={scoreText(row.score)} />
      {onStar ? (
        <button
          type="button"
          className={`star ${row.watching ? 'on' : ''}`}
          aria-label={row.watching ? 'Stop watching' : 'Watch'}
          aria-pressed={row.watching}
          onClick={(e) => { e.stopPropagation(); onStar(); }}
        >
          <Icon name={row.watching ? 'star-on' : 'star'} size={18} />
        </button>
      ) : null}
    </div>
  );
}
