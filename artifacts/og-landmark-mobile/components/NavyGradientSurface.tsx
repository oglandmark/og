import React from 'react';
import { StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useColors } from '@/hooks/useColors';

type Props = Omit<ViewProps, 'style'> & {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  gradientDirection?: 'vertical' | 'horizontal';
};

function navyAlpha(color: unknown): number | null {
  if (typeof color !== 'string') return null;
  const hex = color.trim().match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (hex) {
    const expanded = hex.length === 3 || hex.length === 4
      ? [...hex].map((channel) => channel + channel).join('')
      : hex;
    const channels = expanded.slice(0, 6).match(/.{2}/g)?.map((channel) => parseInt(channel, 16));
    if (channels?.[0] === 0 && channels[1] === 31 && channels[2] === 63) {
      return expanded.length === 8 ? parseInt(expanded.slice(6, 8), 16) / 255 : 1;
    }
  }
  const rgba = color.match(/^rgba?\(([^)]+)\)$/i)?.[1];
  if (rgba) {
    const [r, g, b, a] = rgba.split(',').map((part) => Number.parseFloat(part.trim()));
    if (r === 0 && g === 31 && b === 63) return Number.isFinite(a) ? a! : 1;
  }
  return null;
}

/** Uses the splash's semantic stops only when the supplied fill is navy. */
export function NavyGradientSurface({
  children,
  style,
  gradientDirection = 'vertical',
  ...props
}: Props) {
  const colors = useColors();
  const flattened = StyleSheet.flatten(style) ?? {};
  const alpha = navyAlpha(flattened.backgroundColor);
  const isPrimaryAction = flattened.backgroundColor === colors.authActionStart;
  const { backgroundColor: _backgroundColor, ...surfaceStyle } = flattened;
  if (alpha === null && !isPrimaryAction) return <View {...props} style={style}>{children}</View>;
  const showGlassSheen = !isPrimaryAction && alpha !== null && alpha >= 0.5 && alpha < 1;

  const gradientStops = isPrimaryAction
    ? [colors.authActionStart, colors.authActionMid, colors.authActionEnd]
    : [colors.splashGradientTop, colors.splashGradientMid, colors.splashGradientBottom];
  const stops = gradientStops
    .map((color) => {
      const rgb = color.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
      const alphaHex = Math.round((alpha ?? 1) * 255).toString(16).padStart(2, '0');
      return rgb ? `#${rgb[1]}${rgb[2]}${rgb[3]}${alphaHex}` : color;
    });
  const gradientStart = isPrimaryAction
    ? { x: 0, y: 0.5 }
    : gradientDirection === 'horizontal' ? { x: 0, y: 0.5 } : undefined;
  const gradientEnd = isPrimaryAction
    ? { x: 1, y: 0.5 }
    : gradientDirection === 'horizontal' ? { x: 1, y: 0.5 } : undefined;

  return (
    <View {...props} style={surfaceStyle}>
      <LinearGradient
        pointerEvents="none"
        colors={stops as [string, string, ...string[]]}
        locations={isPrimaryAction ? [0, 0.48, 1] : [0, 0.44, 1]}
        start={gradientStart}
        end={gradientEnd}
        style={[StyleSheet.absoluteFill, { borderRadius: flattened.borderRadius }]}
      />
      {showGlassSheen && (
        <LinearGradient
          pointerEvents="none"
          colors={[colors.actionGlassHighlight, 'transparent']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: flattened.borderRadius }]}
        />
      )}
      {children}
    </View>
  );
}
