import React from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { useColors } from '@/hooks/useColors';

type PopupColors = ReturnType<typeof useColors>;

type PopupGlassSurfaceProps = Omit<ViewProps, 'style'> & {
  children: React.ReactNode;
  colors?: PopupColors;
  style?: StyleProp<ViewStyle>;
  radius?: number;
};

/**
 * Opaque-enough branded popup surface. This deliberately uses a static
 * semantic tint and gradient rather than GPU-backed blur on Android.
 */
export function PopupGlassSurface({
  children,
  colors: suppliedColors,
  style,
  radius = 26,
  ...props
}: PopupGlassSurfaceProps) {
  const hookColors = useColors();
  const colors = suppliedColors ?? hookColors;
  return (
    <View
      {...props}
      style={[
        styles.surface,
        {
          backgroundColor: 'transparent',
          borderColor: colors.glassBorder,
          borderRadius: radius,
          shadowColor: colors.shadow,
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.glassLayer,
          { backgroundColor: colors.glassCard, borderRadius: radius },
        ]}
      >
        <LinearGradient
          colors={[colors.glassOverlay, 'transparent']}
          locations={[0, 0.64]}
          style={[styles.highlight, { borderTopLeftRadius: radius, borderTopRightRadius: radius }]}
        />
      </View>
      {children}
    </View>
  );
}

export const popupScrimColor = (colors: PopupColors) => colors.popupScrim;

const styles = StyleSheet.create({
  surface: {
    borderWidth: 1,
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  glassLayer: {
    overflow: 'hidden',
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 58,
  },
});
