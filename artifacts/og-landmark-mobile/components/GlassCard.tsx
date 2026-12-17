import React from 'react';
import { StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useColors } from '@/hooks/useColors';

type GlassCardProps = ViewProps & {
  children: React.ReactNode;
  intensity?: number;
  contentStyle?: StyleProp<ViewStyle>;
};

export function GlassCard({
  children,
  style,
  contentStyle,
  intensity = 42,
  ...props
}: GlassCardProps) {
  const colors = useColors();

  return (
    <View {...props} style={[styles.shell, style]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassOverlay }]} />
      <LinearGradient
        pointerEvents="none"
        colors={[colors.glassOverlay, '#FFFDF700']}
        style={styles.highlight}
      />
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    shadowColor: '#001F3F',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 0,
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 34,
  },
});
