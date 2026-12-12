import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { AUTH_SLIDE_DURATION, authSlides, type AuthSlideKey } from './auth-slides';

export function CompactAuthSlides({ active, images }: {
  active: boolean;
  images: Record<AuthSlideKey, ImageSourcePropType>;
}) {
  const [index, setIndex] = useState(0);
  const [foreground, setForeground] = useState(() => AppState.currentState === 'active');
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let subscribed = true;
    const updateReduceMotion = (enabled: boolean) => { if (subscribed) setReduceMotion(enabled); };
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', updateReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(updateReduceMotion, () => {});

    const updateAppState = (state: typeof AppState.currentState) => setForeground(state === 'active');
    const app = AppState.addEventListener('change', updateAppState);
    updateAppState(AppState.currentState);

    return () => {
      subscribed = false;
      motion?.remove();
      app?.remove();
    };
  }, []);

  useEffect(() => {
    if (!active || !foreground || reduceMotion) return;
    const timer = setTimeout(() => setIndex(i => (i + 1) % authSlides.length), AUTH_SLIDE_DURATION);
    return () => clearTimeout(timer);
  }, [active, foreground, index, reduceMotion]);

  const slide = authSlides[index]!;
  return (
    <View style={s.root}>
      <View style={s.frame}>
        <Image source={images[slide.key]} style={s.image} resizeMode="cover" accessible accessibilityLabel={slide.title} />
      </View>
      <View style={s.controls}>
        {authSlides.map((item, i) => (
          <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: i === index }}
            accessibilityLabel={`Slide ${i + 1} of ${authSlides.length}: ${item.title}`} onPress={() => setIndex(i)} style={s.hit}>
            <View style={[s.indicator, i === index && s.selected]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  frame: { aspectRatio: 2, borderRadius: radius.cardLarge, overflow: 'hidden', backgroundColor: colors.bgSurface2 },
  image: { width: '100%', height: '100%' },
  controls: { flexDirection: 'row', justifyContent: 'center' },
  hit: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  indicator: { width: 20, height: 3, borderRadius: 2, backgroundColor: colors.borderStrong },
  selected: { backgroundColor: colors.accent },
});
