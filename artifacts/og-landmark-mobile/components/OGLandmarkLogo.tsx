/** Monochrome navy OG Landmark roof-and-OG brand mark. */
import React, { useCallback, useEffect } from 'react';
import { Image, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Platform } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ReduceMotion,
} from 'react-native-reanimated';

const NAVY_MARK = require('../assets/images/og-landmark-official-mark-navy.png');
const LIGHT_MARK = require('../assets/images/og-landmark-official-mark-white.png');

const AnimatedMark = Animated.createAnimatedComponent(Image);

export function OGLandmarkLogo({
  size = 80,
  inverse = false,
  animateOnWeb = false,
  focused,
}: {
  size?: number;
  inverse?: boolean;
  animateOnWeb?: boolean;
  focused?: boolean;
}) {
  const scale = useSharedValue(1);

  const startAnimation = useCallback(() => {
    cancelAnimation(scale);
    scale.value = 1;
    // The user explicitly wants the brand-mark animation on iOS even when
    // Reduce Motion is enabled. Keep this exception local to the logo.
    if (Platform.OS === 'web' && !animateOnWeb) return;
    scale.value = withDelay(
      5_000,
      withRepeat(
        withSequence(
          ReduceMotion.Never,
          withTiming(1.035, {
            duration: 950,
            easing: Easing.inOut(Easing.quad),
            reduceMotion: ReduceMotion.Never,
          }),
          withTiming(1, {
            duration: 950,
            easing: Easing.inOut(Easing.quad),
            reduceMotion: ReduceMotion.Never,
          }),
        ),
        -1,
        false,
        undefined,
        ReduceMotion.Never,
      ),
      ReduceMotion.Never,
    );
  }, [animateOnWeb, scale]);
  const stopAnimation = useCallback(() => {
    cancelAnimation(scale);
    scale.value = 1;
  }, [scale]);

  useFocusEffect(
    useCallback(() => {
      if (focused !== undefined) return undefined;
      startAnimation();
      return stopAnimation;
    }, [focused, startAnimation, stopAnimation]),
  );
  useEffect(() => {
    if (focused === undefined) return undefined;
    if (!focused) {
      stopAnimation();
      return undefined;
    }
    startAnimation();
    return stopAnimation;
  }, [focused, startAnimation, stopAnimation]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedMark
      source={inverse ? LIGHT_MARK : NAVY_MARK}
      resizeMode="contain"
      style={[styles.mark, { width: size, height: size }, animatedStyle]}
      accessibilityRole="image"
      accessibilityLabel="Official OG Landmark logo mark"
    />
  );
}

const styles = StyleSheet.create({
  mark: { alignSelf: 'center' },
});
