import React from 'react';
import { StyleSheet, Text as NativeText, View } from 'react-native';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { OGLandmarkLogo } from '@/components/OGLandmarkLogo';
import { useColors } from '@/hooks/useColors';
import brandColors from '@/constants/colors';

export function BrandMark({
  inverse = false,
  size = 'default',
  showName = true,
  compact = false,
  animateOnWeb = false,
  focused,
}: {
  inverse?: boolean;
  size?: 'default' | 'hero';
  showName?: boolean;
  compact?: boolean;
  animateOnWeb?: boolean;
  focused?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.container, compact && styles.compactContainer, size === 'hero' && styles.heroContainer]}>
      <OGLandmarkLogo
        size={size === 'hero' ? (!showName ? 116 : 68) : compact ? 38 : 46}
        inverse={inverse}
        animateOnWeb={animateOnWeb}
        focused={focused}
      />
      {showName && (
        <View>
          <NativeText
            accessibilityLabel="OG Landmark"
            numberOfLines={1}
            adjustsFontSizeToFit={compact}
            minimumFontScale={0.8}
            style={[
              styles.title,
              compact && styles.compactTitle,
              { color: inverse ? colors.background : colors.action },
              size === 'hero' && styles.heroTitle,
            ]}
          >
            OG Landmark
          </NativeText>
          <Text style={[styles.subtitle, { color: inverse ? colors.background : colors.action }, size === 'hero' && styles.heroSubtitle]}>REAL ESTATE</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  compactContainer: { gap: 6 },
  title: { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 15, letterSpacing: 0.2, flexShrink: 0, color: '#001F3F' },
  compactTitle: { fontSize: 15, letterSpacing: 0.1 },
  subtitle: { fontFamily: 'Inter_500Medium', fontSize: 8, letterSpacing: 2.3, color: brandColors.light.action, marginTop: 2 },
  heroContainer: { justifyContent: 'center', gap: 13 },
  heroTitle: { fontSize: 20, letterSpacing: 0.5 },
  heroSubtitle: { fontSize: 9, letterSpacing: 3.1, marginTop: 4 },
});