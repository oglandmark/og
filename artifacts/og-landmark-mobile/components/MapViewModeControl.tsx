import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

export type MapViewMode = 'map' | 'satellite';

const OPTIONS: { value: MapViewMode; label: string; icon: 'map-marked-alt' | 'satellite' }[] = [
  { value: 'map', label: 'Map', icon: 'map-marked-alt' },
  { value: 'satellite', label: 'Satellite', icon: 'satellite' },
];

interface Props {
  mode: MapViewMode;
  onChange: (mode: MapViewMode) => void;
  top?: number;
  left?: number;
  right?: number;
  horizontal?: boolean;
  buttonHeight?: number;
  variant?: 'default' | 'mapSearch';
}

export function MapViewModeControl({
  mode,
  onChange,
  top = 100,
  left = 12,
  right,
  horizontal = false,
  buttonHeight = 30,
  variant = 'default',
}: Props) {
  const colors = useColors();
  const isMapSearch = variant === 'mapSearch';
  const glassBlur = Platform.OS === 'web'
    ? { backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' } as any
    : undefined;

  return (
    <View style={[
      styles.container,
      horizontal && styles.horizontalContainer,
      {
        backgroundColor: isMapSearch ? colors.marketplaceSurface ?? colors.glassCard : colors.glassCard,
        borderColor: isMapSearch ? colors.marketplaceBorder ?? colors.glassBorder : colors.glassBorder,
      },
      glassBlur,
      { top, left, right },
    ]}>
      {OPTIONS.map((option) => {
        const selected = mode === option.value;
        return (
          <NavyGradientPressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={`${option.label} map view`}
            accessibilityState={{ selected }}
            testID={`map-view-mode-${option.value}`}
            onPress={() => onChange(option.value)}
            style={[
              styles.button,
              horizontal && styles.horizontalButton,
              horizontal && { height: buttonHeight, minHeight: buttonHeight },
              horizontal && option.value === 'map' && [
                styles.firstHorizontalButton,
                { borderRightColor: isMapSearch ? colors.marketplaceBorder ?? colors.glassBorder : colors.glassBorder },
              ],
              selected
                ? isMapSearch
                  ? { backgroundColor: colors.marketplaceNavy ?? colors.primaryAction, borderColor: colors.marketplaceNavy ?? colors.primaryAction }
                  : glassControlStyle(colors, 'utility')
                : isMapSearch
                  ? { backgroundColor: colors.marketplaceSurface ?? colors.glassCard, borderColor: 'transparent' }
                  : { backgroundColor: colors.actionGlassSoft, borderColor: 'transparent' },
              { borderBottomColor: isMapSearch ? 'transparent' : selected ? colors.primaryAction : 'transparent' },
            ]}
          >
            <View style={styles.optionContent}>
              <FontAwesome5
                name={option.icon}
                size={14}
                color={selected
                  ? isMapSearch ? colors.marketplaceSurface ?? colors.primaryActionForeground : colors.marketplaceGold
                  : isMapSearch ? colors.marketplaceMuted ?? colors.action : colors.action}
              />
              <Text style={[
                styles.label,
                { color: selected
                  ? isMapSearch ? colors.marketplaceSurface ?? colors.primaryActionForeground : colors.marketplaceGold
                  : isMapSearch ? colors.marketplaceMuted ?? colors.action : colors.action },
              ]}>
                {option.label}
              </Text>
            </View>
          </NavyGradientPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 100,
    left: 12,
    zIndex: 1000,
    alignItems: 'stretch',
    gap: 2,
    padding: 3,
    borderWidth: 1,
    borderRadius: 10,
    shadowColor: 'transparent',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  horizontalContainer: {
    flexDirection: 'row',
    gap: 0,
    padding: 0,
    borderWidth: 1,
    overflow: 'hidden',
    borderRadius: 15,
  },
  button: {
    width: 84,
    minHeight: 36,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    backgroundColor: 'transparent',
  },
  horizontalButton: {
    flex: 1,
    width: undefined,
    paddingHorizontal: 4,
  },
  firstHorizontalButton: {
    borderRightWidth: 1,
    borderRightColor: '#001F3F',
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
});