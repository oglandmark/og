/** ExploreMapView — native platforms use the shared Mapbox WebView renderer. */
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { MapAreaRange, MAP_AREA_COLOR } from '@/components/MapAreaRange';
import brandColors from '@/constants/colors';
import {
  countPointsWithinRadius,
  MAP_AREA_DEFAULT_KM,
  MAP_AREA_MAX_KM,
  mapAreaZoomForRadius,
  normalizeMapAreaRange,
} from '@/components/mapRadius';
import { ExpoGoMapFallback, type ExpoGoMapPoint } from '@/components/ExpoGoMapFallback';
import { DEFAULT_EXPLORE_MAP_CENTER } from '@/lib/exploreMapRegion';
import { getPropertyCoordinates } from '@/lib/propertyCoordinates';

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
  centerLat: number;
  centerLng: number;
}

interface MapProperty {
  id: string | number;
  latitude?: number;
  longitude?: number;
  lat?: number;
  lng?: number;
  coordinatesProvided?: boolean;
  location?: { latitude?: number | null; longitude?: number | null } | null;
  price?: string | number;
  title?: string;
  type?: string;
  address?: string;
  city?: string;
}

interface Props {
  properties?: MapProperty[];
  onSelect: (id: string | number) => void;
  selectedId?: string | number;
  userLat?: number;
  userLng?: number;
  centerLat?: number;
  centerLng?: number;
  count?: number;
  colors?: any;
  fullScreen?: boolean;
  compactPreview?: boolean;
  initialRadiusKm?: number;
  onApplyArea?: (area: { lat: number; lng: number; radiusKm: number }) => void;
}

