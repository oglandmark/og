import MaskedView from '@react-native-masked-view/masked-view';
import React, { ComponentType, ReactNode } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { createWaveEdgeMaskPath } from './wave-edge-mask-path';

type NativeMaskedViewProps = {
  maskElement: React.ReactElement;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

type WaveEdgeMaskProps = {
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function WaveEdgeMask({
  height,
  style,
  children,
}: WaveEdgeMaskProps) {
  const maskHeight = Math.max(1, height);
  const CompatibleMaskedView =
    MaskedView as unknown as ComponentType<NativeMaskedViewProps>;

  return (
    <CompatibleMaskedView
      style={[StyleSheet.absoluteFill, style]}
      maskElement={
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 400 ${maskHeight}`}
          preserveAspectRatio="none"
        >
          <Path d={createWaveEdgeMaskPath(maskHeight)} fill="white" />
        </Svg>
      }
    >
      {children}
    </CompatibleMaskedView>
  );
}
