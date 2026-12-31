import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { OGLandmarkLogo } from '@/components/OGLandmarkLogo';

const NAVY_WORDMARK = require('../assets/images/og-landmark-official-wordmark-navy.png');
const LIGHT_WORDMARK = require('../assets/images/og-landmark-official-wordmark-white.png');

export function BrandMark({
  inverse = false,
  size = 'default',
  showName = true,
  compact = false,
  animateOnWeb = false,
  focused,
  markSize,
  wordmarkWidth,
  wordmarkHeight,
  gap,
}: {
  inverse?: boolean;
  size?: 'default' | 'hero';
  showName?: boolean;
  compact?: boolean;
  animateOnWeb?: boolean;
  focused?: boolean;
  markSize?: number;
  wordmarkWidth?: number;
  wordmarkHeight?: number;
  gap?: number;
}) {
  const resolvedMarkSize = markSize ?? (size === 'hero' ? (!showName ? 116 : 68) : compact ? 38 : 46);
  return (
    <View
      style={[
        styles.container,
        compact && styles.compactContainer,
        size === 'hero' && styles.heroContainer,
        gap === undefined ? null : { gap },
      ]}
    >
      <OGLandmarkLogo
        size={resolvedMarkSize}
        inverse={inverse}
        animateOnWeb={animateOnWeb}
        focused={focused}
      />
      {showName && (
        <Image
          source={inverse ? LIGHT_WORDMARK : NAVY_WORDMARK}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="OG Landmark wordmark"
          style={[
            styles.wordmark,
            compact && styles.compactWordmark,
            size === 'hero' && styles.heroWordmark,
            wordmarkWidth === undefined ? null : { width: wordmarkWidth },
            wordmarkHeight === undefined ? null : { height: wordmarkHeight },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  compactContainer: { gap: 6 },
  wordmark: { width: 136, height: 15, flexShrink: 1 },
  compactWordmark: { width: 109, height: 12 },
  heroContainer: { justifyContent: 'center', gap: 13 },
  heroWordmark: { width: 181, height: 20 },
});