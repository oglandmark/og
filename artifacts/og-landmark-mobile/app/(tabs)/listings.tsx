import { Feather } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import brandColors from '@/constants/colors';
import { useLanguage } from '@/context/LanguageContext';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { BrandedRefreshControl } from '@/components/BrandedRefreshControl';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Linking, Platform, Pressable,
  ScrollView, Share, StyleSheet, View,
} from 'react-native';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useTabBarScrollHandler } from '@/context/TabBarScrollContext';
import {
  ListingStatus, UserListing,
  calcListingStats, deleteUserListing, getMyListings, resubmitUserListing, updateListingStatus,
} from '@/lib/listingsStore';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { toExpoImageSource } from '@/lib/expoImageSource';

// ─── helpers ──────────────────────────────────────────────────────────────────

const formatPrice = (p: number) =>
  p >= 10_000_000
    ? `${(p / 10_000_000).toFixed(1)} Cr`
    : p >= 100_000
    ? `${(p / 100_000).toFixed(0)} Lakh`
    : `Rs ${p.toLocaleString()}`;

type FilterTab = 'All' | 'Active' | 'Pending' | 'Draft' | 'Paused' | 'Under Offer' | 'Sold' | 'Rented';
const FILTER_TABS: FilterTab[] = ['All', 'Active', 'Pending', 'Draft', 'Paused', 'Under Offer', 'Sold', 'Rented'];

const STATUS_BADGE: Record<ListingStatus, { bg: string; text: string }> = {
  Active:  { bg: brandColors.light.teal + '18', text: brandColors.light.teal },
  Pending: { bg: brandColors.light.gold + '18', text: brandColors.light.action },
  Draft:   { bg: '#001F3F18', text: '#001F3F' },
  Paused:  { bg: '#001F3F18', text: '#001F3F' },
  'Under Offer': { bg: brandColors.light.gold + '24', text: brandColors.light.action },
  Sold:    { bg: '#001F3F18', text: '#001F3F' },
  Rented:  { bg: '#001F3F18', text: '#001F3F' },
};

// ─── main screen ──────────────────────────────────────────────────────────────

