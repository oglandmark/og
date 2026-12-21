import React from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { useColors } from '@/hooks/useColors';

type PopupColors = ReturnType<typeof useColors>;

export function popupOptionStyle(colors: PopupColors, selected = false): ViewStyle {
  return {
    backgroundColor: selected
      ? `${colors.marketplaceBlue}12`
      : colors.marketplaceSurface,
    borderColor: selected
      ? `${colors.marketplaceBlue}66`
      : colors.marketplaceBorder,
    borderWidth: 1,
  };
}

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
  const surfaceColor = colors.marketplaceSurface;
  return (
    <View
      {...props}
      style={[
        styles.surface,
        {
          backgroundColor: 'transparent',
          borderColor: colors.marketplaceBorder,
          borderRadius: radius,
          shadowColor: colors.marketplaceNavy,
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.glassLayer,
          { backgroundColor: surfaceColor, borderRadius: radius },
        ]}
      >
        <LinearGradient
          colors={[`${colors.marketplaceBlue}12`, `${colors.marketplaceGold}08`, 'transparent']}
          locations={[0, 0.42, 1]}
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
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 9 },
    elevation: 10,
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
