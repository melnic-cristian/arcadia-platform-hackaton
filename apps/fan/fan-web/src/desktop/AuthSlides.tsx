import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { AUTH_SLIDE_DURATION, authSlides as SLIDES } from '@shared/auth-slides';
import { authSlideImages } from '../ui/authSlideImages';
import { Text } from '../ui/Text';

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
    const anim = Animated.timing(progress, { toValue: 1, duration: AUTH_SLIDE_DURATION * (1 - done.current), useNativeDriver: false });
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
          <Image source={authSlideImages[slide.key]} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={slide.title} />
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
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '35%', backgroundImage: 'linear-gradient(to top, rgba(11,11,16,0.55), rgba(11,11,16,0))' } as object,
  copy: { gap: 10, minHeight: 150 },
  bars: { flexDirection: 'row', gap: 8 },
  barHit: { flex: 1, paddingVertical: 8 },
  bar: { height: 3, borderRadius: 2, backgroundColor: colors.borderStrong, overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: colors.accent },
});
