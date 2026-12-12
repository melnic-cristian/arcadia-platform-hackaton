import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, type ImageSourcePropType, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '@ui/tokens';
import slideArtists from '../assets/auth/slide-artists.jpg';
import slideLoyalty from '../assets/auth/slide-loyalty.jpg';
import slideMoments from '../assets/auth/slide-moments.jpg';
import slideNight from '../assets/auth/slide-night.jpg';
import slideTickets from '../assets/auth/slide-tickets.jpg';
import { Text } from '../ui/Text';

type Slide = { key: string; eyebrow: string; title: string; body: string; image?: ImageSourcePropType };

/**
 * What the Fan app does, one idea per slide (only features the app has). Images: src/assets/auth/slide-<key>.jpg
 * (4:3, ~1400 px, compressed; the full-size originals stay out of git in assets/auth/originals/).
 * Prompts for each image: docs/design/fan/auth-slides-prompts.md.
 */
const SLIDES: Slide[] = [
  { key: 'tickets', image: { uri: slideTickets }, eyebrow: 'Tickets', title: 'Your tickets, always with you', body: 'Buy in a few taps. Your QR code is in the app, ready at the door.' },
  { key: 'night', image: { uri: slideNight }, eyebrow: 'Add-ons', title: 'Make it a night', body: 'Add the after-party, a VIP upgrade or merch to pick up at the venue, in the same order.' },
  { key: 'moments', image: { uri: slideMoments }, eyebrow: 'Moments', title: 'Find yourself in every show', body: 'Turn it on and get the photos and clips you appear in, from shows you had a ticket for. Only you see them.' },
  { key: 'loyalty', image: { uri: slideLoyalty }, eyebrow: 'Loyalty', title: 'Perks that grow with you', body: 'Fan, Silver, Gold: every ticket and add-on earns points, and higher tiers get early access first.' },
  { key: 'artists', image: { uri: slideArtists }, eyebrow: 'Artists', title: 'Never miss an artist you love', body: 'Follow the artists you like and get their new shows, presales and offers in your inbox first.' },
];

const DURATION = 6000;

export function AuthSlides() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const done = useRef(0);
  useEffect(() => {
    const id = progress.addListener(({ value }) => { done.current = value; });
    return () => progress.removeListener(id);
  }, [progress]);
  const reduced = typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

  // Progress bar of the current slide; when it fills, move on.
  useEffect(() => {
    if (paused) return undefined;
    const anim = Animated.timing(progress, { toValue: 1, duration: DURATION * (1 - done.current), useNativeDriver: false });
    anim.start(({ finished }) => { if (finished) go((index + 1) % SLIDES.length); });
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, paused]);

  const go = (next: number) => {
    if (next === index) return;
    const swap = () => { progress.setValue(0); done.current = 0; setIndex(next); };
    if (reduced) return swap();
    Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => {
      swap();
      Animated.timing(fade, { toValue: 1, duration: 320, useNativeDriver: true }).start();
    });
  };

  const slide = SLIDES[index]!;
  return (
    <Pressable onHoverIn={() => setPaused(true)} onHoverOut={() => setPaused(false)} style={s.root} accessibilityRole="none">
      <Animated.View style={[s.slide, { opacity: fade }]} accessibilityLiveRegion="polite">
        <View style={s.image}>
          {slide.image ? <Image source={slide.image} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={slide.title} /> : (
            <View style={s.placeholder} accessibilityElementsHidden>
              <Text variant="overline" tone="subtle">Image · {slide.key}</Text>
              <Text variant="caption" tone="subtle" align="center">1600 × 1200 · src/assets/auth/slide-{slide.key}.webp</Text>
            </View>
          )}
          <View style={s.shade} pointerEvents="none" />
        </View>
        <View style={s.copy}>
          <Text variant="overline" tone="accent">{slide.eyebrow}</Text>
          <Text variant="display">{slide.title}</Text>
          <Text variant="body" tone="muted">{slide.body}</Text>
        </View>
      </Animated.View>
      <View style={s.bars} accessibilityRole="tablist">
        {SLIDES.map((x, i) => (
          <Pressable key={x.key} accessibilityRole="tab" accessibilityState={{ selected: i === index }} accessibilityLabel={`${i + 1} of ${SLIDES.length}: ${x.title}`} onPress={() => go(i)} style={s.barHit}>
            <View style={s.bar}>
              <Animated.View style={[s.barFill, { width: i < index ? '100%' : i === index ? progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) : '0%' }]} />
            </View>
          </Pressable>
        ))}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { gap: 22, cursor: 'auto' } as object,
  slide: { gap: 22 },
  image: { aspectRatio: 4 / 3, maxHeight: 420, borderRadius: radius.cardLarge, overflow: 'hidden', backgroundColor: colors.bgSurface2, borderWidth: 1, borderColor: colors.borderDefault },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 24 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '35%', backgroundImage: 'linear-gradient(to top, rgba(11,11,16,0.55), rgba(11,11,16,0))' } as object,
  copy: { gap: 10, minHeight: 150 },
  bars: { flexDirection: 'row', gap: 8 },
  barHit: { flex: 1, paddingVertical: 8 },
  bar: { height: 3, borderRadius: 2, backgroundColor: colors.borderStrong, overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: colors.accent },
});
