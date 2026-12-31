import React, { useEffect } from 'react';
import { StyleProp, Text as NativeText, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

type AnimatedRevealProps = {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
};

export function AnimatedReveal({
  children,
  delay = 0,
  distance = 8,
  style,
}: AnimatedRevealProps) {
  const reduceMotion = useReducedMotion();
  const maxDistance = Math.min(Math.max(distance, 0), 10);
  const revealOffset = useSharedValue(reduceMotion ? 0 : maxDistance);

  useEffect(() => {
    if (reduceMotion) {
      revealOffset.value = 0;
      return;
    }

    // Legacy delay values are intentionally ignored: content should be ready
    // immediately, with only a short UI-thread settling motion.
    revealOffset.value = withTiming(0, {
      duration: 190,
      easing: Easing.out(Easing.cubic),
    });
  }, [reduceMotion, revealOffset]);

  const animatedStyle = useAnimatedStyle(() => {
    const progress = maxDistance === 0
      ? 1
      : Math.min(1, Math.max(0, 1 - revealOffset.value / maxDistance));

    return {
      opacity: 0.92 + progress * 0.08,
      transform: [
        { translateY: revealOffset.value },
        { scale: 0.99 + progress * 0.01 },
      ],
    };
  }, [maxDistance]);

  void delay;
  const safeChildren = React.Children.map(children, (child, index) => {
    if (typeof child === 'string') {
      // JSX formatting between siblings becomes whitespace-only text nodes.
      // A native View cannot render those directly, so drop them.
      if (!child.trim()) return null;
      return <NativeText key={`animated-text-${index}`}>{child}</NativeText>;
    }

    // Numbers are also text nodes in React Native and need a Text parent.
    if (typeof child === 'number') {
      return <NativeText key={`animated-number-${index}`}>{child}</NativeText>;
    }

    return child;
  });
  return <Animated.View style={[style, animatedStyle]}>{safeChildren}</Animated.View>;
}
