import React from 'react';
import { Image, StyleSheet } from 'react-native';

export interface PlayerProps { kind: 'photo' | 'video'; url: string | null; poster: string | null; start: number; end: number }

/** Native fallback (the desktop layout is web-only): the still frame. */
export function Player({ kind, url, poster }: PlayerProps) {
  const uri = poster ?? (kind === 'photo' ? url : null);
  return uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="You in the crowd" /> : null;
}
