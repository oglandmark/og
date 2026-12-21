import React, { useState } from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';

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
  const resolved = typeof style === 'function' ? style({ pressed }) : style;
  const flattened = StyleSheet.flatten(resolved) ?? {};
  const { backgroundColor, ...rest } = flattened;
  const pressedOpacity = pressed && activeOpacity != null
    ? (typeof flattened.opacity === 'number' ? flattened.opacity : 1) * activeOpacity
    : flattened.opacity;

  return (
    <Pressable
      {...props}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[rest, activeOpacity != null ? { opacity: pressedOpacity } : undefined]}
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
    </Pressable>
  );
}
