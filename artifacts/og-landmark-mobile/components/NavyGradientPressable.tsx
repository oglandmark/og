import React, { useState } from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';

const MotionPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style' | 'children'> & {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  activeOpacity?: number;
  gradientDirection?: 'vertical' | 'horizontal';
};

/** Pressable equivalent that paints navy fills with the shared splash gradient. */
export function NavyGradientPressable({
  children,
  style,
  activeOpacity,
  gradientDirection = 'vertical',
  onPressIn,
  onPressOut,
  ...props
}: Props) {
  const [pressed, setPressed] = useState(false);
  const reduceMotion = useReducedMotion();
  const pressScale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));
  const resolved = typeof style === 'function' ? style({ pressed }) : style;
  const flattened = StyleSheet.flatten(resolved) ?? {};
  const { backgroundColor, ...rest } = flattened;
  const pressedOpacity = pressed && activeOpacity != null
    ? (typeof flattened.opacity === 'number' ? flattened.opacity : 1) * activeOpacity
    : flattened.opacity;

  return (
    <MotionPressable
      {...props}
      onPressIn={(event) => {
        setPressed(true);
        if (!reduceMotion) {
          pressScale.value = withSpring(0.975, { damping: 18, stiffness: 320, mass: 0.5 });
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        pressScale.value = reduceMotion
          ? 1
          : withSpring(1, { damping: 18, stiffness: 320, mass: 0.5 });
        onPressOut?.(event);
      }}
      style={[rest, animatedStyle, activeOpacity != null ? { opacity: pressedOpacity } : undefined]}
    >
      {!!backgroundColor && (
        <NavyGradientSurface
          pointerEvents="none"
          gradientDirection={gradientDirection}
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor,
              borderRadius: flattened.borderRadius,
              overflow: 'hidden',
            },
          ]}
        />
      )}
      {children}
    </MotionPressable>
  );
}
