/**
 * PropertyCard — optimised for all Android devices.
 * BlurView removed (it forces a GPU-heavy off-screen composition pass on
 * Android and is the single biggest frame-drop cause). Replaced with
 * semi-transparent solid colours that look identical at 60 fps.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { Linking, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { Image as ExpoImage } from 'expo-image';
import { WhatsAppLogo } from '@/components/WhatsAppIcon';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { toExpoImageSource } from '@/lib/expoImageSource';
import { formatAreaDisplay, formatPrice, Property } from '@/lib/properties';
import { getCompletePropertyAddress, getExplorePropertyFacts, getPropertyCardLocation } from '@/lib/exploreCardPresentation';
import { useSaved } from '@/context/SavedContext';
import { PropertyVideoModal } from '@/components/PropertyMediaStrip';
import { PropertyGalleryModal } from '@/components/PropertyGalleryModal';
import { PropertyDemoBadge } from '@/components/PropertyDemoBadge';
import { propertyImages } from '@/lib/properties';
import { shareProperty } from '@/lib/share';
import {
  PUBLIC_CONTACT_PHONE,
  PUBLIC_CONTACT_PHONE_E164,
  publicWhatsAppUrl,
} from '@/lib/publicContact';
import { glassControlStyle } from '@/components/glassControls';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

type PropertyCardProps = {
  property: Property;
  compact?: boolean;
  savedPresentation?: boolean;
  exploreCompact?: boolean;
  homeCompact?: boolean;
  imageTapAction?: 'gallery' | 'details';
  showGalleryArrows?: boolean;
  showImageCounter?: boolean;
  videoVisitPlacement?: 'top' | 'featured-row';
};

function PropertyCardInner({
  property,
  compact = false,
  savedPresentation = false,
  exploreCompact = false,
  homeCompact = false,
  imageTapAction = 'gallery',
  showGalleryArrows = true,
  showImageCounter = true,
  videoVisitPlacement = 'top',
}: PropertyCardProps) {
  const colors = useColors();
  const router = useRouter();
  const { isSaved, toggleSaved } = useSaved();
  const [activeImage, setActiveImage] = useState(0);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [videoVisible, setVideoVisible] = useState(false);
  const images = propertyImages(property);
  const videoSource = property.videoAsset != null
    ? property.videoAsset
    : property.videoUrl
      ? { uri: property.videoUrl }
      : null;
  const hasVideo = videoSource != null;
  const areaDisplay = formatAreaDisplay(property.area, property.areaUnit);
  const completeAddress = getCompletePropertyAddress(property);
  const cardLocation = getPropertyCardLocation(property);
  const exploreFacts = getExplorePropertyFacts(
    property,
    property.area > 0 ? `${areaDisplay.value} ${areaDisplay.label}` : property.landSize ?? '',
  );
  const saved = isSaved(property.id);
  const compactControls = compact || homeCompact;
  const swipeResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      images.length > 1
      && Math.abs(gesture.dx) > 12
      && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) < 34) return;
      setActiveImage((current) => gesture.dx < 0
        ? (current + 1) % images.length
        : (current - 1 + images.length) % images.length);
      void Haptics.selectionAsync();
    },
    onPanResponderTerminationRequest: () => false,
  }), [images.length]);

  const handleShare = useCallback((event: any) => {
    event.stopPropagation();
    void shareProperty(property);
  }, [property]);

  const handleSave = useCallback((event: any) => {
    event.stopPropagation();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleSaved(property.id);
  }, [toggleSaved, property.id]);

  const renderFeaturedBadge = (inline = false) => property.featured ? (
    <NavyGradientSurface
      style={[
        styles.featuredBadge,
        inline && styles.featuredBadgeInline,
        { backgroundColor: colors.actionGlassStrong, borderColor: colors.actionGlassBorder },
      ]}
    >
      <LinearGradient
        pointerEvents="none"
        colors={[colors.actionGlassHighlight, 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Feather name="star" size={8} color={colors.marketplaceGold} />
      <Text style={[styles.featuredText, { color: colors.marketplaceGold }]}>FEATURED</Text>
    </NavyGradientSurface>
  ) : null;

  const renderVideoVisitButton = (inFeaturedRow = false) => hasVideo ? (
    <NavyGradientPressable
      onPress={(event) => {
        event.stopPropagation();
        setVideoVisible(true);
      }}
      style={({ pressed }) => [
        styles.videoTourButton,
        compactControls && styles.compactVideoTourButton,
        inFeaturedRow && styles.videoTourButtonInFeaturedRow,
        {
          ...glassControlStyle(colors, inFeaturedRow ? 'gold' : 'action'),
          shadowColor: colors.shadow,
          opacity: pressed ? 0.84 : 1,
        },
      ]}
      hitSlop={6}
      accessibilityRole="button"
       accessibilityLabel={`Play ${exploreCompact ? 'video tour' : 'video visit'} for ${property.title}`}
      testID={`video-visit-property-${property.id}`}
    >
      <LinearGradient
        pointerEvents="none"
        colors={[colors.actionGlassHighlight, 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <NavyGradientSurface
        pointerEvents="none"
        style={[
          styles.videoTourIcon,
          compactControls && styles.compactVideoTourIcon,
          { backgroundColor: colors.actionGlass, borderColor: colors.actionGlassBorder },
        ]}
      >
        <Feather name="play" size={compactControls ? 9 : 10} color={colors.marketplaceGold} />
      </NavyGradientSurface>
      <Text style={[styles.videoTourText, compactControls && styles.compactVideoTourText, { color: colors.actionForeground }]}>
        {exploreCompact ? 'Video tour' : 'Video visit'}
      </Text>
    </NavyGradientPressable>
  ) : null;

  return (
      <View
      style={[
        styles.card,
        { backgroundColor: exploreCompact ? colors.marketplaceSurface : colors.glassCard, shadowColor: colors.shadow, borderColor: exploreCompact ? colors.marketplaceBorder : 'transparent' },
        compact && styles.compactCard,
        exploreCompact && styles.exploreCompactCard,
        homeCompact && styles.homeCompactCard,
      ]}
    >
      {/* Solid overlay replaces BlurView — same visual, zero GPU cost */}
      {!exploreCompact && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassOverlay }]} />}

      <View style={styles.pressable}>
        <View style={[styles.imageWrap, compact && styles.compactImageWrap, exploreCompact && styles.exploreCompactImageWrap, homeCompact && styles.homeCompactImageWrap]} {...swipeResponder.panHandlers}>
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              if (imageTapAction === 'details') {
                router.push(`/property/${property.id}`);
              } else {
                setGalleryVisible(true);
              }
            }}
            style={styles.imageTap}
            accessibilityRole="button"
            accessibilityLabel={imageTapAction === 'details'
              ? `Open property details for ${property.title}`
              : `Open property images for ${property.title}`}
            testID={`property-image-${property.id}`}
          >
            <NavyGradientSurface
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: colors.actionDeep }]}
            />
            <ExpoImage
              source={toExpoImageSource(images[activeImage] ?? images[0])}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          </Pressable>
          {images.length > 1 && showGalleryArrows && !savedPresentation && (
            <>
              <NavyGradientPressable
                onPress={(event) => {
                  event.stopPropagation();
                  setActiveImage((current) => (current - 1 + images.length) % images.length);
                }}
                style={[styles.galleryArrow, styles.galleryArrowLeft, glassControlStyle(colors, 'utility')]}
                hitSlop={6}
                accessibilityLabel="Previous property image"
              >
                <Feather name="chevron-left" size={17} color={colors.actionForeground} />
              </NavyGradientPressable>
              <NavyGradientPressable
                onPress={(event) => {
                  event.stopPropagation();
                  setActiveImage((current) => (current + 1) % images.length);
                }}
                style={[styles.galleryArrow, styles.galleryArrowRight, glassControlStyle(colors, 'utility')]}
                hitSlop={6}
                accessibilityLabel="Next property image"
              >
                <Feather name="chevron-right" size={17} color={colors.actionForeground} />
              </NavyGradientPressable>
            </>
          )}
          {images.length > 1 && showImageCounter && !savedPresentation && (
            <NavyGradientSurface pointerEvents="none" style={[
              styles.imageCounter,
              videoVisitPlacement === 'featured-row' && styles.imageCounterAboveActions,
              { backgroundColor: colors.actionGlassStrong },
            ]}>
              <Feather name="image" size={10} color={colors.actionForeground} />
              <Text style={[styles.imageCounterText, { color: colors.actionForeground }]}>{activeImage + 1}/{images.length}</Text>
            </NavyGradientSurface>
          )}
          <LinearGradient
            pointerEvents="none"
            colors={[
              colors.splashGradientTop + '00',
              colors.splashGradientMid + '33',
              colors.splashGradientBottom + '66',
            ]}
            locations={[0, 0.44, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.imageShade}
          />
          {/* Status badge */}
          <NavyGradientSurface style={[
            styles.status,
            compactControls && styles.compactStatus,
            exploreCompact && styles.exploreStatus,
            savedPresentation && styles.savedTypeBadge,
            {
              backgroundColor: savedPresentation ? colors.marketplaceNavy : colors.glassCard,
              borderColor: savedPresentation ? colors.marketplaceNavy : colors.glassBorder,
            },
          ]}>
            <Text style={[
              styles.statusText,
              compactControls && styles.compactStatusText,
              { color: savedPresentation ? colors.marketplaceSurface : colors.foreground },
            ]}>{exploreCompact || savedPresentation ? property.type : property.status}</Text>
          </NavyGradientSurface>
          <PropertyDemoBadge visible={property.isDemo === true} style={styles.demoBadge} />
          {(exploreCompact || savedPresentation) && property.verified === true && (
            <View style={[
              styles.exploreVerifiedBadge,
              savedPresentation && styles.savedVerifiedBadge,
              { backgroundColor: colors.marketplaceGold },
            ]}>
              <Feather name="shield" size={9} color={colors.marketplaceGoldForeground} />
              <Text style={[styles.exploreVerifiedText, { color: colors.marketplaceGoldForeground }]}>Verified</Text>
            </View>
          )}
          {(exploreCompact || savedPresentation) && (
            <View style={[
              styles.explorePriceOverlay,
              savedPresentation && styles.savedPriceOverlay,
              {
                backgroundColor: colors.marketplacePhotoOverlay,
                paddingRight: exploreCompact ? 104 : 12,
              },
            ]}>
              <Text numberOfLines={1} style={[styles.explorePriceText, { color: colors.marketplaceSurface }]}>{formatPrice(property.price, property.status)}</Text>
            </View>
          )}
          {exploreCompact && videoVisitPlacement === 'top' && hasVideo && (
            <View pointerEvents="box-none" style={styles.exploreVideoOverlay}>
              {renderVideoVisitButton()}
            </View>
          )}
          {!exploreCompact && !savedPresentation && videoVisitPlacement === 'top' && renderFeaturedBadge()}
          {!savedPresentation && videoVisitPlacement === 'featured-row' && (property.featured || hasVideo) && (
            <View pointerEvents="box-none" style={styles.featuredActionsOverlay}>
              {renderFeaturedBadge(true)}
              {renderVideoVisitButton(true)}
            </View>
          )}
          {/* Action buttons */}
          <View style={[styles.cardActions, compactControls && styles.compactCardActions]}>
            {videoVisitPlacement === 'top' && !exploreCompact && !savedPresentation && renderVideoVisitButton()}
            {!exploreCompact && !savedPresentation && (
              <NavyGradientPressable
                onPress={handleShare}
                style={({ pressed }) => [
                  styles.circleAction,
                  compactControls && styles.compactCircleAction,
                  { ...glassControlStyle(colors, 'utility'), opacity: pressed ? 0.78 : 1 },
                ]}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Share ${property.title}`}
                testID={`share-property-${property.id}`}
              >
                <Feather name="share-2" size={16} color={colors.actionForeground} />
              </NavyGradientPressable>
            )}
            <NavyGradientPressable
              onPress={handleSave}
              style={({ pressed }) => [
                styles.circleAction,
                compactControls && styles.compactCircleAction,
                {
                  ...glassControlStyle(colors, saved ? 'utility' : 'secondary'),
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`${saved ? 'Remove from' : 'Add to'} favorites: ${property.title}`}
              testID={`save-property-${property.id}`}
            >
              <Feather
                name="heart"
                size={17}
                color={saved ? colors.marketplaceGold : colors.splashGold}
              />
            </NavyGradientPressable>
          </View>
        </View>

        <Pressable
          onPress={() => router.push(`/property/${property.id}`)}
            style={({ pressed }) => [
              styles.body,
              compact && styles.compactBody,
              exploreCompact && styles.exploreCompactBody,
              homeCompact && styles.homeCompactBody,
              { borderTopColor: colors.glassBorder, opacity: pressed ? 0.82 : 1 },
            ]}
          testID={`property-card-${property.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${property.title}. ${formatPrice(property.price, property.status)}. ${exploreCompact ? `${completeAddress}. ${exploreFacts.map((fact) => fact.label).join(', ')}` : cardLocation}. Open property details.`}
        >
          {/* Solid tint instead of BlurView */}
          {!exploreCompact && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassOverlay }]} />}
          {!exploreCompact && <View
            pointerEvents="none"
            style={[styles.bodyHighlight, { backgroundColor: colors.card, opacity: 0.28 }]}
          />}
          {!exploreCompact && !savedPresentation && <Text style={[styles.price, compactControls && styles.compactPrice, homeCompact && styles.homeCompactPrice, { color: colors.foreground }]}>{formatPrice(property.price, property.status)}</Text>}
          <Text numberOfLines={1} style={[styles.title, compactControls && styles.compactTitle, exploreCompact && styles.exploreCompactTitle, homeCompact && styles.homeCompactTitle, { color: colors.foreground }]}>{property.title}</Text>
          {exploreCompact ? (
            <View style={styles.exploreDetails}>
              <View style={styles.exploreLocation}>
                <Text style={[styles.exploreLocationText, { color: colors.mutedForeground }]}>
                  {completeAddress}
                </Text>
              </View>
              <View style={styles.exploreMetrics}>
                {exploreFacts.map((fact) => (
                  <View
                    key={fact.key}
                    style={[styles.exploreMetricChip, { backgroundColor: colors.marketplaceLightBlue, borderColor: colors.marketplaceBorder }]}
                    accessibilityLabel={fact.label}
                  >
                    <Feather name={fact.icon as any} size={10} color={colors.marketplaceNavy} />
                    <Text style={[styles.exploreMetricText, { color: colors.marketplaceNavy }]}>{fact.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.metaRow}>
              <Feather name="map-pin" size={13} color={colors.mutedForeground} />
              <Text numberOfLines={1} style={[styles.location, styles.metaCity, compactControls && styles.compactLocation, homeCompact && styles.homeCompactLocation, { color: colors.mutedForeground }]}>
                {homeCompact ? `${property.type} · ${cardLocation}` : cardLocation}
              </Text>
              {!homeCompact && (
                <View style={[styles.metaMetric, compactControls && styles.compactMetaMetric]}>
                  <Feather name="home" size={12} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.metaMetricText, compactControls && styles.compactMetaMetricText, { color: colors.mutedForeground }]}>
                    {property.bedrooms > 0 ? `${property.bedrooms} Beds` : '— Beds'}
                  </Text>
                </View>
              )}
              {!homeCompact && (
                <View style={[styles.metaMetric, compactControls && styles.compactMetaMetric]}>
                  <Feather name="droplet" size={12} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.metaMetricText, compactControls && styles.compactMetaMetricText, { color: colors.mutedForeground }]}>
                    {property.bathrooms > 0 ? `${property.bathrooms} Baths` : '— Baths'}
                  </Text>
                </View>
              )}
              <View style={[styles.metaMetric, compactControls && styles.compactMetaMetric]}>
                <Feather name="maximize" size={12} color={colors.mutedForeground} />
                <Text numberOfLines={1} style={[styles.metaMetricText, compactControls && styles.compactMetaMetricText, homeCompact && styles.homeCompactMetaMetricText, { color: colors.mutedForeground }]}>
                  {property.area > 0 ? `${areaDisplay.value} ${areaDisplay.label}` : '— Marla'}
                </Text>
              </View>
              {!homeCompact && (
                <View style={[styles.metaMetric, compactControls && styles.compactMetaMetric]}>
                  <Feather name="tag" size={12} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.metaMetricText, compactControls && styles.compactMetaMetricText, { color: colors.mutedForeground }]}>
                    {property.type || '—'}
                  </Text>
                </View>
              )}
            </View>
          )}
        </Pressable>
      </View>

      {!exploreCompact && !savedPresentation && <View style={[ctaStyles.row, compactControls && ctaStyles.compactRow, { borderTopColor: colors.border, backgroundColor: colors.surfaceRaised }]}>
        <Pressable
          onPress={(e) => { e.stopPropagation(); void Linking.openURL(`sms:${PUBLIC_CONTACT_PHONE}`); }}
          style={({ pressed }) => [ctaStyles.smsBtn, compactControls && ctaStyles.compactButton, { ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.75 : 1 }]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Send SMS"
        >
          <Feather name="message-square" size={14} color={colors.foreground} />
          <Text style={[ctaStyles.smsTxt, homeCompact && ctaStyles.homeCompactText, { color: colors.foreground }]}>SMS</Text>
        </Pressable>

        <NavyGradientPressable
          onPress={(e) => { e.stopPropagation(); void Linking.openURL(`tel:${PUBLIC_CONTACT_PHONE_E164}`); }}
          style={({ pressed }) => [ctaStyles.callBtn, compactControls && ctaStyles.compactButton, { ...glassControlStyle(colors, 'action'), opacity: pressed ? 0.82 : 1 }]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Call Business Associate"
        >
          <Feather name="phone" size={14} color={colors.actionForeground} />
          <Text style={[ctaStyles.callTxt, homeCompact && ctaStyles.homeCompactText, { color: colors.actionForeground }]}>Call</Text>
        </NavyGradientPressable>

        <Pressable
          onPress={(e) => { e.stopPropagation(); void Linking.openURL(publicWhatsAppUrl(`I am interested in ${property.title}`)); }}
          style={({ pressed }) => [ctaStyles.waBtn, glassControlStyle(colors, 'secondary'), { opacity: pressed ? 0.75 : 1 }]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="WhatsApp Business Associate"
        >
          <WhatsAppLogo size={compact ? 30 : homeCompact ? 22 : 34} />
        </Pressable>
      </View>}

      <PropertyGalleryModal
        property={property}
        visible={galleryVisible}
        initialIndex={activeImage}
        onClose={() => setGalleryVisible(false)}
      />
      {hasVideo && (
        <PropertyVideoModal
          property={property}
          videoSource={videoSource}
          visible={videoVisible}
          onClose={() => setVideoVisible(false)}
        />
      )}

    </View>
  );
}

// React.memo prevents re-renders when parent list scrolls
export const PropertyCard = React.memo(PropertyCardInner);

const ctaStyles = StyleSheet.create({
  row:     { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 9, borderTopWidth: 1 },
  compactRow: { gap: 5, paddingHorizontal: 9, paddingVertical: 7 },
  smsBtn:  { flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 8, paddingVertical: 6 },
  compactButton: { minHeight: 36, paddingVertical: 4 },
  homeCompactText: { fontSize: 9, lineHeight: 13 },
  smsTxt:  { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20 },
  callBtn: { flex: 1.6, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 8, paddingVertical: 6 },
  callTxt: { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20 },
  waBtn:   { width: 38, height: 34, alignItems: 'center', justifyContent: 'center' },
});

const styles = StyleSheet.create({
  card:          { width: 268, borderRadius: 20, overflow: 'hidden', marginRight: 14, shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  compactCard:   { width: '100%', marginRight: 0, marginBottom: 14 },
  exploreCompactCard: { width: '100%', marginRight: 0, marginBottom: 9, borderRadius: 14, borderWidth: 1, shadowOpacity: 0.11, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  homeCompactCard: { width: 174, marginRight: 12, borderRadius: 18 },
  pressable:     { flex: 1 },
  imageTap:      { flex: 1 },
  imageWrap:     { height: 188, position: 'relative' },
  compactImageWrap: { height: 158 },
  exploreCompactImageWrap: { height: 176 },
  homeCompactImageWrap: { height: 108 },
  image:         { width: '100%', height: '100%' },
  galleryArrow:  { position: 'absolute', top: '44%', width: 30, height: 30, borderRadius: 15, backgroundColor: '#001F3FCC', borderWidth: 1, borderColor: '#FFFDF755', alignItems: 'center', justifyContent: 'center', zIndex: 4 },
  galleryArrowLeft: { left: 8 },
  galleryArrowRight:{ right: 8 },
  imageCounter:  { position: 'absolute', bottom: 8, right: 9, zIndex: 4, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#001F3FCC', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 4 },
  imageCounterAboveActions: { bottom: 52 },
  imageCounterText:{ fontSize: 9, fontWeight: '700' },
  imageShade:    { ...StyleSheet.absoluteFill },
  status:        { position: 'absolute', top: 12, left: 12, borderRadius: 7, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, overflow: 'hidden' },
  demoBadge:    { position: 'absolute', top: 48, left: 12 },
  statusText:    { fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 0.4 },
  compactStatus: { top: 9, left: 10, paddingHorizontal: 7, paddingVertical: 5 },
  compactStatusText: { fontSize: 9 },
  exploreStatus: { top: 7, left: 7, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  exploreVerifiedBadge: { position: 'absolute', top: 7, left: 72, flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3, zIndex: 3 },
  savedTypeBadge: { top: 9, left: 10, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7 },
  savedVerifiedBadge: { top: 36, left: 10 },
  exploreVerifiedText: { fontFamily: 'Inter_700Bold', fontSize: 8 },
  explorePriceOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 8, paddingVertical: 5, zIndex: 2 },
  savedPriceOverlay: { paddingHorizontal: 11, paddingVertical: 8 },
  explorePriceText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  exploreVideoOverlay: { position: 'absolute', right: 6, bottom: 5, zIndex: 4 },
  featuredBadge: { position: 'absolute', bottom: 10, left: 12, flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5, overflow: 'hidden' },
  featuredBadgeInline: { position: 'relative', bottom: undefined, left: undefined },
  featuredText:  { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.8 },
  featuredActionsOverlay: { position: 'absolute', bottom: 10, left: 12, right: 12, zIndex: 5, flexDirection: 'row', alignItems: 'center', gap: 8 },
  videoTourButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, borderRadius: 11, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden', shadowOpacity: 0.22, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  videoTourButtonInFeaturedRow: { minHeight: 32, marginLeft: 'auto', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 3, shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  compactVideoTourButton: { minHeight: 27, gap: 4, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  videoTourIcon: { width: 19, height: 19, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  compactVideoTourIcon: { width: 16, height: 16, borderRadius: 8 },
  videoTourText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  compactVideoTourText: { fontSize: 9 },
  cardActions:   { position: 'absolute', top: 10, right: 10, flexDirection: 'row', gap: 7 },
  compactCardActions: { top: 6, right: 6, gap: 5 },
  circleAction:  { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, overflow: 'hidden', shadowOpacity: 0.18, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  compactCircleAction: { width: 28, height: 28, borderRadius: 14 },
  body:          { padding: 16, overflow: 'hidden', borderTopWidth: 1 },
  compactBody: { padding: 13 },
  exploreCompactBody: { paddingHorizontal: 8, paddingTop: 6, paddingBottom: 7, borderTopWidth: 0 },
  exploreDetails: { gap: 4 },
  exploreLocation: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  exploreLocationText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14 },
  exploreMetrics: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  exploreMetricChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 4 },
  exploreMetricText: { fontFamily: 'Inter_600SemiBold', fontSize: 9, lineHeight: 12 },
  homeCompactBody: { padding: 9 },
  bodyHighlight: { position: 'absolute', top: 0, left: 0, right: 0, height: 36 },
  price:         { fontFamily: 'Inter_700Bold', fontSize: 18, letterSpacing: 0.1, marginBottom: 7 },
  compactPrice: { fontSize: 15, marginBottom: 4 },
  homeCompactPrice: { fontSize: 13, marginBottom: 3 },
  title:         { fontFamily: 'PlayfairDisplay_500Medium', fontSize: 15, lineHeight: 20, marginBottom: 11 },
  compactTitle: { fontSize: 13, lineHeight: 17, marginBottom: 7 },
  exploreCompactTitle: { fontFamily: 'Inter_700Bold', fontSize: 12, lineHeight: 16, marginBottom: 5 },
  homeCompactTitle: { fontSize: 11, lineHeight: 14, marginBottom: 4 },
  metaRow:       { flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap', gap: 5 },
  metaCity:      { flex: 1, minWidth: 0 },
  metaMetric:    { flexDirection: 'row', alignItems: 'center', gap: 3, minWidth: 0, flexShrink: 1 },
  compactMetaMetric: { gap: 2 },
  metaMetricText: { fontFamily: 'Inter_400Regular', fontSize: 10, maxWidth: 68, flexShrink: 1 },
  compactMetaMetricText: { fontSize: 9, maxWidth: 58 },
  homeCompactMetaMetricText: { fontSize: 8, maxWidth: 42 },
  location:      { fontFamily: 'Inter_400Regular', fontSize: 11 },
  compactLocation: { fontSize: 10 },
  homeCompactLocation: { fontSize: 9 },
});