export default function ListingsScreen() {
  const tabBarScrollHandler = useTabBarScrollHandler();
  const colors   = useColors();
  const router   = useRouter();
  const insets   = useSafeAreaInsets();
  const { isRTL, tr } = useLanguage();
  const { user, isLoggedIn } = useAuth();

  const [activeTab, setActiveTab]     = useState<FilterTab>('All');
  const [myListings, setMyListings]   = useState<UserListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const topPad = insets.top + (Platform.OS === 'web' ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === 'web' ? 34 : 0);

  const reload = useCallback((showLoading = true) => {
    if (!isLoggedIn || !user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (showLoading) setLoading(true);
    setLoadError('');
    void getMyListings()
      .then(setMyListings)
      .catch((cause: unknown) => setLoadError(cause instanceof Error ? cause.message : 'Could not load your listings. Check the API connection and try again.'))
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [isLoggedIn, user]);

  useFocusEffect(reload);

  const filtered =
    activeTab === 'All'
      ? myListings
      : myListings.filter((l) => l.listingStatus === activeTab);

  const stats = calcListingStats(myListings);

  const handleStatusChange = (id: string, status: ListingStatus, confirmMsg?: string) => {
    const doIt = async () => {
      try {
        const updated = await updateListingStatus(id, status);
        setMyListings(updated.filter((l) => l.postedBy === user?.id));
      } catch (error) {
        Alert.alert('Could not update listing', error instanceof Error ? error.message : 'Please try again.');
      }
    };
    if (confirmMsg) {
      Alert.alert('Confirm', confirmMsg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Yes', onPress: () => { void doIt(); } },
      ]);
    } else {
      void doIt();
    }
  };

  const handleDelete = (id: string, title: string) => {
    Alert.alert(`Delete listing?`, `"${title}" will be permanently removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            const updated = await deleteUserListing(id);
            setMyListings(updated.filter((l) => l.postedBy === user?.id));
          } catch (error) {
            Alert.alert('Could not delete listing', error instanceof Error ? error.message : 'Please try again.');
          }
        },
      },
    ]);
  };

  const handleResubmit = async (id: string) => {
    try {
      const updated = await resubmitUserListing(id);
      setMyListings(updated.filter((l) => l.postedBy === user?.id));
      Alert.alert('Submitted for review', 'Your listing is back in the admin review queue.');
    } catch (error) {
      Alert.alert('Could not resubmit', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  if (!isLoggedIn) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.marketplaceCanvas, alignItems: 'center', justifyContent: 'center', padding: 32 }]}>
        <Feather name="lock" size={40} color={colors.mutedForeground} />
        <Text style={[styles.emptyTitle, { color: colors.foreground, marginTop: 16 }]}>{tr('listingsEyebrow')}</Text>
        <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>{tr('listingsSubtitle')}</Text>
        <NavyGradientPressable onPress={() => router.push('/(auth)/login')}
          style={[styles.emptyBtn, { ...glassControlStyle(colors, 'action'), marginTop: 16 }]}>
          <Text style={[styles.emptyBtnText, { color: colors.actionForeground }]}>{tr('signInBtn')}</Text>
        </NavyGradientPressable>
      </View>
    );
  }

  const tabLabels: Record<FilterTab, string> = {
    All: tr('tabAll'), Active: tr('tabActive'), Pending: tr('tabPending'),
    Draft: tr('tabDraft'), Paused: 'Paused', 'Under Offer': 'Under Offer', Sold: 'Sold', Rented: 'Rented',
  };

  const tabCounts: Partial<Record<FilterTab, number>> = {
    Active: stats.active, Pending: stats.pending, Paused: stats.paused,
    'Under Offer': stats.underOffer, Sold: stats.sold, Rented: stats.rented,
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{ paddingTop: topPad + 12, paddingBottom: botPad + 96 }}
      showsVerticalScrollIndicator={false}
      onScroll={tabBarScrollHandler}
      scrollEventThrottle={16}
      refreshControl={Platform.OS === 'web' || Platform.OS === 'android' ? undefined : (
        <BrandedRefreshControl refreshing={refreshing} onRefresh={() => {
          setRefreshing(true);
          reload(false);
        }} />
      )}
    >
      {/* Header */}
      <AnimatedReveal>
        <View style={[styles.header, { paddingHorizontal: 20 }, isRTL && { flexDirection: 'row-reverse' }]}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.mutedForeground }]}>{tr('listingsEyebrow')}</Text>
            <Text style={[styles.title, { color: colors.foreground }]}>{tr('listingsTitle')}</Text>
          </View>
          <NavyGradientPressable
            onPress={() => router.push('/(tabs)/post-ad')}
            style={[styles.addBtn, glassControlStyle(colors, 'action')]}
          >
            <Feather name="plus" size={16} color={colors.actionForeground} />
            <Text style={[styles.addBtnText, { color: colors.actionForeground }]}>{tr('addBtn')}</Text>
          </NavyGradientPressable>
        </View>
      </AnimatedReveal>

      {/* Summary strip */}
      <AnimatedReveal delay={60}>
        <NavyGradientSurface style={[styles.summaryStrip, { marginHorizontal: 20, backgroundColor: colors.actionDeep }]}>
          {[
            { label: tr('totalLabel'),  value: String(stats.total) },
            { label: tr('activeLabel'), value: String(stats.active) },
            { label: tr('viewsLabel'),  value: stats.totalViews > 0 ? String(stats.totalViews) : '—' },
            { label: tr('leadsLabel'),  value: stats.totalLeads > 0 ? String(stats.totalLeads) : '—' },
          ].map((s, i) => (
            <View key={s.label} style={[styles.summaryItem, i < 3 && { borderRightWidth: 1, borderRightColor: '#FFFDF722' }]}>
              <Text style={styles.summaryValue}>{s.value}</Text>
              <Text style={styles.summaryLabel}>{s.label}</Text>
            </View>
          ))}
        </NavyGradientSurface>
      </AnimatedReveal>

      {/* Filter Tabs */}
      <AnimatedReveal delay={80}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.tabsRow, { paddingHorizontal: 20 }]}>
          {FILTER_TABS.map((t) => (
            <Pressable key={t} onPress={() => setActiveTab(t)}
              style={[styles.tabPill, glassControlStyle(colors, activeTab === t ? 'selected' : 'secondary')]}>
              <Text style={[styles.tabPillText, { color: activeTab === t ? colors.selectionForeground : colors.mutedForeground }]}>
                {tabLabels[t]}
              </Text>
              {tabCounts[t] != null && tabCounts[t]! > 0 && (
                <NavyGradientSurface style={[lc.tabBadge, { backgroundColor: activeTab === t ? colors.selectionForeground : colors.border }]}>
                  <Text style={[lc.tabBadgeText, { color: activeTab === t ? colors.primaryForeground : colors.mutedForeground }]}>
                    {tabCounts[t]}
                  </Text>
                </NavyGradientSurface>
              )}
            </Pressable>
          ))}
        </ScrollView>
      </AnimatedReveal>

      {/* Listings */}
      <View style={{ paddingHorizontal: 20, marginTop: 16, gap: 12 }}>
        {loading ? (
          <View style={[styles.emptyState, { borderColor: colors.border }]}>
            <ActivityIndicator size="large" color={colors.action} />
          </View>
        ) : loadError ? (
          <View style={[styles.emptyState, { borderColor: colors.border }]}>
            <Feather name="alert-circle" size={36} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Could not load listings</Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>{loadError}</Text>
            <NavyGradientPressable onPress={() => reload()} style={[styles.emptyBtn, glassControlStyle(colors, 'action')]}>
              <Text style={[styles.emptyBtnText, { color: colors.actionForeground }]}>Try again</Text>
            </NavyGradientPressable>
          </View>
        ) : filtered.length === 0 ? (
          <AnimatedReveal delay={100}>
            <View style={[styles.emptyState, { borderColor: colors.border }]}>
              <Feather name="home" size={36} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{tr('listingsEmpty')}</Text>
              <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
                {activeTab === 'All' ? tr('listingsEmptyAllDesc') : tr('listingsEmptyDesc')}
              </Text>
              <NavyGradientPressable onPress={() => router.push('/(tabs)/post-ad')}
                style={[styles.emptyBtn, glassControlStyle(colors, 'action')]}>
                <Text style={[styles.emptyBtnText, { color: colors.actionForeground }]}>{tr('addPropertyBtn')}</Text>
              </NavyGradientPressable>
            </View>
          </AnimatedReveal>
        ) : (
          filtered.map((listing, i) => (
            <AnimatedReveal key={listing.id} delay={100 + i * 60}>
              <ListingCard
                listing={listing} index={i} colors={colors} isRTL={isRTL}
                onStatusChange={handleStatusChange}
                onDelete={handleDelete}
                onResubmit={handleResubmit}
                onEdit={(item) => {
                  if (!item.apiId) return;
                  router.push({
                    pathname: '/post/listing',
                    params: { editId: String(item.apiId) },
                  });
                }}
              />
            </AnimatedReveal>
          ))
        )}
      </View>
    </ScrollView>
  );
}

// ─── listing card ─────────────────────────────────────────────────────────────

function ListingCard({
  listing, colors, isRTL, onStatusChange, onDelete, onResubmit, onEdit,
}: {
  listing: UserListing;
  index: number;
  colors: ReturnType<typeof useColors>;
  isRTL: boolean;
  onStatusChange: (id: string, status: ListingStatus, msg?: string) => void;
  onDelete: (id: string, title: string) => void;
  onResubmit: (id: string) => void;
  onEdit: (listing: UserListing) => void;
}) {
  const sc    = STATUS_BADGE[listing.listingStatus] ?? STATUS_BADGE.Pending;
  const addr  = listing.neighborhood ? `${listing.neighborhood}, ${listing.city}` : listing.city;
  const isLive = listing.listingStatus === 'Active';
  const coverImage = listing.images?.[0];

  const share = () => {
    void Share.share({
      message: `${listing.title}\n${addr}\nPrice: ${formatPrice(listing.price)}\n\nPosted on OG Landmark – oglandmark.com`,
    });
  };

  const whatsapp = () => {
    const msg = encodeURIComponent(`*${listing.title}*\n${addr}\n${formatPrice(listing.price)}\n\nFor more details: oglandmark.com`);
    Linking.openURL(`https://wa.me/?text=${msg}`).catch(() => Alert.alert('WhatsApp not available'));
  };

  const moreActions = () => {
    const opts: { text: string; onPress: () => void; style?: 'destructive' | 'cancel' }[] = [];
    if (listing.apiId) {
      opts.push({ text: 'Edit listing details', onPress: () => onEdit(listing) });
    }
    if (listing.reviewStatus === 'Rejected' || listing.reviewStatus === 'Changes Requested') {
      opts.push({ text: 'Resubmit for Review', onPress: () => onResubmit(listing.id) });
    }
    if (listing.listingStatus === 'Active') {
      opts.push({ text: 'Pause Listing', onPress: () => onStatusChange(listing.id, 'Paused', 'Pause this listing? It will no longer be visible to buyers.') });
      opts.push({ text: 'Mark Under Offer', onPress: () => onStatusChange(listing.id, 'Under Offer', 'Mark this property as under offer? Saved users will be notified.') });
      opts.push({ text: 'Mark as Sold', onPress: () => onStatusChange(listing.id, 'Sold', 'Mark this property as sold? This will update your dashboard stats.') });
      opts.push({ text: 'Mark as Rented', onPress: () => onStatusChange(listing.id, 'Rented', 'Mark this property as rented?') });
    }
    if (listing.listingStatus === 'Under Offer') {
      opts.push({ text: 'Set as Available', onPress: () => onStatusChange(listing.id, 'Active') });
      opts.push({ text: 'Mark as Sold', onPress: () => onStatusChange(listing.id, 'Sold') });
      opts.push({ text: 'Mark as Rented', onPress: () => onStatusChange(listing.id, 'Rented') });
    }
    if (listing.listingStatus === 'Paused') {
      opts.push({ text: 'Activate Listing', onPress: () => onStatusChange(listing.id, 'Active') });
    }
    if (listing.listingStatus === 'Draft') {
      opts.push({ text: 'Submit for Review', onPress: () => onStatusChange(listing.id, 'Pending') });
    }
    opts.push({ text: 'Share via WhatsApp', onPress: whatsapp });
    opts.push({ text: 'Delete Listing', style: 'destructive', onPress: () => onDelete(listing.id, listing.title) });
    opts.push({ text: 'Cancel', style: 'cancel', onPress: () => {} });
    Alert.alert(listing.title, 'Choose an action', opts);
  };

  return (
    <View style={[lc.card, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
      {/* Top */}
      <View style={[lc.top, isRTL && { flexDirection: 'row-reverse' }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={[lc.statusRow, isRTL && { flexDirection: 'row-reverse' }]}>
            {/* Listing status badge */}
            <View style={[lc.statusBadge, { backgroundColor: sc.bg }]}>
              <View style={[lc.dot, { backgroundColor: sc.text }]} />
              <Text style={[lc.statusText, { color: sc.text }]}>{listing.listingStatus}</Text>
            </View>
            {/* Purpose badge */}
            <View style={[lc.purposeBadge, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[lc.purposeText, { color: colors.mutedForeground }]}>{listing.status}</Text>
            </View>
          </View>
          {listing.reviewReason && (listing.reviewStatus === 'Rejected' || listing.reviewStatus === 'Changes Requested') && (
            <NavyGradientSurface style={[lc.reviewNote, { backgroundColor: '#001F3F14', borderColor: '#001F3F55' }]}>
              <Feather name="alert-circle" size={13} color="#001F3F" />
              <Text style={[lc.reviewNoteText, { color: '#001F3F' }]} numberOfLines={3}>{listing.reviewReason}</Text>
            </NavyGradientSurface>
          )}
          <Text style={[lc.listingTitle, { color: colors.foreground, textAlign: isRTL ? 'right' : 'left' }]} numberOfLines={2}>
            {listing.title}
          </Text>
          <Text style={[lc.price, { color: colors.primary }]}>{formatPrice(listing.price)}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Feather name="map-pin" size={10} color={colors.mutedForeground} />
            <Text style={[lc.addr, { color: colors.mutedForeground }]} numberOfLines={2}>{addr}</Text>
          </View>
        </View>
        <View style={lc.cardRail}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`More actions for ${listing.title}`}
            onPress={moreActions}
            hitSlop={8}
            style={[lc.moreBtn, glassControlStyle(colors, 'secondary')]}
          >
            <Feather name="more-vertical" size={16} color={colors.mutedForeground} />
          </Pressable>
          <View style={[lc.coverThumb, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <NavyGradientSurface
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, lc.coverPlaceholder, { backgroundColor: colors.marketplaceNavy }]}
            >
              <Feather name="home" size={20} color={colors.actionForeground} />
            </NavyGradientSurface>
            {coverImage ? (
              <ExpoImage
                source={toExpoImageSource({ uri: coverImage })}
                contentFit="cover"
                transition={180}
                accessibilityLabel={`${listing.title} cover photo`}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </View>
        </View>
      </View>

      {/* Divider */}
      <View style={[lc.divider, { backgroundColor: colors.border }]} />

      {/* Stats */}
      <View style={[lc.metaRow, isRTL && { flexDirection: 'row-reverse' }]}>
        <StatItem icon="eye"   value={String(listing.views ?? 0)}      label="Views" colors={colors} />
        <StatItem icon="bookmark" value={String(listing.saves ?? 0)}   label="Saves" colors={colors} />
        <StatItem icon="users" value={String(listing.leadsCount ?? 0)} label="Leads" colors={colors} />
        {listing.area > 0 && (
          <StatItem icon="maximize" value={`${listing.area} ${listing.areaUnit}`} label="Area" colors={colors} />
        )}
      </View>

      {/* Actions */}
      <View style={[lc.actions, isRTL && { flexDirection: 'row-reverse' }]}>
        {/* Promote */}
        <NavyGradientPressable
          style={[lc.actionPill, { ...glassControlStyle(colors, 'gold'), flex: 1 }]}
          onPress={() => Alert.alert('Promote', 'Share your listing to reach more buyers.', [
            { text: 'Share via WhatsApp', onPress: whatsapp },
            { text: 'Share Link', onPress: share },
            { text: 'Cancel', style: 'cancel' },
          ])}
        >
          <Feather name="trending-up" size={13} color={colors.actionForeground} />
          <Text style={[lc.actionText, { color: colors.actionForeground }]}>Promote</Text>
        </NavyGradientPressable>

        {/* Pause/Activate toggle */}
        {(listing.listingStatus === 'Active' || listing.listingStatus === 'Paused') && (
          <Pressable
            style={[lc.actionPill, { ...glassControlStyle(colors, 'secondary'), flex: 1 }]}
            onPress={() =>
              onStatusChange(
                listing.id,
                isLive ? 'Paused' : 'Active',
                isLive ? 'Pause this listing?' : undefined,
              )
            }
          >
            <Feather name={isLive ? 'pause' : 'play'} size={13} color={colors.mutedForeground} />
            <Text style={[lc.actionText, { color: colors.mutedForeground }]}>{isLive ? 'Pause' : 'Activate'}</Text>
          </Pressable>
        )}

        {/* Share */}
        <Pressable
          style={[lc.actionPill, glassControlStyle(colors, 'secondary')]}
          onPress={share}
        >
          <Feather name="share-2" size={13} color={colors.mutedForeground} />
          <Text style={[lc.actionText, { color: colors.mutedForeground }]}>Share</Text>
        </Pressable>

        {/* Delete */}
        <NavyGradientPressable
          style={[lc.actionPill, glassControlStyle(colors, 'destructive')]}
          onPress={() => onDelete(listing.id, listing.title)}
        >
          <Feather name="trash-2" size={13} color={colors.destructiveForeground} />
        </NavyGradientPressable>
      </View>
    </View>
  );
}

function StatItem({ icon, value, label, colors }: { icon: keyof typeof Feather.glyphMap; value: string; label: string; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={[lc.statItem, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <View style={lc.statMetric}>
        <Feather name={icon} size={11} color={colors.primary} />
        <Text style={[lc.statValue, { color: colors.foreground }]} numberOfLines={1}>{value}</Text>
      </View>
      <Text style={[lc.statLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

// ─── styles ────────────────────────────────────────────────────────────────────

const lc = StyleSheet.create({
  card:         { borderRadius: 20, padding: 16, shadowOpacity: 0.07, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  top:          { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  cardRail:     { width: 72, alignItems: 'center', gap: 8 },
  coverThumb:   { width: 72, height: 72, borderRadius: 13, borderWidth: 1, overflow: 'hidden', position: 'relative' },
  coverPlaceholder: { alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  statusRow:    { flexDirection: 'row', gap: 6, marginBottom: 6, flexWrap: 'wrap' },
  reviewNote:   { flexDirection: 'row', alignItems: 'flex-start', gap: 7, borderWidth: 1, borderRadius: 9, padding: 8, marginBottom: 7 },
  reviewNoteText:{ flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  statusBadge:  { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot:          { width: 5, height: 5, borderRadius: 3 },
  statusText:   { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  purposeBadge: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1 },
  purposeText:  { fontFamily: 'Inter_400Regular', fontSize: 10 },
  listingTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20, marginBottom: 4 },
  price:        { fontFamily: 'Inter_700Bold', fontSize: 16, marginBottom: 2 },
  addr:         { fontFamily: 'Inter_400Regular', fontSize: 11 },
  moreBtn:      { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  divider:      { height: 1, marginVertical: 12 },
  metaRow:      { flexDirection: 'row', gap: 7, marginBottom: 12 },
  statItem:     { flex: 1, minWidth: 0, minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 4, paddingVertical: 6, alignItems: 'center', justifyContent: 'center', gap: 3 },
  statMetric:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%' },
  statValue:    { fontFamily: 'Inter_700Bold', fontSize: 11 },
  statLabel:    { fontFamily: 'Inter_400Regular', fontSize: 9 },
  actions:      { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actionPill:   { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  actionText:   { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  tabBadge:     { borderRadius: 7, paddingHorizontal: 5, paddingVertical: 2 },
  tabBadgeText: { fontFamily: 'Inter_700Bold', fontSize: 9 },
});

const styles = StyleSheet.create({
  screen:       { flex: 1 },
  header:       { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 20, paddingHorizontal: 20 },
  eyebrow:      { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.5, marginBottom: 4 },
  title:        { fontFamily: 'Inter_700Bold', fontSize: 26, letterSpacing: -0.4 },
  addBtn:       { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 13 },
  addBtnText:   { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  summaryStrip: { borderRadius: 16, flexDirection: 'row', marginBottom: 20 },
  summaryItem:  { flex: 1, alignItems: 'center', paddingVertical: 14 },
  summaryValue: { fontFamily: 'Inter_700Bold', fontSize: 20, color: '#FFFDF7', letterSpacing: -0.3 },
  summaryLabel: { fontFamily: 'Inter_400Regular', fontSize: 10, color: '#FFFDF799', marginTop: 2 },
  tabsRow:      { gap: 8, paddingBottom: 4 },
  tabPill:      { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  tabPillText:  { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  emptyState:   { borderRadius: 20, padding: 36, alignItems: 'center', gap: 10, marginTop: 20 },
  emptyTitle:   { fontFamily: 'Inter_700Bold', fontSize: 16 },
  emptyDesc:    { fontFamily: 'Inter_400Regular', fontSize: 13, textAlign: 'center' },
  emptyBtn:     { marginTop: 8, paddingHorizontal: 20, paddingVertical: 9, borderRadius: 12 },
  emptyBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
