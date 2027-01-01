import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { PropertyCard } from '@/components/PropertyCard';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { apiPropertyToProperty, properties, type Property } from '@/lib/properties';
import { getProperty } from '@/lib/api';
import { getLiveSavedPropertyIds, selectSavedProperties } from '@/lib/savedProperties';
import { filterVisibleDemoProperties } from '@/lib/demoPropertyVisibility';
import { useDemoPropertyVisibility } from '@/context/DemoPropertyVisibilityContext';
import { useSaved } from '@/context/SavedContext';
import { useColors } from '@/hooks/useColors';
import { useTabBarScrollHandler } from '@/context/TabBarScrollContext';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { BrandedRefreshControl } from '@/components/BrandedRefreshControl';
import { glassControlStyle, primaryCtaShadowStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupOptionStyle } from '@/components/PopupGlassSurface';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import {
  filterAndSortSavedProperties, formatSavedPrice, toggleComparisonSelection,
  type SavedCategory, type SavedSort,
} from '@/lib/savedScreen';

const CATEGORIES: SavedCategory[] = ['All', 'Houses', 'Apartments', 'Plots', 'Commercial'];
const SORTS: { value: SavedSort; label: string }[] = [
  { value: 'recent', label: 'Recently saved' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
  { value: 'area-large', label: 'Largest area' },
];

export default function SavedScreen() {
  const colors = useColors();
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const { hiddenDemoPropertyIds } = useDemoPropertyVisibility();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const { savedIds, refreshSaved } = useSaved();
  const [refreshing, setRefreshing] = useState(false);
  const [liveSavedProperties, setLiveSavedProperties] = useState<Property[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveLoadFailed, setLiveLoadFailed] = useState(false);
  const [category, setCategory] = useState<SavedCategory>('All');
  const [sort, setSort] = useState<SavedSort>('recent');
  const [sortVisible, setSortVisible] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [compareVisible, setCompareVisible] = useState(false);
  const [compareLimitReached, setCompareLimitReached] = useState(false);
  const onScroll = useTabBarScrollHandler();
  const hasOpenedBeforeRef = useRef(false);

  useFocusEffect(useCallback(() => {
    if (hasOpenedBeforeRef.current) void refreshSaved();
    hasOpenedBeforeRef.current = true;
  }, [refreshSaved]));

  useEffect(() => {
    let active = true;
    const ids = getLiveSavedPropertyIds(savedIds);
    if (ids.length === 0) {
      setLiveSavedProperties([]);
      setLiveLoading(false);
      setLiveLoadFailed(false);
      return () => { active = false; };
    }

    setLiveLoading(true);
    setLiveLoadFailed(false);
    void Promise.allSettled(ids.map((id) => getProperty(id))).then((results) => {
      if (!active) return;
      setLiveLoading(false);
      setLiveLoadFailed(results.some((result) => result.status === 'rejected'));
      setLiveSavedProperties(
        results.flatMap((result) =>
          result.status === 'fulfilled' ? [apiPropertyToProperty(result.value)] : [],
        ),
      );
    });

    return () => { active = false; };
  }, [savedIds]);

  const savedProperties = filterVisibleDemoProperties(
    selectSavedProperties(savedIds, properties, liveSavedProperties),
    hiddenDemoPropertyIds,
  );
  const visibleProperties = useMemo(
    () => filterAndSortSavedProperties(savedProperties, category, sort),
    [savedProperties, category, sort],
  );
  const compareProperties = useMemo(
    () => selectedIds.flatMap((id) => {
      const property = savedProperties.find((item) => item.id === id);
      return property ? [property] : [];
    }),
    [savedProperties, selectedIds],
  );
  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);

  useEffect(() => {
    setSelectedIds((current) => {
      const next = current.filter((id) => savedProperties.some((property) => property.id === id));
      return next.length === current.length ? current : next;
    });
  }, [savedProperties]);

  const toggleCompare = (id: number) => {
    setCompareLimitReached(selectedIds.length >= 3 && !selectedIds.includes(id));
    setSelectedIds((current) => toggleComparisonSelection(current, id));
  };

  const openExploreCategory = (propertyType: string) => {
    router.push({ pathname: '/explore', params: { propertyType } });
  };
  const exploreEmptyContent = (
    <>
      <Text style={[styles.exploreText, { color: colors.marketplaceSurface }]}>Explore properties</Text>
      <Feather name="arrow-right" size={16} color={colors.marketplaceSurface} />
    </>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.marketplaceCanvas }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{
          paddingTop: topInset + 12,
          paddingBottom: tabBarHeight + (selectedIds.length > 0 ? 90 : 20),
          paddingHorizontal: 18,
        }}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={Platform.OS === 'web' || Platform.OS === 'android' ? undefined : (
          <BrandedRefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true);
            void refreshSaved().finally(() => setRefreshing(false));
          }} />
        )}
      >
        <AnimatedReveal>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <View style={styles.eyebrowRow}>
                <View style={[styles.eyebrowDash, { backgroundColor: colors.marketplaceGold }]} />
                <Text style={[styles.eyebrow, { color: colors.marketplaceMuted }]}>YOUR SHORTLIST</Text>
              </View>
              <Text style={[styles.title, { color: colors.marketplaceNavy }]}>Saved properties</Text>
              <Text style={[styles.subtitle, { color: colors.marketplaceMuted }]}>
                Keep the places that feel like a possibility.
              </Text>
            </View>
            <NavyGradientSurface style={[styles.countPill, { backgroundColor: colors.marketplaceNavy }]}>
              <Text style={[styles.countText, { color: colors.marketplaceSurface }]}>
                {liveLoading || (liveLoadFailed && liveSavedProperties.length === 0 && getLiveSavedPropertyIds(savedIds).length > 0)
                  ? '—'
                  : savedProperties.length}
              </Text>
              <View style={[styles.countDot, { backgroundColor: colors.marketplaceGold }]} />
            </NavyGradientSurface>
          </View>
        </AnimatedReveal>

        {liveLoadFailed && (
          <View style={[styles.loadNotice, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
            <Feather name="alert-circle" size={15} color={colors.marketplaceBlue} />
            <Text style={[styles.loadNoticeText, { color: colors.marketplaceMuted }]}>
              Some saved listings could not be loaded. Pull to refresh to try again.
            </Text>
            <Pressable
              onPress={() => { setRefreshing(true); void refreshSaved().finally(() => setRefreshing(false)); }}
              accessibilityRole="button"
              accessibilityLabel="Retry loading saved properties"
              testID="saved-retry-loading"
            >
              <Feather name="refresh-cw" size={16} color={colors.marketplaceBlue} />
            </Pressable>
          </View>
        )}

        {liveLoading && savedProperties.length === 0 ? (
          <View style={styles.skeletonList} accessibilityLabel="Loading saved properties" testID="saved-loading-state">
            {[0, 1].map((item) => (
              <View key={item} style={[styles.skeletonCard, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
                <View style={[styles.skeletonImage, { backgroundColor: colors.marketplaceLightBlue }]} />
                <View style={styles.skeletonCopy}>
                  <View style={[styles.skeletonLine, { backgroundColor: colors.marketplaceLightBlue, width: '44%' }]} />
                  <View style={[styles.skeletonLine, { backgroundColor: colors.marketplaceLightBlue, width: '78%' }]} />
                  <View style={[styles.skeletonLine, { backgroundColor: colors.marketplaceLightBlue, width: '57%' }]} />
                </View>
              </View>
            ))}
          </View>
        ) : savedProperties.length > 0 ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryRow}
              accessibilityLabel="Filter saved properties by category"
            >
              {CATEGORIES.map((item) => {
                const active = category === item;
                return (
                  <NavyGradientPressable
                    key={item}
                    onPress={() => setCategory(item)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Filter by ${item}`}
                    testID={`saved-filter-${item.toLowerCase()}`}
                    style={[
                      styles.categoryChip,
                      glassControlStyle(colors, 'action'),
                      {
                        backgroundColor: active ? colors.marketplaceNavy : colors.marketplaceSurface,
                        borderColor: active ? colors.marketplaceNavy : colors.marketplaceBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.categoryText, { color: active ? colors.marketplaceSurface : colors.marketplaceNavy }]}>
                      {item}
                    </Text>
                  </NavyGradientPressable>
                );
              })}
            </ScrollView>

            <View style={styles.resultsToolbar}>
              <Text style={[styles.resultCount, { color: colors.marketplaceMuted }]}>
                {visibleProperties.length} {visibleProperties.length === 1 ? 'saved property' : 'saved properties'}
              </Text>
              <Pressable
                onPress={() => setSortVisible(true)}
                accessibilityRole="button"
                accessibilityLabel={`Sort saved properties. Current: ${SORTS.find((item) => item.value === sort)?.label}`}
                testID="saved-sort-button"
                style={[styles.sortButton, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}
              >
                <Text numberOfLines={1} style={[styles.sortText, { color: colors.marketplaceNavy }]}>
                  {SORTS.find((item) => item.value === sort)?.label}
                </Text>
                <Feather name="chevron-down" size={14} color={colors.marketplaceNavy} />
              </Pressable>
            </View>

            {visibleProperties.length > 0 ? (
              <View style={styles.list}>
                {visibleProperties.map((property, index) => {
                  const selected = selectedIds.includes(property.id);
                  return (
                    <AnimatedReveal key={property.id} delay={100 + index * 65} distance={12}>
                      <View style={[styles.listingWrap, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
                        <PropertyCard property={property} compact savedPresentation />
                        <View style={[styles.cardActions, { borderTopColor: colors.marketplaceBorder }]}>
                          <View style={styles.savedOrder}>
                            <Feather name="bookmark" size={12} color={colors.marketplaceMuted} />
                            <Text style={[styles.savedOrderText, { color: colors.marketplaceMuted }]}>
                              Saved to shortlist
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => toggleCompare(property.id)}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            accessibilityLabel={`${selected ? 'Remove from' : 'Add to'} comparison: ${property.title}`}
                            testID={`compare-property-${property.id}`}
                            style={[
                              styles.compareButton,
                              {
                                backgroundColor: selected ? colors.marketplaceLightBlue : colors.marketplaceSurface,
                                borderColor: selected ? colors.marketplaceBlue : colors.marketplaceBorder,
                              },
                            ]}
                          >
                            <Feather name={selected ? 'check' : 'shuffle'} size={13} color={colors.marketplaceBlue} />
                            <Text style={[styles.compareText, { color: colors.marketplaceBlue }]}>
                              {selected ? 'Selected' : 'Compare'}
                            </Text>
                          </Pressable>
                          <NavyGradientPressable
                            onPress={() => router.push(`/property/${property.id}`)}
                            accessibilityRole="button"
                            accessibilityLabel={`View ${property.title}`}
                            testID={`view-saved-property-${property.id}`}
                            style={({ pressed }) => [
                              styles.viewButton,
                              { backgroundColor: colors.marketplaceNavy, opacity: pressed ? 0.84 : 1 },
                            ]}
                          >
                            <Text style={[styles.viewText, { color: colors.marketplaceSurface }]}>View</Text>
                          </NavyGradientPressable>
                        </View>
                      </View>
                    </AnimatedReveal>
                  );
                })}
              </View>
            ) : (
              <View style={[styles.filteredEmpty, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
                <Feather name="sliders" size={20} color={colors.marketplaceBlue} />
                <Text style={[styles.filteredEmptyTitle, { color: colors.marketplaceNavy }]}>No {category.toLowerCase()} saved</Text>
                <Text style={[styles.filteredEmptyCopy, { color: colors.marketplaceMuted }]}>Choose another category to see more of your shortlist.</Text>
              </View>
            )}
          </>
        ) : liveLoadFailed && getLiveSavedPropertyIds(savedIds).length > 0 ? (
          <View style={[styles.filteredEmpty, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
            <Feather name="cloud-off" size={22} color={colors.marketplaceBlue} />
            <Text style={[styles.filteredEmptyTitle, { color: colors.marketplaceNavy }]}>Saved listings unavailable</Text>
            <Text style={[styles.filteredEmptyCopy, { color: colors.marketplaceMuted }]}>
              Your saved list could not be loaded just now. Try again in a moment.
            </Text>
            <NavyGradientPressable
              onPress={() => { setRefreshing(true); void refreshSaved().finally(() => setRefreshing(false)); }}
              accessibilityRole="button"
              accessibilityLabel="Retry loading saved properties"
              testID="saved-retry-empty"
              style={[styles.exploreButton, { backgroundColor: colors.marketplaceNavy, marginTop: 5 }]}
            >
              <Text style={[styles.exploreText, { color: colors.marketplaceSurface }]}>Try again</Text>
              <Feather name="refresh-cw" size={14} color={colors.marketplaceSurface} />
            </NavyGradientPressable>
          </View>
        ) : (
          <View>
            <View style={[styles.emptyPanel, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
              {isLoggedIn ? (
                <NavyGradientSurface style={[styles.emptyIcon, { backgroundColor: colors.marketplaceNavy }]}>
                  <Feather name="heart" size={24} color={colors.marketplaceSurface} />
                </NavyGradientSurface>
              ) : (
                <NavyGradientSurface
                  style={[
                    styles.emptyIcon,
                    { backgroundColor: colors.authActionStart },
                    primaryCtaShadowStyle(colors),
                  ]}
                >
                  <Feather name="heart" size={24} color={colors.marketplaceSurface} />
                </NavyGradientSurface>
              )}
              <Text style={[styles.emptyTitle, { color: colors.marketplaceNavy }]}>Your shortlist is empty</Text>
              <Text style={[styles.emptyText, { color: colors.marketplaceMuted }]}>
                Tap the heart on a property to keep it here.
              </Text>
              {isLoggedIn ? (
                <NavyGradientPressable
                  onPress={() => router.push('/explore')}
                  accessibilityRole="button"
                  accessibilityLabel="Explore properties"
                  testID="saved-empty-explore-all"
                  style={({ pressed }) => [
                    styles.exploreButton,
                    { backgroundColor: colors.marketplaceNavy, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  {exploreEmptyContent}
                </NavyGradientPressable>
              ) : (
                <NavyGradientPressable
                  onPress={() => router.push('/explore')}
                  accessibilityRole="button"
                  accessibilityLabel="Explore properties"
                  testID="saved-empty-explore-all"
                  style={({ pressed }) => [
                    styles.exploreButton,
                    { ...glassControlStyle(colors, 'action'), opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  {exploreEmptyContent}
                </NavyGradientPressable>
              )}
            </View>

            <View style={styles.howSection}>
              <View style={styles.sectionTitleRow}>
                <View style={[styles.sectionMark, { backgroundColor: colors.marketplaceGold }]} />
                <Text style={[styles.sectionTitle, { color: colors.marketplaceNavy }]}>How it works</Text>
              </View>
              <View style={[styles.stepsPanel, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
                {[
                  ['Browse properties', 'Search homes, plots and commercial spaces'],
                  ['Tap the heart', 'Save anything you like to your shortlist'],
                  ['Compare and decide', 'Put up to 3 properties side by side'],
                ].map(([title, copy], index) => (
                  <View key={title} style={[styles.step, index > 0 && { borderTopColor: colors.marketplaceBorder, borderTopWidth: StyleSheet.hairlineWidth }]}>
                    <View style={[styles.stepNumber, { backgroundColor: colors.marketplaceGold }]}>
                      <Text style={[styles.stepNumberText, { color: colors.marketplaceGoldForeground }]}>{index + 1}</Text>
                    </View>
                    <View style={styles.stepCopy}>
                      <Text style={[styles.stepTitle, { color: colors.marketplaceNavy }]}>{title}</Text>
                      <Text style={[styles.stepDescription, { color: colors.marketplaceMuted }]}>{copy}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.categorySection}>
              <View style={styles.sectionTitleRow}>
                <View style={[styles.sectionMark, { backgroundColor: colors.marketplaceGold }]} />
                <Text style={[styles.sectionTitle, { color: colors.marketplaceNavy }]}>Start with a category</Text>
              </View>
              <View style={styles.exploreCategories}>
                {([
                  ['Houses', 'home', 'House'],
                  ['Apartments', 'grid', 'Apartment'],
                  ['Plots', 'box', 'Plot'],
                  ['Commercial', 'briefcase', 'Commercial'],
                ] as const).map(([label, icon, propertyType]) => (
                  <Pressable
                    key={label}
                    onPress={() => openExploreCategory(propertyType)}
                    accessibilityRole="button"
                    accessibilityLabel={`Explore ${label}`}
                    testID={`saved-empty-explore-${label.toLowerCase()}`}
                    style={({ pressed }) => [
                      styles.exploreCategory,
                      { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, opacity: pressed ? 0.78 : 1 },
                    ]}
                  >
                    <View style={[styles.categoryIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                      <Feather name={icon} size={15} color={colors.marketplaceBlue} />
                    </View>
                    <Text style={[styles.exploreCategoryText, { color: colors.marketplaceNavy }]}>{label}</Text>
                    <Feather name="chevron-right" size={14} color={colors.marketplaceMuted} />
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {selectedIds.length > 0 && savedProperties.length > 0 && (
        <View style={[styles.compareDock, { bottom: tabBarHeight + 8 }]}>
          <NavyGradientSurface style={[styles.compareDockInner, { backgroundColor: colors.marketplaceNavy }]}>
            <View style={styles.dockCopy}>
              <Feather name="shuffle" size={15} color={colors.marketplaceSurface} />
              <Text style={[styles.dockLabel, { color: colors.marketplaceSurface }]}>
                Compare up to 3 properties
              </Text>
              <Text style={[styles.dockCount, { color: colors.marketplaceGold }]}>{selectedIds.length}/3</Text>
            </View>
            <Pressable
              onPress={() => setCompareVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={`Compare ${compareProperties.length} selected properties`}
              testID="open-property-comparison"
              style={({ pressed }) => [styles.dockButton, { backgroundColor: colors.marketplaceGold, opacity: pressed ? 0.84 : 1 }]}
            >
              <Text style={[styles.dockButtonText, { color: colors.marketplaceGoldForeground }]}>Compare</Text>
            </Pressable>
          </NavyGradientSurface>
          {compareLimitReached && (
            <Text accessibilityLiveRegion="polite" style={[styles.limitMessage, { color: colors.marketplaceMuted }]}>
              You can compare up to 3 saved properties.
            </Text>
          )}
        </View>
      )}

      <Modal visible={sortVisible} transparent animationType="fade" onRequestClose={() => setSortVisible(false)}>
        <Pressable style={[styles.modalScrim, { backgroundColor: colors.marketplacePhotoOverlay }]} onPress={() => setSortVisible(false)}>
          <Pressable onPress={() => undefined} accessibilityViewIsModal>
            <PopupGlassSurface
              colors={colors}
              motion="sheet"
              style={[styles.sortSheet, popupOptionStyle(colors), { paddingBottom: Math.max(insets.bottom, 18) + 14, shadowColor: colors.marketplaceNavy }]}
              radius={26}
            >
            <View style={[styles.sheetHandle, { backgroundColor: colors.marketplaceBorder }]} />
            <Text style={[styles.sheetTitle, { color: colors.marketplaceNavy }]}>Sort your shortlist</Text>
            {SORTS.map((item) => (
              <Pressable
                key={item.value}
                onPress={() => { setSort(item.value); setSortVisible(false); }}
                accessibilityRole="button"
                accessibilityState={{ selected: sort === item.value }}
                testID={`saved-sort-${item.value}`}
                style={[styles.sortOption, popupOptionStyle(colors, sort === item.value), { borderBottomColor: colors.marketplaceBorder }]}
              >
                <Text style={[styles.sortOptionText, { color: sort === item.value ? colors.marketplaceBlue : colors.marketplaceNavy }]}>{item.label}</Text>
                {sort === item.value && <Feather name="check" size={18} color={colors.marketplaceGold} />}
              </Pressable>
            ))}
            </PopupGlassSurface>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={compareVisible} transparent animationType="slide" onRequestClose={() => setCompareVisible(false)}>
        <View style={[styles.compareModal, { backgroundColor: colors.marketplaceCanvas, paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.compareHeader}>
            <View>
              <Text style={[styles.compareEyebrow, { color: colors.marketplaceMuted }]}>YOUR SHORTLIST</Text>
              <Text style={[styles.compareTitle, { color: colors.marketplaceNavy }]}>Compare properties</Text>
            </View>
            <Pressable
              onPress={() => setCompareVisible(false)}
              accessibilityRole="button"
              accessibilityLabel="Close property comparison"
              testID="close-property-comparison"
              hitSlop={10}
              style={[styles.closeButton, { backgroundColor: colors.marketplaceSurface }]}
            >
              <Feather name="x" size={20} color={colors.marketplaceNavy} />
            </Pressable>
          </View>
          {compareProperties.length > 0 ? (
            <ScrollView contentContainerStyle={styles.compareContent} showsVerticalScrollIndicator={false}>
              {compareProperties.map((property) => (
                <View key={property.id} style={[styles.comparisonProperty, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
                  <View style={styles.comparisonPropertyHead}>
                    <View style={styles.comparisonName}>
                      <Text numberOfLines={2} style={[styles.comparisonPropertyTitle, { color: colors.marketplaceNavy }]}>{property.title}</Text>
                      <Text style={[styles.comparisonLocation, { color: colors.marketplaceMuted }]}>{property.address || property.city}</Text>
                    </View>
                    <Pressable
                      onPress={() => toggleCompare(property.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${property.title} from comparison`}
                      testID={`remove-comparison-${property.id}`}
                      hitSlop={10}
                    >
                      <Feather name="x-circle" size={20} color={colors.marketplaceMuted} />
                    </Pressable>
                  </View>
                  <View style={styles.comparisonFields}>
                    {[
                      ['Price', formatSavedPrice(property.price)],
                      ['Type', property.type],
                      ['Listing', property.status],
                      ['Area', property.area > 0 ? `${property.area} ${property.areaUnit}` : 'Not specified'],
                      ['Bedrooms', property.bedrooms > 0 ? String(property.bedrooms) : 'Not specified'],
                      ['Bathrooms', property.bathrooms > 0 ? String(property.bathrooms) : 'Not specified'],
                      ['City', property.city],
                    ].map(([label, value]) => (
                      <View key={label} style={[styles.comparisonField, { borderTopColor: colors.marketplaceBorder }]}>
                        <Text style={[styles.comparisonFieldLabel, { color: colors.marketplaceMuted }]}>{label}</Text>
                        <Text style={[styles.comparisonFieldValue, { color: colors.marketplaceNavy }]}>{value}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
              <Text style={[styles.comparisonNote, { color: colors.marketplaceMuted }]}>
                Details shown come from each property listing.
              </Text>
            </ScrollView>
          ) : (
            <View style={styles.comparisonEmpty}>
              <Feather name="shuffle" size={24} color={colors.marketplaceBlue} />
              <Text style={[styles.filteredEmptyTitle, { color: colors.marketplaceNavy }]}>No properties selected</Text>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  headingCopy: { flex: 1, paddingRight: 12 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  eyebrowDash: { width: 12, height: 2, borderRadius: 2 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.8 },
  title: { fontFamily: 'PlayfairDisplay_500Medium', fontSize: 28, lineHeight: 35, letterSpacing: -0.5 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 3 },
  countPill: { minWidth: 39, height: 39, borderRadius: 14, alignItems: 'center', justifyContent: 'center', position: 'relative', marginTop: 1 },
  countText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  countDot: { width: 9, height: 9, borderRadius: 5, position: 'absolute', top: -2, right: -1, borderWidth: 1, borderColor: '#F3F5F9' },
  categoryRow: { gap: 8, paddingTop: 17, paddingBottom: 14 },
  categoryChip: { minHeight: 32, paddingHorizontal: 13, justifyContent: 'center', alignItems: 'center', borderRadius: 11, borderWidth: 1 },
  categoryText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  resultsToolbar: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 },
  resultCount: { fontFamily: 'Inter_400Regular', fontSize: 11 },
  sortButton: { maxWidth: '61%', minHeight: 34, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, borderWidth: 1 },
  sortText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  list: { gap: 13 },
  listingWrap: { borderRadius: 17, borderWidth: 1, overflow: 'hidden' },
  cardActions: { minHeight: 46, marginTop: -14, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  savedOrder: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  savedOrderText: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  compareButton: { minHeight: 32, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 9, borderWidth: 1 },
  compareText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  viewButton: { minHeight: 32, minWidth: 53, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  viewText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  emptyPanel: { borderRadius: 23, marginTop: 17, paddingHorizontal: 22, paddingTop: 25, paddingBottom: 21, alignItems: 'center', borderWidth: 1 },
  emptyIcon: { width: 59, height: 59, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontFamily: 'Inter_700Bold', fontSize: 16, textAlign: 'center', marginBottom: 5 },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17, maxWidth: 230, textAlign: 'center' },
  exploreButton: { width: '100%', minHeight: 45, borderRadius: 13, marginTop: 18, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  exploreText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  howSection: { marginTop: 23 },
  categorySection: { marginTop: 22 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionMark: { width: 3, height: 15, borderRadius: 2 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  stepsPanel: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  step: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 9, gap: 11 },
  stepNumber: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  stepCopy: { flex: 1 },
  stepTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 10, marginBottom: 3 },
  stepDescription: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  exploreCategories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  exploreCategory: { width: '47%', minHeight: 48, borderRadius: 13, borderWidth: 1, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  exploreCategoryText: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  filteredEmpty: { alignItems: 'center', padding: 25, marginTop: 8, borderRadius: 16, borderWidth: 1, gap: 9 },
  filteredEmptyTitle: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  filteredEmptyCopy: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17, textAlign: 'center' },
  loadNotice: { minHeight: 44, paddingHorizontal: 11, gap: 8, flexDirection: 'row', alignItems: 'center', marginTop: 14, borderRadius: 12, borderWidth: 1 },
  loadNoticeText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14 },
  skeletonList: { gap: 13, marginTop: 22 },
  skeletonCard: { borderRadius: 17, borderWidth: 1, overflow: 'hidden' },
  skeletonImage: { height: 150 },
  skeletonCopy: { padding: 14, gap: 9 },
  skeletonLine: { height: 9, borderRadius: 5 },
  compareDock: { position: 'absolute', left: 14, right: 14, alignItems: 'center' },
  compareDockInner: { minHeight: 58, width: '100%', borderRadius: 17, paddingVertical: 7, paddingLeft: 14, paddingRight: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dockCopy: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dockLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  dockCount: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  dockButton: { minHeight: 42, minWidth: 82, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13 },
  dockButtonText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  limitMessage: { fontFamily: 'Inter_500Medium', fontSize: 10, textAlign: 'center', paddingTop: 4 },
  modalScrim: { flex: 1, justifyContent: 'flex-end' },
  sortSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0, paddingHorizontal: 20, paddingTop: 11, shadowOpacity: 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: -6 }, elevation: 14 },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { fontFamily: 'PlayfairDisplay_500Medium', fontSize: 21, marginBottom: 7 },
  sortOption: { minHeight: 49, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, borderRadius: 11 },
  sortOptionText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  compareModal: { flex: 1, paddingHorizontal: 18 },
  compareHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14 },
  compareEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.7, marginBottom: 4 },
  compareTitle: { fontFamily: 'PlayfairDisplay_500Medium', fontSize: 25 },
  closeButton: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  compareContent: { paddingBottom: 18, gap: 12 },
  comparisonProperty: { borderRadius: 17, borderWidth: 1, paddingHorizontal: 14, paddingTop: 14, overflow: 'hidden' },
  comparisonPropertyHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingBottom: 12 },
  comparisonName: { flex: 1 },
  comparisonPropertyTitle: { fontFamily: 'Inter_700Bold', fontSize: 13, lineHeight: 18 },
  comparisonLocation: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 4 },
  comparisonFields: { paddingBottom: 3 },
  comparisonField: { minHeight: 37, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  comparisonFieldLabel: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  comparisonFieldValue: { fontFamily: 'Inter_600SemiBold', fontSize: 10, textAlign: 'right', flexShrink: 1 },
  comparisonNote: { fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'center', marginTop: 3 },
  comparisonEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