function formatPrice(price?: string | number): string {
  const n = typeof price === 'string'
    ? Number(price.replace(/[^0-9.]/g, ''))
    : Number(price ?? 0);
  if (!n || !Number.isFinite(n)) return '';
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(n % 10_000_000 === 0 ? 0 : 1)} Cr`;
  if (n >= 100_000) return `${(n / 100_000).toFixed(n % 100_000 === 0 ? 0 : 1)} Lac`;
  return n.toLocaleString();
}

export function ExploreMapView({
  properties = [],
  onSelect,
  userLat,
  userLng,
  centerLat,
  centerLng,
  colors,
  fullScreen,
  compactPreview = false,
  initialRadiusKm,
  onApplyArea,
}: Props) {
  const initialLat = centerLat ?? userLat ?? DEFAULT_EXPLORE_MAP_CENTER.latitude;
  const initialLng = centerLng ?? userLng ?? DEFAULT_EXPLORE_MAP_CENTER.longitude;
  const [areaRadiusKm, setAreaRadiusKm] = useState(() =>
    normalizeMapAreaRange(initialRadiusKm ?? (fullScreen ? MAP_AREA_MAX_KM : MAP_AREA_DEFAULT_KM)),
  );
  const [committedZoom, setCommittedZoom] = useState(() =>
    mapAreaZoomForRadius(initialRadiusKm ?? (fullScreen ? MAP_AREA_MAX_KM : MAP_AREA_DEFAULT_KM)),
  );
  const [areaCenter, setAreaCenter] = useState({ latitude: initialLat, longitude: initialLng });

  useEffect(() => {
    setAreaCenter({ latitude: initialLat, longitude: initialLng });
  }, [initialLat, initialLng]);

  const validProperties = useMemo(
    () => properties.filter((property) => getPropertyCoordinates({
      lat: property.latitude ?? property.lat,
      lng: property.longitude ?? property.lng,
      coordinatesProvided: property.coordinatesProvided,
      location: property.location,
    }) !== null),
    [properties],
  );

  const points = useMemo<ExpoGoMapPoint[]>(() => {
    const listingPoints = validProperties.flatMap((property) => {
      const coordinates = getPropertyCoordinates({
        lat: property.latitude ?? property.lat,
        lng: property.longitude ?? property.lng,
        coordinatesProvided: property.coordinatesProvided,
        location: property.location,
      });
      return coordinates ? [{
        id: property.id,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        label: formatPrice(property.price),
      }] : [];
    });
    if (userLat != null && userLng != null) {
      listingPoints.push({ id: '__user__', latitude: userLat, longitude: userLng, label: '' });
    }
    return listingPoints;
  }, [validProperties, userLat, userLng]);

  const areaPropertyCount = useMemo(
    () => countPointsWithinRadius(validProperties, areaCenter, areaRadiusKm),
    [validProperties, areaCenter, areaRadiusKm],
  );

  const handleRegionChange = (region: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  }) => {
    setAreaCenter({ latitude: region.latitude, longitude: region.longitude });
  };

  return (
    <View style={[styles.container, compactPreview && styles.compactPreview, fullScreen && styles.fullScreenContainer]}>
      <ExpoGoMapFallback
        latitude={areaCenter.latitude}
        longitude={areaCenter.longitude}
        zoom={committedZoom}
        points={points}
         darkPriceMarkers={compactPreview}
        mapSearchStyle={Boolean(fullScreen)}
        radiusKm={areaRadiusKm}
        interactive
        showAreaRadius={!compactPreview}
        showModeControl={!compactPreview}
        showZoomControls={!compactPreview}
        modeControlTop={fullScreen ? 66 : 100}
        modeControlLeft={fullScreen ? 60 : 12}
        modeControlRight={fullScreen ? 18 : undefined}
        modeControlHorizontal={Boolean(fullScreen)}
        modeControlButtonHeight={38}
        modeControlVariant={fullScreen ? 'mapSearch' : 'default'}
        onRegionChange={handleRegionChange}
        onSelect={(id) => {
          if (id !== '__user__') onSelect(id);
        }}
      />

      {!fullScreen && !compactPreview && (
        <View
          pointerEvents="none"
          style={[styles.mapContextBadge, {
            backgroundColor: colors?.card ?? '#FFFDF7',
            borderColor: colors?.border ?? '#001F3F',
          }]}
        >
          <FontAwesome5 name="map-marked-alt" size={16} color="#001F3F" />
          <View>
            <Text style={[styles.mapContextKicker, { color: colors?.action ?? brandColors.light.action }]}>LIVE LISTINGS</Text>
            <Text style={[styles.mapContextTitle, { color: '#001F3F' }]}>Explore the area</Text>
          </View>
        </View>
      )}

      {!fullScreen && !compactPreview && <View
        pointerEvents="none"
        style={[styles.countBadge, {
          backgroundColor: colors?.card ?? '#FFFDF7',
          borderColor: colors?.border ?? '#001F3F',
        }]}
      >
        <View style={[styles.countDot, { backgroundColor: MAP_AREA_COLOR }]} />
        <Text style={[styles.countText, { color: colors?.foreground ?? '#001F3F' }]}>
          {areaPropertyCount} on map
        </Text>
      </View>}

      {validProperties.length === 0 && (
        <View pointerEvents="none" style={styles.mapEmpty}>
          <View style={[styles.mapEmptyCard, {
            backgroundColor: colors?.card ?? '#FFFDF7',
            borderColor: colors?.border ?? '#001F3F',
          }]}>
            <Feather name="map-pin" size={18} color={colors?.primary ?? brandColors.light.primary} />
            <Text style={[styles.mapEmptyTitle, { color: colors?.foreground ?? '#001F3F' }]}>
              No listings in this area
            </Text>
            <Text style={[styles.mapEmptyText, { color: colors?.mutedForeground ?? '#001F3F' }]}>
              Move the map or expand the range to explore more.
            </Text>
          </View>
        </View>
      )}

      {!compactPreview && <View style={styles.rangeOverlay}>
        <MapAreaRange
          value={areaRadiusKm}
          fullScreen={Boolean(fullScreen)}
          onChange={setAreaRadiusKm}
          onChangeEnd={(nextRadiusKm) => {
            setCommittedZoom(mapAreaZoomForRadius(nextRadiusKm));
          }}
          onApply={fullScreen && onApplyArea ? () => onApplyArea({
            lat: areaCenter.latitude,
            lng: areaCenter.longitude,
            radiusKm: areaRadiusKm,
          }) : undefined}
          resultCount={areaPropertyCount}
          colors={{
            card: fullScreen
              ? colors?.marketplaceSurface ?? colors?.mapGlassPanel ?? 'rgba(255, 253, 247, 0.94)'
              : colors?.mapGlassPanel ?? 'rgba(255, 253, 247, 0.94)',
            border: fullScreen
              ? colors?.marketplaceBorder ?? colors?.mapGlassPanelBorder ?? 'rgba(0, 31, 63, 0.18)'
              : colors?.mapGlassPanelBorder ?? 'rgba(0, 31, 63, 0.94)',
            foreground: fullScreen
              ? colors?.marketplaceNavy ?? colors?.foreground ?? '#001F3F'
              : colors?.foreground ?? '#001F3F',
            mutedForeground: fullScreen
              ? colors?.marketplaceMuted ?? colors?.mutedForeground ?? '#65788F'
              : colors?.mutedForeground ?? '#001F3F',
            actionForeground: fullScreen
              ? colors?.marketplaceSurface ?? colors?.actionForeground ?? '#FFFDF7'
              : colors?.actionForeground ?? '#FFFDF7',
            marketplaceBlue: colors?.marketplaceBlue,
            marketplaceGold: colors?.marketplaceGold,
            marketplaceLightBlue: colors?.marketplaceLightBlue,
            marketplaceNavy: colors?.marketplaceNavy,
            marketplaceSurface: colors?.marketplaceSurface,
          }}
        />
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 420, overflow: 'hidden', borderRadius: 18, marginBottom: 20 },
  compactPreview: { height: 154, borderRadius: 14, marginBottom: 0 },
  fullScreenContainer: { flex: 1, height: undefined, marginBottom: 0, borderRadius: 0 },
  mapContextBadge: {
    position: 'absolute', top: 12, left: 12, flexDirection: 'row',
    alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 15,
    paddingHorizontal: 10, paddingVertical: 8,
    shadowColor: '#001F3F', shadowOpacity: 0.13, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 3,
  },
  mapContextKicker: { fontSize: 8, fontWeight: '800', letterSpacing: 1.1, marginBottom: 2 },
  mapContextTitle: { fontSize: 11, fontWeight: '700' },
  countBadge: {
    position: 'absolute', top: 58, right: 12, flexDirection: 'row',
    alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 14,
    paddingHorizontal: 11, paddingVertical: 8, shadowColor: '#001F3F',
    shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 3,
  },
  countDot: { width: 7, height: 7, borderRadius: 4 },
  countText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  rangeOverlay: { position: 'absolute', left: 14, right: 14, bottom: 14 },
  mapEmpty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  mapEmptyCard: {
    alignItems: 'center', borderRadius: 15, paddingHorizontal: 18,
     paddingVertical: 14, shadowColor: '#001F3F', shadowOpacity: 0.14,
    shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  mapEmptyTitle: { fontSize: 13, fontWeight: '800', marginTop: 7 },
  mapEmptyText: { fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 4 },
});