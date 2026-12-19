import React, { ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { createWaveEdgeCssClipPath } from './wave-edge-mask-path';

type WaveEdgeMaskProps = {
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function WaveEdgeMask({
  width,
  height,
  style,
  children,
}: WaveEdgeMaskProps) {
  const clipPath = createWaveEdgeCssClipPath(width, height);
  const platformClipStyle = {
    clipPath,
    WebkitClipPath: clipPath,
  } as ViewStyle;

  return (
    <View style={[StyleSheet.absoluteFill, style, platformClipStyle]}>
      {children}
    </View>
  );
}
