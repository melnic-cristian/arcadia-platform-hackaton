import React from 'react';
import { colors } from '@ui/tokens';

export interface PlayerProps { kind: 'photo' | 'video'; url: string | null; poster: string | null; start: number; end: number }

/** Web: the browser's own video player (or the photo), filling the slot. */
export function Player({ kind, url, poster, start, end }: PlayerProps) {
  if (!url) return null;
  const style = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', background: colors.bgSurface2, borderRadius: 18 } as const;
  if (kind === 'photo') return <img src={url} alt="You in the crowd" style={style} />;
  // A media fragment starts the file at the matched moment and stops at its end.
  const src = end > start ? `${url}#t=${Math.floor(start)},${Math.ceil(end)}` : url;
  return <video key={src} src={src} poster={poster ?? undefined} controls playsInline preload="metadata" style={style} aria-label="Your moment" />;
}
