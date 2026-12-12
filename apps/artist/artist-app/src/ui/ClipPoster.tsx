import { Image, StyleSheet } from 'react-native';

// Same thumbnail crop as the web gallery. The full preview remains 9:16.
export const CLIP_THUMB_ASPECT_RATIO = 2 / 3;

export function ClipPoster({ url }: { url: string | null }) {
  if (!url) return null;
  return <Image source={{ uri: url }} style={styles.poster} resizeMode="cover" accessible={false} />;
}

const styles = StyleSheet.create({
  poster: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});
