import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { glassControlStyle } from '@/components/glassControls';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import {
  formatMapAreaRange,
  MAP_AREA_COLOR,
  MAP_AREA_COLOR_FILL,
  MAP_AREA_MAX_KM,
  MAP_AREA_MIN_KM,
  MAP_AREA_RANGE_STEPS,
  normalizeMapAreaRange,
} from '@/components/mapRadius';

export {
  formatMapAreaRange,
  MAP_AREA_COLOR,
  MAP_AREA_COLOR_FILL,
  MAP_AREA_MAX_KM,
  MAP_AREA_MIN_KM,
  MAP_AREA_RANGE_STEPS,
  normalizeMapAreaRange,
};

interface Props {
  value: number;
  onChange: (value: number) => void;
  onChangeEnd?: (value: number) => void;
  onApply?: () => void;
  resultCount?: number;
  fullScreen?: boolean;
  colors: {
    card: string;
    border: string;
    foreground: string;
    mutedForeground: string;
    actionForeground: string;
    marketplaceBlue?: string;
    marketplaceGold?: string;
    marketplaceLightBlue?: string;
    marketplaceNavy?: string;
    marketplaceSurface?: string;
  };
}
export function MapAreaRange({ value, onChange, onChangeEnd, onApply, resultCount = 0, fullScreen = false, colors }: Props) {
  const [trackWidth, setTrackWidth] = React.useState(0);
  const glassBlur = Platform.OS === 'web'
    ? { backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' } as any
    : undefined;
  const safeValue = normalizeMapAreaRange(value);
  const progress = (safeValue - MAP_AREA_MIN_KM) / (MAP_AREA_MAX_KM - MAP_AREA_MIN_KM);

  const valueFromLocation = (locationX: number) => {
    const coordinate = Number(locationX);
    if (!trackWidth || !Number.isFinite(coordinate)) return null;
    const rawPercent = Math.max(0, Math.min(1, coordinate / trackWidth));
    const percent = rawPercent <= 0.02 ? 0 : rawPercent >= 0.98 ? 1 : rawPercent;
    return normalizeMapAreaRange(MAP_AREA_MIN_KM + percent * (MAP_AREA_MAX_KM - MAP_AREA_MIN_KM));
  };

  const updateFromLocation = (locationX: number) => {
    const nextValue = valueFromLocation(locationX);
    if (nextValue != null) onChange(nextValue);
  };

  const commitFromLocation = (locationX: number) => {
    const nextValue = valueFromLocation(locationX);
    if (nextValue != null) onChangeEnd?.(nextValue);
  };

  return (
    <View style={[
      styles.card,
      fullScreen && styles.fullScreenCard,
      glassBlur,
      { backgroundColor: colors.card, borderColor: colors.border },
    ]}>
        {fullScreen && <View style={[styles.grabber, { backgroundColor: `${colors.marketplaceBlue ?? MAP_AREA_COLOR}30` }]} />}
        <View style={styles.header}>
        <View style={styles.labelWrap}>
            {fullScreen ? (
              <NavyGradientSurface
                style={[
                  styles.iconWrap,
                  styles.fullScreenIconWrap,
                  { backgroundColor: colors.marketplaceNavy ?? MAP_AREA_COLOR },
                ]}
              >
                <Feather name="map-pin" size={18} color={colors.marketplaceSurface ?? colors.actionForeground} />
              </NavyGradientSurface>
            ) : (
              <View style={[styles.iconWrap, { backgroundColor: `${MAP_AREA_COLOR}16` }]}>
                <Feather name="map-pin" size={15} color={MAP_AREA_COLOR} />
              </View>
            )}
            <View>
              <Text style={[styles.label, fullScreen && styles.fullScreenLabel, { color: colors.foreground }]}>Area range</Text>
              <Text style={[styles.helper, fullScreen && styles.fullScreenHelper, { color: colors.mutedForeground }]}>Drag to expand the search area</Text>
            </View>
        </View>
          <View style={[
            styles.valuePill,
            fullScreen && styles.fullScreenValuePill,
            {
              backgroundColor: fullScreen
                ? colors.marketplaceGold ?? `${MAP_AREA_COLOR}10`
                : `${MAP_AREA_COLOR}10`,
              borderColor: fullScreen
                ? colors.marketplaceGold ?? `${MAP_AREA_COLOR}28`
                : `${MAP_AREA_COLOR}28`,
            },
          ]}>
            <Text style={[
              styles.value,
              fullScreen && styles.fullScreenValue,
              { color: fullScreen ? colors.marketplaceNavy ?? colors.foreground : MAP_AREA_COLOR },
            ]}>{formatMapAreaRange(safeValue)}</Text>
          </View>
      </View>
      <View
        style={[styles.trackHitArea, fullScreen && styles.fullScreenTrackHitArea]}
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponderCapture={() => true}
        onMoveShouldSetResponderCapture={() => true}
        onResponderGrant={(event) => updateFromLocation(event.nativeEvent.locationX)}
        onResponderMove={(event) => updateFromLocation(event.nativeEvent.locationX)}
        onResponderRelease={(event) => commitFromLocation(event.nativeEvent.locationX)}
        onResponderTerminate={(event) => commitFromLocation(event.nativeEvent.locationX)}
        onResponderTerminationRequest={() => false}
        accessibilityRole="adjustable"
        accessibilityLabel="Area range"
        accessibilityValue={{
          now: Math.round(safeValue * 1000),
          min: MAP_AREA_MIN_KM * 1000,
          max: MAP_AREA_MAX_KM * 1000,
          text: formatMapAreaRange(safeValue),
        }}
        accessibilityHint="Drag to change the map search radius"
      >
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          {fullScreen ? (
            <LinearGradient
              colors={[colors.marketplaceBlue ?? MAP_AREA_COLOR, colors.marketplaceGold ?? MAP_AREA_COLOR]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={[styles.fill, { width: `${progress * 100}%` }]}
            />
          ) : (
            <View style={[styles.fill, { width: `${progress * 100}%` }]} />
          )}
          {MAP_AREA_RANGE_STEPS.map((step, index) => (
            <View
              key={step}
              pointerEvents="none"
              style={[
                styles.tick,
                {
                  left: `${((step - MAP_AREA_MIN_KM) / (MAP_AREA_MAX_KM - MAP_AREA_MIN_KM)) * 100}%`,
                  backgroundColor: step <= safeValue
                    ? fullScreen ? colors.marketplaceGold ?? MAP_AREA_COLOR : MAP_AREA_COLOR
                    : colors.border,
                },
              ]}
            />
          ))}
          <View
            style={[
              styles.thumb,
              fullScreen && {
                backgroundColor: colors.marketplaceBlue ?? MAP_AREA_COLOR,
                borderColor: colors.marketplaceGold ?? '#FFFDF7',
                shadowColor: colors.marketplaceNavy ?? MAP_AREA_COLOR,
              },
              { left: `${progress * 100}%` },
            ]}
          />
        </View>
      </View>
        <View style={[styles.trackLabels, fullScreen && styles.fullScreenTrackLabels]}>
          <Text style={[styles.trackLabel, fullScreen && styles.fullScreenTrackLabel, { color: colors.mutedForeground }]}>
            {formatMapAreaRange(MAP_AREA_MIN_KM)}
          </Text>
          <Text style={[styles.trackLabel, fullScreen && styles.fullScreenTrackLabel, { color: colors.mutedForeground }]}>
            {formatMapAreaRange(MAP_AREA_MAX_KM)}
          </Text>
        </View>
        {fullScreen && (
          <View style={styles.resultSummary}>
            <View style={styles.resultCopy}>
              <Text style={[styles.resultCount, { color: colors.foreground }]}>{resultCount}</Text>
              <Text style={[styles.resultLabel, { color: colors.foreground }]}>properties in this area</Text>
            </View>
            <View style={styles.resultSwatches} accessibilityElementsHidden importantForAccessibility="no">
              <View style={[styles.resultSwatch, { backgroundColor: colors.marketplaceBlue ?? MAP_AREA_COLOR }]} />
              <View style={[styles.resultSwatch, { backgroundColor: colors.marketplaceGold ?? MAP_AREA_COLOR }]} />
              <View style={[styles.resultSwatch, { backgroundColor: colors.marketplaceNavy ?? MAP_AREA_COLOR }]} />
            </View>
          </View>
        )}
        {onApply && (
          <NavyGradientPressable
            onPress={onApply}
            accessibilityRole="button"
            accessibilityLabel={`Show ${resultCount} properties from this area in Explore`}
            style={({ pressed }) => [
              styles.applyButton,
              fullScreen && styles.fullScreenApplyButton,
              glassControlStyle({
                action: colors.marketplaceNavy ?? MAP_AREA_COLOR,
                actionGlass: colors.marketplaceNavy ?? MAP_AREA_COLOR,
                actionGlassBorder: colors.marketplaceNavy ?? MAP_AREA_COLOR,
              }, 'action'),
              { opacity: pressed ? 0.82 : 1 },
            ]}
          >
            <Text style={[styles.applyText, fullScreen && styles.fullScreenApplyText, { color: fullScreen ? colors.marketplaceSurface ?? colors.actionForeground : colors.actionForeground }]}>
              Show {resultCount} properties in Explore
            </Text>
            <Feather name="arrow-right" size={14} color={fullScreen ? colors.marketplaceSurface ?? colors.actionForeground : colors.actionForeground} />
          </NavyGradientPressable>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingTop: 13,
    paddingBottom: 9,
    shadowColor: '#001F3F',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  fullScreenCard: {
    borderRadius: 25,
    paddingHorizontal: 17,
    paddingTop: 9,
    paddingBottom: 14,
    borderWidth: 0,
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -3 },
    elevation: 9,
  },
  grabber: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 3,
    marginBottom: 13,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  labelWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  iconWrap: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  fullScreenIconWrap: {
    width: 40,
    height: 44,
    borderRadius: 13,
    shadowColor: '#001F3F',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  label: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  fullScreenLabel: { fontSize: 14 },
  helper: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 2 },
  fullScreenHelper: { fontSize: 12, lineHeight: 17, marginTop: 3, maxWidth: 175 },
  valuePill: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6 },
  fullScreenValuePill: { borderWidth: 0, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 10 },
  value: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  fullScreenValue: { fontSize: 12 },
  trackHitArea: { paddingTop: 14, paddingBottom: 5, position: 'relative' },
  fullScreenTrackHitArea: { paddingTop: 17, paddingBottom: 7 },
  track: { height: 6, borderRadius: 4, position: 'relative' },
  fill: { height: 6, borderRadius: 4, backgroundColor: MAP_AREA_COLOR },
  tick: {
    position: 'absolute',
    top: 0,
    marginLeft: -1,
    width: 2,
    height: 8,
    borderRadius: 1,
  },
  thumb: {
    position: 'absolute',
    top: -6,
    marginLeft: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: MAP_AREA_COLOR,
    borderWidth: 3,
    borderColor: '#FFFDF7',
    shadowColor: '#001F3F',
    shadowOpacity: 0.24,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  trackLabels: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 1 },
  fullScreenTrackLabels: { paddingTop: 2 },
  trackLabel: { fontFamily: 'Inter_500Medium', fontSize: 9 },
  fullScreenTrackLabel: { fontSize: 11 },
  resultSummary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 15, marginBottom: 1 },
  resultCopy: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultCount: { fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 22 },
  resultLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  resultSwatches: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  resultSwatch: { width: 12, height: 17, borderRadius: 5 },
  applyButton: {
    minHeight: 38,
    marginTop: 11,
    borderRadius: 10,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullScreenApplyButton: { minHeight: 48, marginTop: 14, borderRadius: 16, paddingHorizontal: 15, borderWidth: 1 },
  applyText: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 11 },
  fullScreenApplyText: { fontSize: 14 },
});
