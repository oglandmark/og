import React from 'react';
import {
  GestureResponderEvent,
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

type AnimatedPressableProps = Omit<PressableProps, 'style' | 'children'> & {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
};

export function AnimatedPressable({
  children,
  style,
  scaleTo = 0.965,
  onPressIn,
  onPressOut,
  ...props
}: AnimatedPressableProps) {
  const reduceMotion = useReducedMotion();
  const pressScale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));
  const flattened = StyleSheet.flatten(style) ?? {};
  const { backgroundColor, ...surfaceStyle } = flattened;

  const handlePressIn = React.useCallback(
    (event: GestureResponderEvent) => {
      onPressIn?.(event);
      if (!reduceMotion) {
        pressScale.value = withSpring(scaleTo, {
          damping: 18,
          stiffness: 320,
          mass: 0.5,
        });
      }
    },
    [onPressIn, pressScale, reduceMotion, scaleTo],
  );

  const handlePressOut = React.useCallback(
    (event: GestureResponderEvent) => {
      onPressOut?.(event);
      pressScale.value = reduceMotion
        ? 1
        : withSpring(1, {
            damping: 18,
            stiffness: 320,
            mass: 0.5,
          });
    },
    [onPressOut, pressScale, reduceMotion],
  );

  return (
    <MotionPressable
      {...props}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[surfaceStyle, animatedStyle]}
    >
      {!!backgroundColor && (
        <NavyGradientSurface
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor, borderRadius: flattened.borderRadius }]}
        />
      )}
      {children}
    </MotionPressable>
  );
}