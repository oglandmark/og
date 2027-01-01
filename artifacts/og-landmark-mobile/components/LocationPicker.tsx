/**
 * LocationPicker  — Professional property location picker
 *   • Google Places Autocomplete (Pakistan-scoped)
 *   • GPS with accuracy display + low-accuracy warning
 *   • Tap / drag on the Mapbox map to pin
 *   • Manual coordinate entry
 *   • "Confirm Location" step before finalising
 *
 * PinnedMapCard — read-only detail display (property detail page)
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import type { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupOptionStyle } from '@/components/PopupGlassSurface';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import brandColors from '@/constants/colors';
import { InteractiveMap, StaticMap } from '@/components/MapViewComponent';
import {
  fetchAutocompleteSuggestions,
  fetchPlaceDetails,
  geocodeLocality,
  reverseGeocode,
  type AutocompleteSuggestion,
} from '@/lib/geocodingService';
import {
  getCurrentPosition,
  classifyAccuracy,
  accuracyLabel,
  accuracyColor,
  openGoogleMaps,
  type LocationData,
  type AccuracyLevel,
} from '@/lib/locationService';
import { createGpsLocationData, lowAccuracyMessage } from '@/lib/locationFlow';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

// ─── Types ─────────────────────────────────────────────────────────────────────

type Colors = ReturnType<typeof useColors>;

interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
  zoom?: number;
  userGesture?: boolean;
}

const OKARA_REGION: MapRegion = {
  latitude: 30.8077, longitude: 73.4561,
  latitudeDelta: 0.08, longitudeDelta: 0.08, zoom: 13,
};

// City centers are used only as a starting viewport. The user can still
// search, use GPS, tap the map, or drag the pin to the exact property.
const CITY_REGIONS: Record<string, MapRegion> = {
  Okara: { latitude: 30.8077, longitude: 73.4561, latitudeDelta: 0.08, longitudeDelta: 0.08, zoom: 13 },
  Depalpur: { latitude: 30.6698, longitude: 73.6554, latitudeDelta: 0.08, longitudeDelta: 0.08, zoom: 13 },
  'Renala Khurd': { latitude: 30.8895, longitude: 73.5986, latitudeDelta: 0.08, longitudeDelta: 0.08, zoom: 13 },
  'Hujra Shah Muqeem': { latitude: 30.7417, longitude: 73.8238, latitudeDelta: 0.08, longitudeDelta: 0.08, zoom: 13 },
  Basirpur: { latitude: 30.5802, longitude: 73.8317, latitudeDelta: 0.08, longitudeDelta: 0.08, zoom: 13 },
  'Haveli Lakha': { latitude: 30.4508, longitude: 73.6936, latitudeDelta: 0.08, longitudeDelta: 0.08, zoom: 13 },
};

function getCityRegion(city?: string) {
  const selectedCity = city?.trim();
  if (!selectedCity) return OKARA_REGION;
  return CITY_REGIONS[selectedCity]
    ?? Object.entries(CITY_REGIONS).find(([name]) => name.toLowerCase() === selectedCity.toLowerCase())?.[1]
    ?? OKARA_REGION;
}

function fmtCoord(n: number, isLat: boolean) {
  const dir = isLat ? (n >= 0 ? 'N' : 'S') : (n >= 0 ? 'E' : 'W');
  return `${Math.abs(n).toFixed(7)}° ${dir}`;
}

// ─── PinnedMapCard (property detail — read only) ───────────────────────────────

export function PinnedMapCard({
  latitude, longitude, address, city, locality, district, colors,
  showDirections = false,
}: {
  latitude?: number | null;
  longitude?: number | null;
  address?: string;
  city?: string;
  locality?: string;
  district?: string;
  colors: Colors;
  showDirections?: boolean;
}) {
  const hasPin       = typeof latitude === 'number' && typeof longitude === 'number'
                    && isFinite(latitude) && isFinite(longitude)
                    && !(latitude === 0 && longitude === 0);
  const [resolvedAddr, setResolvedAddr] = useState(address ?? '');

  useEffect(() => {
    if (hasPin && !address) {
      reverseGeocode(latitude!, longitude!).then((r) => {
        if (r?.fullAddress) setResolvedAddr(r.fullAddress);
      });
    }
  }, [hasPin, latitude, longitude, address]);

  const handleOpen = () => {
    if (hasPin) openGoogleMaps(latitude!, longitude!, address || resolvedAddr || 'Property');
    else if (resolvedAddr)
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(resolvedAddr)}`);
  };

  const handleDirections = () => {
    if (!hasPin) return;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving`);
  };

  return (
    <View style={[pmc.card, { backgroundColor: colors.glassCard ?? colors.card, borderColor: colors.glassBorder ?? colors.border }]}>
      <View style={pmc.mapWrap}>
        {hasPin ? (
          <StaticMap latitude={latitude!} longitude={longitude!} />
        ) : (
          <View style={[pmc.noPin, { backgroundColor: colors.secondary }]}>
            <Feather name="map" size={28} color={colors.mutedForeground} />
            <Text style={[pmc.noPinText, { color: colors.mutedForeground }]}>
              {resolvedAddr || 'Location not available'}
            </Text>
          </View>
        )}
      </View>

      {/* Location details below map */}
      {hasPin && (
        <View style={[pmc.infoBody, { borderTopColor: colors.border }]}>
          <Feather name="map-pin" size={13} color={(colors as any).action ?? colors.primary} style={{ marginTop: 1 }} />
          <View style={{ flex: 1 }}>
            {(locality || city) && (
              <Text style={[pmc.infoArea, { color: colors.foreground }]}>
                {[locality, city, district].filter(Boolean).join(' · ')}
              </Text>
            )}
            {resolvedAddr ? (
              <Text style={[pmc.infoAddr, { color: colors.mutedForeground }]} numberOfLines={2}>
                {resolvedAddr}
              </Text>
            ) : null}
          </View>
        </View>
      )}

      {/* Action buttons */}
      {hasPin && (
        <View style={[pmc.actionRow, { borderTopColor: colors.border }]}>
          <Pressable
            onPress={handleOpen}
            style={({ pressed }) => [pmc.actionBtn, { ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.7 : 1 }]}
          >
            <Feather name="map-pin" size={13} color={(colors as any).action ?? colors.primary} />
            <Text style={[pmc.actionBtnText, { color: (colors as any).action ?? colors.primary }]}>Open in Maps</Text>
          </Pressable>
          {showDirections && (
            <Pressable
              onPress={handleDirections}
              style={({ pressed }) => [pmc.actionBtn, { ...glassControlStyle(colors, 'selected'), opacity: pressed ? 0.7 : 1 }]}
            >
              <Feather name="navigation" size={13} color={colors.action} />
              <Text style={[pmc.actionBtnText, { color: colors.action }]}>Get Directions</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const pmc = StyleSheet.create({
  card:       { borderRadius: 16, overflow: 'hidden', marginBottom: 12 },
  mapWrap:    { height: 200, backgroundColor: '#FFFDF7' },
  noPin:      { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  noPinText:  { fontFamily: 'Inter_400Regular', fontSize: 12 },
  infoBody:   { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 8, borderTopWidth: 1 },
  infoArea:   { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  infoAddr:   { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 2, lineHeight: 14 },
  actionRow:  { flexDirection: 'row', borderTopWidth: 1, padding: 10, gap: 8 },
  actionBtn:  { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, flex: 1, justifyContent: 'center' },
  actionBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
});

// ─── LocationPicker (Add / Edit Property forms) ────────────────────────────────

interface LocationPickerProps {
  latitude?: number | null;
  longitude?: number | null;
  address?: string;
  city?: string;
  locality?: string;
  onChange: (lat: number, lng: number, address?: string) => void;
  onLocationChange?: (location: LocationData) => void;
  onClear: () => void;
  colors: Colors;
  accentColor?: string;
  requireConfirm?: boolean;
  onConfirmationChange?: (confirmed: boolean) => void;
  errorMessage?: string;
  fullScreen?: boolean;
  visible?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  onDone?: () => void;
}

export function LocationPicker({
  latitude, longitude, address, city, locality,
  onChange, onLocationChange, onClear,
  colors, accentColor, requireConfirm = false,
  onConfirmationChange, errorMessage,
  fullScreen = false, visible, onOpen, onClose, onDone,
}: LocationPickerProps) {
  const accent  = accentColor ?? (colors as any).action ?? colors.primary;
  const insets = useSafeAreaInsets();
  const selectedCityKey = city?.trim().toLowerCase() ?? '';
  const [internalMapVisible, setInternalMapVisible] = useState(false);
  const mapVisible = visible ?? internalMapVisible;
  const openMap = () => {
    onOpen?.();
    if (visible === undefined) setInternalMapVisible(true);
  };
  const closeMap = () => {
    onClose?.();
    if (visible === undefined) setInternalMapVisible(false);
  };
  const hasCommittedPin = typeof latitude === 'number' && typeof longitude === 'number'
                        && isFinite(latitude) && isFinite(longitude);
  const [draftLocation, setDraftLocation] = useState<LocationData | null>(() => (
    fullScreen && hasCommittedPin
      ? {
          latitude: latitude!,
          longitude: longitude!,
          fullAddress: address ?? '',
          locationSource: 'manual',
        }
      : null
  ));
  const hasPin = fullScreen ? Boolean(draftLocation) : hasCommittedPin;
  const mapLatitude = fullScreen && draftLocation ? draftLocation.latitude : latitude;
  const mapLongitude = fullScreen && draftLocation ? draftLocation.longitude : longitude;

  const [query,           setQuery]           = useState(address ?? '');
  const [suggestions,     setSuggestions]     = useState<AutocompleteSuggestion[]>([]);
  const [acLoading,       setAcLoading]       = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionRef  = useRef<string>(`s${Date.now()}`);

  const [gpsLoading,     setGpsLoading]     = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [accuracyLevel,  setAccuracyLevel]  = useState<AccuracyLevel>('unknown');
  const [accuracyMetres, setAccuracyMetres] = useState<number | null>(null);
  const [localityLoading, setLocalityLoading] = useState(false);
  const localityRequestRef = useRef(0);
  const mapPinGeocodeRequestRef = useRef(0);

  const [showManual, setShowManual] = useState(false);
  const [latInput,   setLatInput]   = useState(latitude  != null ? String(latitude)  : '');
  const [lngInput,   setLngInput]   = useState(longitude != null ? String(longitude) : '');
  const [manualErr,  setManualErr]  = useState('');

  const [pinnedAddr,    setPinnedAddr]    = useState(address ?? '');
  const [locationData,  setLocationData]  = useState<Partial<LocationData>>({});
  const [confirmed,     setConfirmed]     = useState(!requireConfirm);

  useEffect(() => {
    onConfirmationChange?.(confirmed);
  }, [confirmed, onConfirmationChange]);

  // Full-screen picking is a draft transaction. Re-open with the committed
  // parent value, or with no pin after the city has been changed.
  useEffect(() => {
    if (!fullScreen || !mapVisible) return;
    if (!hasCommittedPin) {
      setDraftLocation(null);
      return;
    }
    setDraftLocation((current) => (
      current
      && current.latitude === latitude
      && current.longitude === longitude
        ? current
        : {
            latitude: latitude!,
            longitude: longitude!,
            fullAddress: address ?? '',
            locationSource: 'manual',
          }
    ));
  }, [fullScreen, mapVisible, hasCommittedPin, latitude, longitude, address]);

  useEffect(() => {
    if (!fullScreen || mapVisible) return;
    setDraftLocation(hasCommittedPin
      ? {
          latitude: latitude!,
          longitude: longitude!,
          fullAddress: address ?? '',
          locationSource: 'manual',
        }
      : null);
  }, [fullScreen, mapVisible, hasCommittedPin, latitude, longitude, address]);

  const [region, setRegion] = useState<MapRegion>(
    hasPin
      ? { latitude: mapLatitude!, longitude: mapLongitude!, latitudeDelta: 0.02, longitudeDelta: 0.02 }
      : getCityRegion(city),
  );
  const [regionCityKey, setRegionCityKey] = useState(selectedCityKey);
  const displayedMapRegion = fullScreen && !hasPin && regionCityKey !== selectedCityKey
    ? getCityRegion(city)
    : region;

  useEffect(() => {
    if (hasPin) {
      setRegion((current) => ({
        ...current,
        latitude: mapLatitude!,
        longitude: mapLongitude!,
        latitudeDelta: current.latitudeDelta || 0.02,
        longitudeDelta: current.longitudeDelta || 0.02,
      }));
    }
  }, [hasPin, mapLatitude, mapLongitude]);

  // When the listing city or area changes before an exact pin is selected,
  // move the map to the selected place instead of leaving the old city center.
  // The locality lookup uses the same Places service as address search, so a
  // selected area gets a real map position rather than a visual-only chip.
  useEffect(() => {
    if (hasPin) return;

    const requestId = ++localityRequestRef.current;
    let cancelled = false;
    setRegionCityKey(selectedCityKey);
    setRegion(getCityRegion(city));
    setLocalityLoading(Boolean(locality?.trim()));

    if (!locality?.trim() || !city?.trim()) {
      setLocalityLoading(false);
      return () => { cancelled = true; };
    }

    (async () => {
      const details = await geocodeLocality(locality, city);
      if (cancelled || localityRequestRef.current !== requestId || hasPin) return;

      if (details) {
        setRegion({
          latitude: details.latitude,
          longitude: details.longitude,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        });
      }
      setLocalityLoading(false);
    })().catch(() => {
      if (!cancelled && localityRequestRef.current === requestId) setLocalityLoading(false);
    });

    return () => { cancelled = true; };
  }, [city, locality, hasPin, selectedCityKey]);

  // ── Helpers ────────────────────────────────────────────────────────────────

  const applyLocation = useCallback((loc: LocationData) => {
    const lat = loc.latitude;
    const lng = loc.longitude;
    if (fullScreen) {
      setDraftLocation(loc);
    } else {
      onChange(lat, lng, loc.fullAddress);
      if (onLocationChange) onLocationChange(loc);
    }
    setPinnedAddr(loc.fullAddress);
    setLocationData(loc);
    setLatInput(String(lat));
    setLngInput(String(lng));
    if (requireConfirm) setConfirmed(false);
    setShowManual(false);
    setSuggestions([]);
    setShowSuggestions(false);
    setLocationError('');
    if (loc.fullAddress) setQuery(loc.fullAddress);
    setRegion({ latitude: lat, longitude: lng, latitudeDelta: 0.02, longitudeDelta: 0.02, zoom: 14 });
  }, [fullScreen, onChange, onLocationChange, requireConfirm]);

  // ── Autocomplete ──────────────────────────────────────────────────────────

  const onQueryChange = useCallback((text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!text.trim()) { setSuggestions([]); setShowSuggestions(false); return; }

    debounceRef.current = setTimeout(async () => {
      setAcLoading(true);
      const results = await fetchAutocompleteSuggestions(text, sessionRef.current);
      setSuggestions(results);
      setShowSuggestions(results.length > 0);
      setAcLoading(false);
    }, 400);
  }, []);

  const onSelectSuggestion = useCallback(async (s: AutocompleteSuggestion) => {
    Keyboard.dismiss();
    setQuery(s.description);
    setSuggestions([]);
    setShowSuggestions(false);
    setAcLoading(true);

    try {
      const details = await fetchPlaceDetails(s.placeId, sessionRef.current);
      // Reset session token after use
      sessionRef.current = `s${Date.now()}`;
      if (!details) {
        setLocationError('We could not resolve that place. Try another result or drop the pin on the map.');
        return;
      }
      applyLocation({ ...details, locationSource: 'search' });
    } catch {
      setLocationError('Location search is unavailable right now. You can still place the pin manually.');
    } finally {
      setAcLoading(false);
    }
  }, [applyLocation]);

  // ── GPS ───────────────────────────────────────────────────────────────────

  const getGPS = async () => {
    setGpsLoading(true);
    setAccuracyLevel('unknown');
    setAccuracyMetres(null);
    try {
      const pos = await getCurrentPosition();
      if (!pos) { setGpsLoading(false); return; }

      setAccuracyLevel(pos.accuracyLevel);
      setAccuracyMetres(pos.accuracy);

      if (pos.accuracyLevel === 'low') {
        Alert.alert(
          'Low GPS Accuracy',
          lowAccuracyMessage(pos.accuracy),
          [
            { text: 'Adjust Pin Manually', style: 'cancel' },
            {
              text: 'Use Anyway', onPress: async () => {
                const rev = await reverseGeocode(pos.latitude, pos.longitude);
                applyLocation(createGpsLocationData(pos, rev));
              },
            },
          ],
        );
        setGpsLoading(false);
        return;
      }

      const rev = await reverseGeocode(pos.latitude, pos.longitude);
      applyLocation(createGpsLocationData(pos, rev));
    } catch {
      Alert.alert('Error', 'Could not get your location. Please try again or enter address manually.');
    } finally {
      setGpsLoading(false);
    }
  };

  // ── Map tap / drag ────────────────────────────────────────────────────────

  const handleDragEnd = useCallback(
    async (lat: number, lng: number) => {
      const roundedLat = parseFloat(lat.toFixed(7));
      const roundedLng = parseFloat(lng.toFixed(7));
      const fallback = {
        latitude: roundedLat,
        longitude: roundedLng,
        fullAddress: `Pinned location · ${roundedLat.toFixed(5)}, ${roundedLng.toFixed(5)}`,
        locationSource: 'map_tap' as const,
      };

      applyLocation(fallback);
      setAddressLoading(true);
      try {
        const rev = await reverseGeocode(roundedLat, roundedLng);
        if (rev) {
          applyLocation({
            ...fallback,
            fullAddress: rev.fullAddress ?? fallback.fullAddress,
            streetAddress: rev.streetAddress,
            city: rev.city,
            locality: rev.locality,
            district: rev.district,
            tehsil: rev.tehsil,
            province: rev.province,
            country: rev.country,
            postalCode: rev.postalCode,
            placeId: rev.placeId,
          });
        }
      } catch {
        // Keep the coordinate-only pin when address lookup is unavailable.
      } finally {
        setAddressLoading(false);
      }
    },
    [applyLocation],
  );

  const handleMapRegionChange = useCallback((nextRegion: MapRegion) => {
    const centerMoved = Math.abs(nextRegion.latitude - region.latitude) > 0.0000001
      || Math.abs(nextRegion.longitude - region.longitude) > 0.0000001;
    setRegion(nextRegion);
    if (!fullScreen || !nextRegion.userGesture || !centerMoved) return;

    const requestId = ++mapPinGeocodeRequestRef.current;
    const fallback: LocationData = {
      latitude: nextRegion.latitude,
      longitude: nextRegion.longitude,
      fullAddress: `Pinned location · ${nextRegion.latitude.toFixed(5)}, ${nextRegion.longitude.toFixed(5)}`,
      locationSource: 'map_tap',
    };
    setDraftLocation(fallback);
    setPinnedAddr(fallback.fullAddress);
    setLocationData(fallback);
    setLatInput(String(nextRegion.latitude));
    setLngInput(String(nextRegion.longitude));
    setAddressLoading(true);
    setLocationError('');
    if (requireConfirm) setConfirmed(false);

    void reverseGeocode(nextRegion.latitude, nextRegion.longitude)
      .then((resolved) => {
        if (!resolved || mapPinGeocodeRequestRef.current !== requestId) return;
        const location: LocationData = {
          ...fallback,
          fullAddress: resolved.fullAddress ?? fallback.fullAddress,
          streetAddress: resolved.streetAddress,
          city: resolved.city,
          locality: resolved.locality,
          district: resolved.district,
          tehsil: resolved.tehsil,
          province: resolved.province,
          country: resolved.country,
          postalCode: resolved.postalCode,
          placeId: resolved.placeId,
        };
        setDraftLocation(location);
        setPinnedAddr(location.fullAddress);
        setLocationData(location);
      })
      .catch(() => {
        // The exact map center remains usable if address lookup is unavailable.
      })
      .finally(() => {
        if (mapPinGeocodeRequestRef.current === requestId) setAddressLoading(false);
      });
  }, [fullScreen, region, requireConfirm]);

  // ── Manual entry ──────────────────────────────────────────────────────────

  const confirmManual = async () => {
    setManualErr('');
    const lat = parseFloat(latInput.trim());
    const lng = parseFloat(lngInput.trim());
    if (isNaN(lat) || lat < -90  || lat > 90)  { setManualErr('Latitude must be between -90 and 90');    return; }
    if (isNaN(lng) || lng < -180 || lng > 180) { setManualErr('Longitude must be between -180 and 180'); return; }
    setAddressLoading(true);
    try {
      const rev = await reverseGeocode(lat, lng);
      applyLocation({
        latitude: lat, longitude: lng,
        fullAddress: rev?.fullAddress ?? '',
         streetAddress: rev?.streetAddress,
        city: rev?.city, locality: rev?.locality, district: rev?.district,
         tehsil: rev?.tehsil,
        locationSource: 'manual',
      });
      setShowManual(false);
    } catch {
      setLocationError('Coordinates were accepted, but the address could not be resolved. Please review the pin.');
    } finally {
      setAddressLoading(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  const selectedLocationLabel = pinnedAddr || (city ? `Choose a point in ${city}` : 'Choose the exact property point');

  if (fullScreen) {
    return (
      <>
        <NavyGradientPressable
          testID="open-fullscreen-location-map"
          onPress={openMap}
          style={({ pressed }) => [
            lp.fullScreenTrigger,
            { ...glassControlStyle(colors, hasPin ? 'success' : 'secondary'), opacity: pressed ? 0.82 : 1 },
          ]}
        >
          <View style={[lp.fullScreenTriggerIcon, { backgroundColor: accent + '18' }]}>
            <Feather name={hasPin ? 'check-circle' : 'map-pin'} size={18} color={hasPin ? '#001F3F' : accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[lp.fullScreenTriggerTitle, { color: colors.foreground }]}>
              {hasPin ? 'Property location pinned' : 'Set exact property location'}
            </Text>
            <Text style={[lp.fullScreenTriggerSub, { color: colors.mutedForeground }]} numberOfLines={2}>
              {hasPin ? selectedLocationLabel : `Select a point on the ${city || 'property'} map`}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
        </NavyGradientPressable>

        {mapVisible && (
          <Modal
            visible
            animationType="slide"
            presentationStyle="fullScreen"
            statusBarTranslucent
            onRequestClose={closeMap}
          >
            <KeyboardAvoidingView style={lp.keyboardFill} behavior="padding" keyboardVerticalOffset={0}>
              <View style={[lp.fullScreen, { backgroundColor: colors.marketplaceCanvas }]}>
                <View
                  style={[
                    lp.fullHeader,
                    {
                      backgroundColor: colors.marketplaceSurface,
                      borderBottomColor: colors.marketplaceBorder,
                      paddingTop: (Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top) + 8,
                    },
                  ]}
                >
                  <Pressable
                    testID="close-fullscreen-location-map"
                    accessibilityRole="button"
                    accessibilityLabel="Close location map"
                    onPress={closeMap}
                    hitSlop={10}
                    style={[lp.fullHeaderButton, glassControlStyle(colors, 'secondary')]}
                  >
                    <Feather name="arrow-left" size={18} color={colors.foreground} />
                  </Pressable>
                  <View style={lp.fullHeaderCopy}>
                    <Text style={[lp.fullHeaderEyebrow, { color: colors.marketplaceGold }]}>PROPERTY LOCATION</Text>
                    <Text style={[lp.fullHeaderTitle, { color: colors.foreground }]}>Set exact location</Text>
                    <Text style={[lp.fullHeaderSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {[locality, city].filter(Boolean).join(' · ') || 'Move the map to place your pin'}
                    </Text>
                  </View>
                  <View style={[lp.fullHeaderBadge, { backgroundColor: colors.marketplaceGold + '18', borderColor: colors.marketplaceGold + '44' }]}>
                    <Feather name="map-pin" size={17} color={colors.marketplaceGold} />
                  </View>
                </View>

                <View style={[lp.fullSearchArea, { backgroundColor: colors.marketplaceCanvas }]}>
                  <View style={lp.fullSearchRow}>
                    <View style={[lp.fullSearchWrap, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
                      <Feather name="search" size={16} color={colors.mutedForeground} />
                      <TextInput
                        testID="fullscreen-location-search"
                        accessibilityLabel="Search for a property address or place"
                        value={query}
                        onChangeText={onQueryChange}
                        placeholder="Search address or place…"
                        placeholderTextColor={colors.mutedForeground + '88'}
                        style={[lp.searchInput, { color: colors.foreground }]}
                        returnKeyType="search"
                        onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
                        onSubmitEditing={() => { if (suggestions.length > 0) onSelectSuggestion(suggestions[0]); }}
                      />
                      {acLoading ? (
                        <ActivityIndicator size="small" color={accent} />
                      ) : query.length > 0 ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Clear address search"
                          onPress={() => { setQuery(''); setSuggestions([]); setShowSuggestions(false); }}
                          hitSlop={8}
                        >
                          <Feather name="x-circle" size={17} color={colors.mutedForeground} />
                        </Pressable>
                      ) : null}
                    </View>
                    <Pressable
                      testID="fullscreen-location-gps"
                      accessibilityRole="button"
                      accessibilityLabel="Use my current location"
                      onPress={() => void getGPS()}
                      disabled={gpsLoading}
                      style={[
                        lp.fullLocateButton,
                        glassControlStyle(colors, 'secondary'),
                        { borderColor: colors.marketplaceBorder, opacity: gpsLoading ? 0.65 : 1 },
                      ]}
                    >
                      {gpsLoading
                        ? <ActivityIndicator size="small" color={colors.marketplaceNavy} />
                        : <Feather name="crosshair" size={19} color={colors.marketplaceNavy} />}
                    </Pressable>
                  </View>

                  {showSuggestions && suggestions.length > 0 && (
                    <PopupGlassSurface colors={colors} style={[lp.dropdown, lp.fullSearchDropdown]} radius={14}>
                      <FlatList
                        data={suggestions}
                        keyExtractor={(item) => item.placeId}
                        keyboardShouldPersistTaps="always"
                        scrollEnabled={suggestions.length > 4}
                        renderItem={({ item, index }) => (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => onSelectSuggestion(item)}
                            style={({ pressed }) => [
                              lp.suggItem,
                              popupOptionStyle(colors),
                              index < suggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.marketplaceBorder },
                              pressed && { backgroundColor: `${colors.marketplaceBlue}18` },
                            ]}
                          >
                            <View style={[lp.suggIcon, { backgroundColor: `${colors.marketplaceBlue}18` }]}>
                              <Feather name="map-pin" size={12} color={colors.marketplaceBlue} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[lp.suggMain, { color: colors.foreground }]} numberOfLines={1}>{item.mainText}</Text>
                              {item.secondaryText ? (
                                <Text style={[lp.suggSub, { color: colors.mutedForeground }]} numberOfLines={1}>{item.secondaryText}</Text>
                              ) : null}
                            </View>
                          </Pressable>
                        )}
                      />
                    </PopupGlassSurface>
                  )}
                  {locationError ? (
                    <View style={[lp.fullSearchError, { backgroundColor: colors.destructive + '12', borderColor: colors.destructive + '30' }]}>
                      <Feather name="alert-circle" size={14} color={colors.destructive} />
                      <Text style={[lp.locationErrorText, { color: colors.destructive }]}>{locationError}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={lp.fullMap}>
                  <InteractiveMap
                    key={selectedCityKey || 'default'}
                    region={displayedMapRegion}
                    onRegionChange={handleMapRegionChange}
                    onPress={undefined}
                    pinLat={hasPin ? mapLatitude! : undefined}
                    pinLng={hasPin ? mapLongitude! : undefined}
                    onDragEnd={handleDragEnd}
                    showMyLocation={false}
                    centerPin
                    zoomControlsBottomRight
                    satellite={false}
                  />
                  <View pointerEvents="none" style={lp.brandCenterPin}>
                    <NavyGradientSurface style={lp.brandPinBody}>
                      <View style={lp.brandPinDot} />
                    </NavyGradientSurface>
                  </View>
                  <View pointerEvents="none" style={lp.fullMapHint}>
                    <NavyGradientSurface style={[lp.fullMapHintPill, { backgroundColor: colors.marketplaceNavy + 'E8' }]}>
                      <Feather name="move" size={13} color={colors.marketplaceSurface} />
                      <Text style={lp.fullMapHintText}>Pan the map to position the pin</Text>
                    </NavyGradientSurface>
                  </View>
                </View>

                <View
                  style={[
                    lp.fullFooter,
                    {
                      backgroundColor: colors.marketplaceSurface,
                      borderTopColor: colors.marketplaceBorder,
                      paddingBottom: insets.bottom + 12,
                    },
                  ]}
                >
                  <View style={[lp.fullLocationSummary, { backgroundColor: colors.marketplaceCanvas, borderColor: colors.marketplaceBorder }]}>
                    <View style={[lp.fullLocationIcon, { backgroundColor: `${colors.marketplaceBlue}18` }]}>
                      <Feather name={hasPin ? 'check' : 'map-pin'} size={17} color={colors.marketplaceBlue} />
                    </View>
                    <View style={lp.fullLocationCopy}>
                      <Text style={[lp.fullLocationLabel, { color: colors.marketplaceGold }]}>
                        {hasPin ? 'PIN SELECTED' : 'CHOOSE A PIN'}
                      </Text>
                      <Text style={[lp.fullLocationAddress, { color: colors.foreground }]} numberOfLines={1}>
                        {hasPin ? selectedLocationLabel : city || 'Choose the property point'}
                      </Text>
                      <Text style={[lp.fullLocationCoordinates, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {hasPin && !addressLoading
                          ? `${fmtCoord(mapLatitude!, true)}  ·  ${fmtCoord(mapLongitude!, false)}`
                          : addressLoading ? 'Finding the address…' : 'Pan the map until the pin marks the property'}
                      </Text>
                    </View>
                    {addressLoading && <ActivityIndicator size="small" color={colors.marketplaceBlue} />}
                    {hasPin && (
                      <Pressable
                        testID="reset-fullscreen-location-pin"
                        accessibilityRole="button"
                        accessibilityLabel="Reset selected pin"
                        onPress={() => {
                          setDraftLocation(null);
                          setRegion(getCityRegion(city));
                          setRegionCityKey(selectedCityKey);
                          setPinnedAddr('');
                          setLocationData({});
                          setLatInput('');
                          setLngInput('');
                          setQuery('');
                          setSuggestions([]);
                          setShowSuggestions(false);
                          setConfirmed(false);
                        }}
                        hitSlop={8}
                        style={[lp.fullResetButton, glassControlStyle(colors, 'secondary')]}
                      >
                        <Feather name="rotate-ccw" size={15} color={colors.marketplaceNavy} />
                      </Pressable>
                    )}
                  </View>

                  <View style={lp.fullFooterActions}>
                    <Pressable
                      testID="cancel-fullscreen-location-map"
                      accessibilityRole="button"
                      onPress={closeMap}
                      style={[lp.cancelMapButton, glassControlStyle(colors, 'secondary'), { borderColor: colors.marketplaceBorder }]}
                    >
                      <Text style={[lp.cancelMapButtonText, { color: colors.marketplaceNavy }]}>Cancel</Text>
                    </Pressable>
                    <NavyGradientPressable
                      testID="done-fullscreen-location-map"
                      accessibilityRole="button"
                      accessibilityLabel="Confirm location"
                      onPress={() => {
                        const locationToSave: LocationData = draftLocation ?? {
                          latitude: region.latitude,
                          longitude: region.longitude,
                          fullAddress: pinnedAddr || `Pinned location · ${region.latitude.toFixed(5)}, ${region.longitude.toFixed(5)}`,
                          locationSource: 'manual',
                        };
                        setDraftLocation(locationToSave);
                        setPinnedAddr(locationToSave.fullAddress);
                        setLocationData(locationToSave);
                        onChange(locationToSave.latitude, locationToSave.longitude, locationToSave.fullAddress);
                        onLocationChange?.(locationToSave);
                        setConfirmed(true);
                        if (onDone) onDone();
                        else closeMap();
                      }}
                      style={({ pressed }) => [
                        lp.doneButton,
                        { ...glassControlStyle(colors, 'action'), opacity: pressed ? 0.82 : 1 },
                      ]}
                    >
                      <Feather name="check" size={17} color={colors.primaryActionForeground} />
                      <Text style={[lp.doneButtonText, { color: colors.primaryActionForeground }]}>Confirm location</Text>
                    </NavyGradientPressable>
                  </View>
                </View>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}
      </>
    );
  }

  return (
    <View style={lp.root}>

      {/* Header */}
      <View style={lp.header}>
        <View style={[lp.iconWrap, { backgroundColor: accent + '18' }]}>
          <Feather name="map-pin" size={14} color={accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[lp.title, { color: colors.foreground }]}>Property Location</Text>
          <Text style={[lp.sub, { color: colors.mutedForeground }]}>
            Search address, use GPS, or tap the map
          </Text>
        </View>
        {hasPin && (
          <NavyGradientPressable
            onPress={() => {
              onClear();
              setLatInput(''); setLngInput('');
              setQuery(''); setPinnedAddr('');
              setSuggestions([]);
              setShowManual(false);
              setConfirmed(!requireConfirm);
              setAccuracyLevel('unknown');
              setAccuracyMetres(null);
            }}
            hitSlop={10}
            style={[lp.clearBtn, glassControlStyle(colors, 'destructive')]}
          >
            <Feather name="x" size={13} color={colors.destructiveForeground} />
          </NavyGradientPressable>
        )}
      </View>

      {/* Places Autocomplete Search Bar */}
      <View style={[lp.searchWrap, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
        <Feather name="search" size={15} color={colors.mutedForeground} style={{ marginLeft: 12 }} />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder="Search property address or area…"
          placeholderTextColor={colors.mutedForeground + '88'}
          style={[lp.searchInput, { color: colors.foreground }]}
          returnKeyType="search"
          onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
          onSubmitEditing={() => { if (suggestions.length > 0) onSelectSuggestion(suggestions[0]); }}
        />
        {acLoading && <ActivityIndicator size="small" color={accent} style={{ marginRight: 12 }} />}
        {!acLoading && query.length > 0 && (
          <Pressable
            onPress={() => { setQuery(''); setSuggestions([]); setShowSuggestions(false); }}
            hitSlop={8} style={[glassControlStyle(colors, 'secondary'), { marginRight: 12 }]}
          >
            <Feather name="x-circle" size={15} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>

      {/* Suggestions dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <PopupGlassSurface colors={colors} style={lp.dropdown} radius={13}>
          <FlatList
            data={suggestions}
            keyExtractor={(item) => item.placeId}
            keyboardShouldPersistTaps="always"
            scrollEnabled={suggestions.length > 4}
            renderItem={({ item, index }) => (
              <Pressable
                onPress={() => onSelectSuggestion(item)}
                style={({ pressed }) => [
                  lp.suggItem,
                  popupOptionStyle(colors),
                  index < suggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.marketplaceBorder },
                  pressed && { backgroundColor: `${colors.marketplaceBlue}18` },
                ]}
              >
                <View style={[lp.suggIcon, { backgroundColor: accent + '18' }]}>
                  <Feather name="map-pin" size={11} color={accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[lp.suggMain, { color: colors.foreground }]} numberOfLines={1}>
                    {item.mainText}
                  </Text>
                  {item.secondaryText ? (
                    <Text style={[lp.suggSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {item.secondaryText}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            )}
          />
        </PopupGlassSurface>
      )}

      {/* GPS accuracy indicator */}
      {hasPin && accuracyMetres !== null && (
        <View style={[lp.accuracyBadge, { backgroundColor: accuracyColor(accuracyLevel) + '18', borderColor: accuracyColor(accuracyLevel) + '44' }]}>
          <View style={[lp.accuracyDot, { backgroundColor: accuracyColor(accuracyLevel) }]} />
          <Text style={[lp.accuracyText, { color: accuracyColor(accuracyLevel) }]}>
            {accuracyLabel(accuracyLevel)} ({Math.round(accuracyMetres)} m)
          </Text>
        </View>
      )}

      {/* Map surface */}
      <View style={lp.mapWrap}>
        <InteractiveMap
          // Keep the camera controlled by the resolved city/locality region
          // until the user selects an exact pin.
          key={`${selectedCityKey || 'default'}-${hasPin ? `${latitude}-${longitude}` : 'location'}`}
          region={displayedMapRegion}
          onRegionChange={setRegion}
           onPress={undefined}
           pinLat={hasPin ? mapLatitude! : undefined}
           pinLng={hasPin ? mapLongitude! : undefined}
          onDragEnd={handleDragEnd}
          showMyLocation={false}
          satellite={false}
        />
        {localityLoading && !hasPin && (
          <View pointerEvents="none" style={lp.localityLoading}>
            <ActivityIndicator size="small" color={accent} />
            <Text style={[lp.localityLoadingText, { color: colors.foreground }]}>
              Locating {locality}…
            </Text>
          </View>
        )}
        {Platform.OS !== 'web' && !hasPin && (
          <View pointerEvents="none" style={lp.tapHint}>
            <View style={lp.tapHintPill}>
              <Feather name="map-pin" size={12} color="#FFFDF7" />
               <Text style={lp.tapHintText}>Drag the pin to set the exact location</Text>
            </View>
          </View>
        )}
      </View>
      {requireConfirm && (
        <Text style={[lp.confirmHint, { color: colors.mutedForeground }]}>
          Place the exact pin, review the address, then confirm the location before submitting.
        </Text>
      )}

      {/* Coordinate + address badge */}
      {hasPin && (
        <View style={[lp.badge, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {addressLoading ? (
            <ActivityIndicator size="small" color={accent} />
          ) : (
            <Feather name={confirmed ? 'check-circle' : 'map-pin'} size={13} color={confirmed ? '#001F3F' : accent} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={[lp.badgeCoord, { color: colors.foreground }]}>
              {fmtCoord(latitude!, true)}  ·  {fmtCoord(longitude!, false)}
            </Text>
            {addressLoading ? (
              <Text style={[lp.badgeAddr, { color: accent }]}>Finding address…</Text>
            ) : pinnedAddr ? (
              <Text style={[lp.badgeAddr, { color: colors.mutedForeground }]} numberOfLines={2}>
                {pinnedAddr}
              </Text>
            ) : null}
            {(locationData as LocationData)?.city && (
              <Text style={[lp.badgeArea, { color: colors.mutedForeground }]}>
                {[(locationData as LocationData).locality, (locationData as LocationData).city, (locationData as LocationData).district].filter(Boolean).join(' · ')}
              </Text>
            )}
          </View>
          <Pressable onPress={() => openGoogleMaps(latitude!, longitude!)} hitSlop={8} style={glassControlStyle(colors, 'secondary')}>
            <Feather name="external-link" size={12} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}

      {/* Action buttons row */}
      <View style={lp.btnRow}>
        <NavyGradientPressable
          onPress={getGPS}
          disabled={gpsLoading}
          style={({ pressed }) => [
            lp.btn,
            { ...glassControlStyle(colors, 'action'), opacity: gpsLoading || pressed ? 0.75 : 1, flex: 1 },
          ]}
        >
          {gpsLoading
            ? <ActivityIndicator size="small" color="#FFFDF7" />
            : <Feather name="crosshair" size={14} color={colors.primaryActionForeground} />}
          <Text style={[lp.btnText, { color: colors.primaryActionForeground }]}>{gpsLoading ? 'Locating…' : 'Use My Location'}</Text>
        </NavyGradientPressable>

        <Pressable
          onPress={() => setShowManual(!showManual)}
          style={({ pressed }) => [
            lp.btn, lp.btnOutline,
            { ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <Feather name="edit-3" size={14} color={accent} />
          <Text style={[lp.btnText, { color: accent }]}>Coordinates</Text>
        </Pressable>
      </View>

      {/* Confirm Location button (for Add Property flow) */}
      {requireConfirm && hasPin && !confirmed && (
        <NavyGradientPressable
          onPress={() => setConfirmed(true)}
          style={({ pressed }) => [lp.confirmLocationBtn, { ...glassControlStyle(colors, 'success'), opacity: pressed ? 0.82 : 1 }]}
        >
          <Feather name="check-circle" size={15} color="#FFFDF7" />
          <Text style={lp.confirmLocationText}>Confirm Location</Text>
        </NavyGradientPressable>
      )}
      {requireConfirm && hasPin && confirmed && (
        <NavyGradientSurface style={[lp.confirmedBadge, { backgroundColor: '#001F3F18', borderColor: '#001F3F33' }]}>
          <Feather name="check-circle" size={13} color="#001F3F" />
          <Text style={[lp.confirmedText, { color: '#001F3F' }]}>Location Confirmed</Text>
        </NavyGradientSurface>
      )}
      {errorMessage ? <Text style={lp.validationError}>{errorMessage}</Text> : null}
      {locationError ? (
        <NavyGradientSurface style={[lp.locationError, { backgroundColor: colors.destructive + '12', borderColor: colors.destructive + '30' }]}>
          <Feather name="alert-circle" size={14} color={colors.destructive} />
          <Text style={[lp.locationErrorText, { color: colors.destructive }]}>{locationError}</Text>
        </NavyGradientSurface>
      ) : null}

      {/* Manual coordinate entry */}
      {showManual && (
        <View style={[lp.manualBox, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <Text style={[lp.manualLabel, { color: colors.mutedForeground }]}>
            Enter coordinates manually — open a map app, long-press any location to copy them.
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={[lp.fieldLabel, { color: colors.mutedForeground }]}>Latitude</Text>
              <TextInput
                value={latInput} onChangeText={setLatInput}
                placeholder="e.g. 30.6892" keyboardType="numbers-and-punctuation"
                placeholderTextColor={colors.mutedForeground + '66'}
                style={[lp.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[lp.fieldLabel, { color: colors.mutedForeground }]}>Longitude</Text>
              <TextInput
                value={lngInput} onChangeText={setLngInput}
                placeholder="e.g. 73.9254" keyboardType="numbers-and-punctuation"
                placeholderTextColor={colors.mutedForeground + '66'}
                style={[lp.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              />
            </View>
          </View>
          {manualErr ? <Text style={lp.manualErr}>{manualErr}</Text> : null}
          <NavyGradientPressable onPress={confirmManual} style={[lp.confirmBtn, glassControlStyle(colors, 'success')]}>
            <Feather name="check" size={14} color={colors.successForeground} />
            <Text style={[lp.btnText, { color: colors.successForeground }]}>Set Location</Text>
          </NavyGradientPressable>
        </View>
      )}
    </View>
  );
}

const lp = StyleSheet.create({
  root:     { gap: 10 },
  header:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title:    { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  sub:      { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 1 },
  clearBtn: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },

  fullScreenTrigger: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    borderRadius: 15, padding: 13,
  },
  fullScreenTriggerIcon: {
    width: 38, height: 38, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  fullScreenTriggerTitle: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  fullScreenTriggerSub: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 2 },

  fullScreen: { flex: 1 },
  keyboardFill: { flex: 1 },
  fullHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderBottomWidth: 1, paddingHorizontal: 18, paddingBottom: 14,
  },
  fullHeaderButton: {
    width: 42, height: 42, borderRadius: 14, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  fullHeaderCopy: { flex: 1, alignItems: 'flex-start', minWidth: 0 },
  fullHeaderEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.9, marginBottom: 2 },
  fullHeaderTitle: { fontFamily: 'Inter_700Bold', fontSize: 16, lineHeight: 20 },
  fullHeaderSub: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15, marginTop: 1 },
  fullHeaderBadge: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  fullSearchArea: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, zIndex: 10, elevation: 10 },
  fullSearchRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  fullSearchWrap: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 15, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, gap: 9 },
  fullLocateButton: { width: 48, height: 48, borderWidth: 1, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  fullSearchDropdown: { position: 'absolute', top: 62, left: 16, right: 72, maxHeight: 250, zIndex: 30, elevation: 15 },
  fullSearchError: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 8 },
  fullMap: { flex: 1, position: 'relative', minHeight: 180, zIndex: 1 },
  brandCenterPin: {
    position: 'absolute', top: '50%', left: '50%', width: 28, height: 28,
    zIndex: 5, elevation: 5,
    transform: [{ translateX: -14 }, { translateY: -34 }],
  },
  brandPinBody: {
    width: 28, height: 28, backgroundColor: brandColors.light.action, borderWidth: 3,
    borderColor: '#FFFDF7', borderTopLeftRadius: 14, borderTopRightRadius: 14,
    borderBottomRightRadius: 14, borderBottomLeftRadius: 2,
    transform: [{ rotate: '-45deg' }],
    shadowColor: '#001F3F', shadowOpacity: 0.35, shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  brandPinDot: {
    position: 'absolute', left: 7, top: 7, width: 8, height: 8,
    borderRadius: 4, backgroundColor: '#FFFDF7',
  },
  fullMapHint: { position: 'absolute', left: 0, right: 0, bottom: 14, alignItems: 'center' },
  fullMapHintPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 20, paddingHorizontal: 13, paddingVertical: 9,
  },
  fullMapHintText: { fontFamily: 'Inter_500Medium', fontSize: 11, color: '#FFFDF7' },
  fullFooter: {
    gap: 11, borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12,
  },
  fullLocationSummary: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 11, paddingVertical: 10 },
  fullLocationIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  fullLocationCopy: { flex: 1, minWidth: 0 },
  fullLocationLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.7, marginBottom: 2 },
  fullLocationAddress: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 16 },
  fullLocationCoordinates: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14, marginTop: 1 },
  fullResetButton: { width: 36, height: 36, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  fullFooterActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cancelMapButton: { minWidth: 96, minHeight: 50, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  cancelMapButtonText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  doneButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 14, minHeight: 50, paddingVertical: 9, paddingHorizontal: 16,
  },
  doneButtonText: { fontFamily: 'Inter_700Bold', fontSize: 14, lineHeight: 20 },

  searchWrap:  { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 13, height: 46, gap: 8 },
  searchInput: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 13, height: '100%', paddingHorizontal: 8 },

  dropdown:  { borderWidth: 1, borderRadius: 13, overflow: 'hidden', maxHeight: 240 },
  suggItem:  { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 11 },
  suggIcon:  { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  suggMain:  { fontFamily: 'Inter_500Medium', fontSize: 13 },
  suggSub:   { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 1 },

  accuracyBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  accuracyDot:   { width: 7, height: 7, borderRadius: 4 },
  accuracyText:  { fontFamily: 'Inter_500Medium', fontSize: 10, flex: 1 },

  mapWrap:     { height: 230, borderRadius: 14, overflow: 'hidden', position: 'relative' },
  tapHint:     { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 12 },
  tapHintPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0, 31, 63, 0.55)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  tapHintText: { fontFamily: 'Inter_500Medium', fontSize: 11, color: '#FFFDF7' },
  localityLoading: {
    position: 'absolute', top: 10, left: 10, right: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 14, backgroundColor: 'rgba(255, 253, 247, 0.94)',
    shadowColor: '#001F3F', shadowOpacity: 0.14, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 3,
  },
  localityLoadingText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },

  badge:      { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  badgeCoord: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  badgeAddr:  { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 2, lineHeight: 14 },
  badgeArea:  { fontFamily: 'Inter_400Regular', fontSize: 9, marginTop: 1, color: '#001F3F' },

  btnRow:    { flexDirection: 'row', gap: 10 },
  btn:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, minHeight: 40, paddingVertical: 6, paddingHorizontal: 14 },
  btnOutline:{ borderWidth: 1 },
  btnText:   { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20, color: '#FFFDF7' },

  confirmLocationBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, minHeight: 40, paddingVertical: 7, paddingHorizontal: 14 },
  confirmLocationText: { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20, color: '#FFFDF7' },
  confirmedBadge:      { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 9 },
  confirmedText:       { fontFamily: 'Inter_600SemiBold', fontSize: 12 },

  manualBox:   { borderRadius: 14, padding: 14, gap: 10 },
  manualLabel: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  fieldLabel:  { fontFamily: 'Inter_500Medium', fontSize: 10, marginBottom: 5 },
  input:       { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: 'Inter_400Regular', fontSize: 13 },
  manualErr:   { fontFamily: 'Inter_400Regular', fontSize: 11, color: '#001F3F' },
  validationError: { fontFamily: 'Inter_500Medium', fontSize: 11, color: '#001F3F' },
  confirmBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 11, minHeight: 40, paddingVertical: 6, paddingHorizontal: 14 },
  confirmHint: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17, marginTop: 4, marginBottom: 12 },
  locationError: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, borderWidth: 1, borderRadius: 11, padding: 10, marginTop: 9 },
  locationErrorText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
});
