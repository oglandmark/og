import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, Image, Linking, Platform, Pressable, ScrollView,
  StyleSheet, View,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { PUBLIC_CONTACT_PHONE_E164, publicWhatsAppUrl } from '@/lib/publicContact';
import { BrandMark } from '@/components/BrandMark';
import { GlassCard } from '@/components/GlassCard';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { BrandedRefreshControl } from '@/components/BrandedRefreshControl';
import { apiAgentToSample, SampleAgent } from '@/lib/agentsData';
import { getAgents } from '@/lib/api';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

// ── Filter data ────────────────────────────────────────────────────────────────

const ALL_SPECIALTIES = [
  'All', 'Residential', 'Agricultural Land', 'Plots',
  'Commercial', 'Industrial', 'Investment', 'Rentals',
];

type ExpBucket = 'All' | 'Under 5 yrs' | '5–10 yrs' | '10+ yrs';
const EXP_BUCKETS: ExpBucket[] = ['All', 'Under 5 yrs', '5–10 yrs', '10+ yrs'];

function matchesExp(years: number, bucket: ExpBucket): boolean {
  if (bucket === 'All') return true;
  if (bucket === 'Under 5 yrs') return years < 5;
  if (bucket === '5–10 yrs') return years >= 5 && years <= 10;
  return years > 10;
}

// ── Screen ─────────────────────────────────────────────────────────────────────

export default function FindAgentScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);

  const [query, setQuery] = useState('');
  const [specialty, setSpecialty] = useState('All');
  const [location, setLocation] = useState('All');
  const [expBucket, setExpBucket] = useState<ExpBucket>('All');
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [agents, setAgents] = useState<SampleAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const requestInFlight = useRef(false);

  const loadAgents = useCallback(async (showLoading = true) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (showLoading) setLoading(true);
    setLoadError('');
    try {
      const records = await getAgents();
      setAgents(records.map(apiAgentToSample));
    } catch (error: unknown) {
        setAgents([]);
        setLoadError(error instanceof Error ? error.message : 'Could not load agents.');
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadAgents();
    const interval = setInterval(() => void loadAgents(false), 15_000);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void loadAgents(false);
    });
    return () => {
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [loadAgents]));

  const allLocations = useMemo(() => Array.from(
    new Set(agents.flatMap((agent) => agent.areas)),
  ).sort(), [agents]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return agents.filter((a) => {
      if (verifiedOnly && !a.verified) return false;
      if (specialty !== 'All' && !a.specialties.includes(specialty)) return false;
      if (location !== 'All' && !a.areas.includes(location)) return false;
      if (!matchesExp(a.years, expBucket)) return false;
      if (!q) return true;
      const haystack = `${a.displayName} ${a.agency} ${a.areas.join(' ')} ${a.specialties.join(' ')}`.toLowerCase();
      return q.split(/\s+/).every((token) => haystack.includes(token));
    });
  }, [agents, query, specialty, location, expBucket, verifiedOnly]);

  const hasFilters = specialty !== 'All' || location !== 'All' || expBucket !== 'All';

  const resetFilters = () => {
    setQuery('');
    setSpecialty('All');
    setLocation('All');
    setExpBucket('All');
    setVerifiedOnly(true);
  };

  return (
    <ScrollView
      style={[st.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{ paddingTop: topInset + 16, paddingBottom: insets.bottom + 96, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={<BrandedRefreshControl refreshing={refreshing} onRefresh={() => {
        setRefreshing(true);
        void loadAgents(false).finally(() => setRefreshing(false));
      }} />}
    >
      {/* ── Header ── */}
      <AnimatedReveal>
        <View style={st.headerRow}>
          <Pressable testID="agent-directory-back" onPress={() => router.back()} hitSlop={12} style={[st.backBtn, glassControlStyle(colors, 'secondary')]}>
            <Feather name="arrow-left" size={18} color={colors.foreground} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[st.eyebrow, { color: colors.primary }]}>BUSINESS ASSOCIATE DIRECTORY</Text>
            <Text style={[st.title, { color: colors.foreground }]}>Verified Business Associates</Text>
          </View>
          {hasFilters && (
            <Pressable testID="agent-directory-reset" onPress={resetFilters} hitSlop={8} style={[st.resetBtn, glassControlStyle(colors, 'secondary')]}>
              <Text style={[st.resetText, { color: colors.action }]}>Reset</Text>
            </Pressable>
          )}
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={35} distance={12}>
        <NavyGradientSurface
          style={[
            st.heroCard,
            { backgroundColor: colors.marketplaceNavy, borderColor: colors.marketplaceGold + '66' },
          ]}
        >
          <View style={st.heroTopRow}>
            <View style={[st.heroBrandMark, { backgroundColor: colors.marketplaceBlue, borderColor: colors.marketplaceGold + '88' }]}>
              <BrandMark inverse compact showName={false} markSize={30} focused={false} />
            </View>
            <View style={st.heroCopy}>
              <Text style={[st.heroEyebrow, { color: colors.marketplaceGold }]}>OG LANDMARK NETWORK</Text>
              <Text style={[st.heroTitle, { color: colors.marketplaceSurface }]}>Find your local property expert</Text>
            </View>
            <View style={[st.heroAward, { backgroundColor: colors.marketplaceGold }]}>
              <Feather name="award" size={18} color={colors.marketplaceNavy} />
            </View>
          </View>
          <Text style={[st.heroSubtitle, { color: colors.marketplaceSurface }]}>
            Browse verified Business Associate profiles serving Okara District and nearby areas.
          </Text>
          <View style={[st.heroFooter, { borderTopColor: colors.marketplaceSurface + '30' }]}>
            <View style={st.heroTrustLabel}>
              <Feather name="shield" size={13} color={colors.marketplaceGold} />
              <Text style={[st.heroTrustText, { color: colors.marketplaceSurface }]}>Verified profiles</Text>
            </View>
            <View style={st.heroLocation}>
              <Feather name="map-pin" size={12} color={colors.marketplaceSurface} />
              <Text style={[st.heroLocationText, { color: colors.marketplaceSurface }]}>OKARA DISTRICT</Text>
            </View>
          </View>
        </NavyGradientSurface>
      </AnimatedReveal>

      {/* ── Search ── */}
      <AnimatedReveal delay={60} distance={10}>
        <GlassCard style={st.searchCard} contentStyle={st.searchContent}>
          <Feather name="search" size={17} color={colors.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name, agency or area…"
            placeholderTextColor={colors.mutedForeground}
            style={[st.searchInput, { color: colors.foreground }]}
            returnKeyType="search"
            autoCorrect={false}
          />
          {query.length > 0 && (
            <Pressable testID="agent-directory-clear-search" onPress={() => setQuery('')} hitSlop={8} style={glassControlStyle(colors, 'secondary')}>
              <Feather name="x-circle" size={16} color={colors.mutedForeground} />
            </Pressable>
          )}
        </GlassCard>
      </AnimatedReveal>

      {/* ── Verified toggle ── */}
      <AnimatedReveal delay={90} distance={8}>
        <Pressable
          testID="agent-directory-verified-toggle"
          accessibilityRole="switch"
          accessibilityState={{ checked: verifiedOnly }}
          accessibilityLabel="Show verified Business Associates only"
          onPress={() => setVerifiedOnly(!verifiedOnly)}
          style={({ pressed }) => [
            st.verifiedToggle,
             { ...glassControlStyle(colors, verifiedOnly ? 'selected' : 'secondary'), opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <View style={[st.verifiedIcon, { backgroundColor: verifiedOnly ? colors.accent : colors.card }]}>
            <Feather name="shield" size={16} color={verifiedOnly ? colors.action : colors.mutedForeground} />
          </View>
          <View style={st.verifiedToggleCopy}>
            <Text style={[st.verifiedToggleText, { color: verifiedOnly ? colors.selectionForeground : colors.foreground }]}>
              Verified Business Associates only
            </Text>
            <Text style={[st.verifiedToggleHint, { color: colors.mutedForeground }]}>
              Hide profiles without a verification badge.
            </Text>
          </View>
          <NavyGradientSurface style={[st.verifiedSwitch, { backgroundColor: verifiedOnly ? colors.authActionStart : colors.border }]}>
            <View
              style={[
                st.verifiedSwitchKnob,
                { backgroundColor: colors.card, alignSelf: verifiedOnly ? 'flex-end' : 'flex-start' },
              ]}
            />
          </NavyGradientSurface>
        </Pressable>
      </AnimatedReveal>

      <GlassCard style={[st.filterPanel, { backgroundColor: colors.card }]} contentStyle={st.filterPanelContent}>
        <View style={st.filterPanelHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[st.filterPanelTitle, { color: colors.foreground }]}>Refine your search</Text>
            <Text style={[st.filterPanelHint, { color: colors.mutedForeground }]}>
              Filter by expertise, service area, and experience.
            </Text>
          </View>
          <View style={[st.filterPanelIcon, { backgroundColor: colors.accent }]}>
            <Feather name="sliders" size={16} color={colors.action} />
          </View>
        </View>

        <AnimatedReveal delay={110} distance={8}>
          <View style={st.filterGroup}>
            <Text style={[st.filterLabel, { color: colors.mutedForeground }]}>SPECIALTY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
              {ALL_SPECIALTIES.map((s) => (
                <Pressable
                  key={s}
                  testID={`agent-specialty-${s.toLowerCase().replace(/\s+/g, '-')}`}
                  onPress={() => setSpecialty(s)}
                  style={({ pressed }) => [
                    st.chip,
                    { ...glassControlStyle(colors, specialty === s ? 'selected' : 'secondary'), opacity: pressed ? 0.82 : 1 },
                  ]}
                >
                  <Text style={[st.chipText, { color: specialty === s ? colors.selectionForeground : colors.foreground }]}>{s}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </AnimatedReveal>

        <AnimatedReveal delay={130} distance={8}>
          <View style={st.filterGroup}>
            <Text style={[st.filterLabel, { color: colors.mutedForeground }]}>AREA SERVED</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
              {['All', ...allLocations].map((loc) => (
                <Pressable
                  key={loc}
                  testID={`agent-area-${loc.toLowerCase().replace(/\s+/g, '-')}`}
                  onPress={() => setLocation(loc)}
                  style={({ pressed }) => [
                    st.chip,
                    { ...glassControlStyle(colors, location === loc ? 'selected' : 'secondary'), opacity: pressed ? 0.82 : 1 },
                  ]}
                >
                  {location === loc && loc !== 'All' && <Feather name="map-pin" size={10} color={colors.selectionForeground} />}
                  <Text style={[st.chipText, { color: location === loc ? colors.selectionForeground : colors.foreground }]}>{loc}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </AnimatedReveal>

        <AnimatedReveal delay={150} distance={8}>
          <View>
            <Text style={[st.filterLabel, { color: colors.mutedForeground }]}>EXPERIENCE</Text>
            <View style={st.expRow}>
              {EXP_BUCKETS.map((b) => (
                <Pressable
                  key={b}
                  testID={`agent-experience-${b.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  onPress={() => setExpBucket(b)}
                  style={({ pressed }) => [
                    st.expChip,
                    { ...glassControlStyle(colors, expBucket === b ? 'selected' : 'secondary'), opacity: pressed ? 0.82 : 1 },
                  ]}
                >
                  <Text style={[st.expChipText, { color: expBucket === b ? colors.primary : colors.mutedForeground }]}>{b}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </AnimatedReveal>
      </GlassCard>

      {/* ── Result count ── */}
      <AnimatedReveal delay={170} distance={6}>
        <View style={st.resultRow}>
          <Text style={[st.resultCount, { color: colors.foreground }]}>
            {filtered.length} {filtered.length === 1 ? 'Business Associate' : 'Business Associates'} found
          </Text>
          {hasFilters && (
            <Pressable testID="agent-directory-clear-filters" onPress={resetFilters} hitSlop={8} style={glassControlStyle(colors, 'secondary')}>
              <Text style={[st.clearText, { color: colors.action }]}>Clear filters</Text>
            </Pressable>
          )}
        </View>
      </AnimatedReveal>

      {/* ── Agent cards ── */}
      {loading ? (
        <GlassCard style={st.empty} contentStyle={st.emptyContent}>
          <ActivityIndicator size="small" color={colors.action} />
          <Text style={[st.emptyText, { color: colors.mutedForeground }]}>Loading Business Associates…</Text>
        </GlassCard>
      ) : loadError ? (
        <GlassCard style={st.empty} contentStyle={st.emptyContent}>
          <View style={[st.emptyIcon, { backgroundColor: colors.accent }]}>
            <Feather name="wifi-off" size={24} color={colors.accentForeground} />
          </View>
          <Text style={[st.emptyTitle, { color: colors.foreground }]}>Could not load Business Associates</Text>
          <Text style={[st.emptyText, { color: colors.mutedForeground }]}>{loadError}</Text>
          <NavyGradientPressable testID="agent-directory-retry" onPress={() => void loadAgents()} style={[st.emptyBtn, glassControlStyle(colors, 'action')]}>
            <Text style={[st.emptyBtnText, { color: colors.actionForeground }]}>Try again</Text>
          </NavyGradientPressable>
        </GlassCard>
      ) : filtered.length > 0 ? (
        filtered.map((agent, index) => (
          <AnimatedReveal key={agent.id} delay={200 + index * 55} distance={14}>
            <AgentListCard agent={agent} colors={colors} onPress={() => router.push(`/agent/${agent.id}` as any)} />
          </AnimatedReveal>
        ))
      ) : (
        <AnimatedReveal delay={200} distance={12}>
          <GlassCard style={st.empty} contentStyle={st.emptyContent}>
            <View style={[st.emptyIcon, { backgroundColor: colors.accent }]}>
              <Feather name="users" size={24} color={colors.accentForeground} />
            </View>
            <Text style={[st.emptyTitle, { color: colors.foreground }]}>No Business Associates match</Text>
            <Text style={[st.emptyText, { color: colors.mutedForeground }]}>
              Try a different specialty, location, or experience level.
            </Text>
            <NavyGradientPressable testID="agent-directory-clear-all" onPress={resetFilters} style={[st.emptyBtn, glassControlStyle(colors, 'utility')]}>
              <Text style={[st.emptyBtnText, { color: colors.actionForeground }]}>Clear all filters</Text>
            </NavyGradientPressable>
          </GlassCard>
        </AnimatedReveal>
      )}
    </ScrollView>
  );
}

// ── Agent list card ────────────────────────────────────────────────────────────

function AgentListCard({
  agent,
  colors,
  onPress,
}: {
  agent: SampleAgent;
  colors: ReturnType<typeof useColors>;
  onPress: () => void;
}) {
  return (
    <AnimatedPressable
      testID={`agent-directory-card-${agent.id}`}
      onPress={onPress}
      scaleTo={0.985}
      style={[lc.card, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      {/* Top row: avatar + name + verified */}
      <View style={lc.topRow}>
        <View style={[lc.avatar, { backgroundColor: agent.color }]}>
            {agent.profileImage ? (
              <Image source={agent.profileImage} style={lc.avatarImage} />
            ) : (
              <Text style={[lc.initials, { color: colors.marketplaceSurface }]}>{agent.initials}</Text>
            )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={lc.nameRow}>
            <Text style={[lc.name, { color: colors.foreground }]} numberOfLines={1}>
              {agent.displayName}
            </Text>
            {agent.verified && (
              <NavyGradientSurface style={[lc.verifiedBadge, { backgroundColor: colors.tealSoft, borderColor: colors.teal + '33' }]}>
                <Feather name="check-circle" size={9} color={colors.teal} />
                <Text style={[lc.verifiedText, { color: colors.teal }]}>VERIFIED</Text>
              </NavyGradientSurface>
            )}
          </View>
          <Text style={[lc.agency, { color: colors.mutedForeground }]} numberOfLines={1}>{agent.agency}</Text>
        </View>
      </View>

      {/* Stats row */}
      <View style={[lc.statsRow, { borderColor: colors.border }]}>
        <View style={lc.stat}>
          <Text style={[lc.statVal, { color: colors.foreground }]}>{agent.years}</Text>
          <Text style={[lc.statLabel, { color: colors.mutedForeground }]}>Yrs Exp</Text>
        </View>
        <View style={[lc.statDiv, { backgroundColor: colors.border }]} />
        <View style={lc.stat}>
          <Text style={[lc.statVal, { color: colors.foreground }]}>{agent.listings}</Text>
          <Text style={[lc.statLabel, { color: colors.mutedForeground }]}>Listings</Text>
        </View>
        <View style={[lc.statDiv, { backgroundColor: colors.border }]} />
        <View style={lc.stat}>
          <Text style={[lc.statVal, { color: colors.foreground }]}>{agent.areas.length}</Text>
          <Text style={[lc.statLabel, { color: colors.mutedForeground }]}>Areas</Text>
        </View>
      </View>

      {/* Specialties */}
      <View style={lc.tagsRow}>
        {agent.specialties.map((sp) => (
          <View key={sp} style={[lc.tag, { backgroundColor: colors.accent, borderColor: colors.border }]}>
            <Text style={[lc.tagText, { color: colors.accentForeground }]}>{sp}</Text>
          </View>
        ))}
      </View>

      {/* Areas served */}
      <View style={lc.areasRow}>
        <Feather name="map-pin" size={11} color={colors.mutedForeground} />
        <Text style={[lc.areasText, { color: colors.mutedForeground }]}>
          {agent.areas.join(' · ')}
        </Text>
      </View>

      {/* About snippet */}
      <Text style={[lc.about, { color: colors.mutedForeground }]} numberOfLines={2}>
        {agent.about}
      </Text>

      {/* CTA row */}
      <View style={[lc.ctaRow, { borderColor: colors.border }]}>
        <Pressable
          testID={`agent-directory-call-${agent.id}`}
          onPress={(e) => { e.stopPropagation(); Linking.openURL(`tel:${PUBLIC_CONTACT_PHONE_E164}`); }}
          style={[lc.callBtn, glassControlStyle(colors, 'secondary')]}
          hitSlop={6}
        >
          <Feather name="phone" size={13} color={colors.teal} />
          <Text style={[lc.callBtnText, { color: colors.teal }]}>Call</Text>
        </Pressable>
        <Pressable
          testID={`agent-directory-whatsapp-${agent.id}`}
          onPress={(e) => { e.stopPropagation(); Linking.openURL(publicWhatsAppUrl(`Hello, I found your profile on OG Landmark.`)); }}
          style={[lc.callBtn, glassControlStyle(colors, 'secondary')]}
          hitSlop={6}
        >
          <Feather name="message-circle" size={13} color={colors.marketplaceNavy} />
          <Text style={[lc.callBtnText, { color: colors.marketplaceNavy }]}>WhatsApp</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <View style={lc.profileCta}>
          <Text style={[lc.profileCtaText, { color: colors.action }]}>View Profile</Text>
          <Feather name="arrow-right" size={13} color={colors.action} />
        </View>
      </View>
    </AnimatedPressable>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  screen:             { flex: 1 },
  headerRow:          { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  backBtn:            { width: 40, height: 40, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  eyebrow:            { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.4, marginBottom: 2 },
  title:              { fontFamily: 'Inter_700Bold', fontSize: 24, lineHeight: 28 },
  resetBtn:           { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  resetText:          { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  heroCard:           { borderWidth: 1, borderRadius: 22, padding: 18, marginBottom: 18, gap: 12, overflow: 'hidden' },
  heroTopRow:         { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroBrandMark:      { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 15 },
  heroCopy:           { flex: 1, gap: 4 },
  heroEyebrow:        { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.1 },
  heroTitle:          { fontFamily: 'Inter_700Bold', fontSize: 16, lineHeight: 20 },
  heroAward:          { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  heroSubtitle:       { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, opacity: 0.88 },
  heroFooter:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 10, borderTopWidth: 1 },
  heroTrustLabel:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroTrustText:      { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  heroLocation:       { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroLocationText:   { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.7 },
  searchCard:         { marginBottom: 14, borderRadius: 15 },
  searchContent:      { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, paddingVertical: 15 },
  searchInput:        { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 14, padding: 0 },
  verifiedToggle:     { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 16 },
  verifiedIcon:       { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  verifiedToggleCopy: { flex: 1, gap: 3 },
  verifiedToggleText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  verifiedToggleHint: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14 },
  verifiedSwitch:     { width: 42, height: 25, borderRadius: 13, padding: 3, justifyContent: 'center' },
  verifiedSwitchKnob: { width: 19, height: 19, borderRadius: 10 },
  filterPanel:        { marginBottom: 16, borderRadius: 18 },
  filterPanelContent: { padding: 16, gap: 15 },
  filterPanelHeader:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 1 },
  filterPanelTitle:   { fontFamily: 'Inter_700Bold', fontSize: 15, lineHeight: 20 },
  filterPanelHint:    { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 3 },
  filterPanelIcon:    { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  filterGroup:        { marginBottom: 1 },
  filterLabel:        { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.2, marginBottom: 9 },
  chipRow:            { gap: 8, paddingBottom: 2 },
  chip:               { borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  chipText:           { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  expRow:             { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  expChip:            { borderRadius: 13, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
  expChipText:        { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  resultRow:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  resultCount:        { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  clearText:          { fontFamily: 'Inter_500Medium', fontSize: 12 },
  empty:              { marginTop: 4, borderRadius: 18 },
  emptyContent:       { alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 20 },
  emptyIcon:          { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle:         { fontFamily: 'Inter_700Bold', fontSize: 17 },
  emptyText:          { fontFamily: 'Inter_400Regular', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  emptyBtn:           { borderRadius: 13, paddingHorizontal: 20, paddingVertical: 11, marginTop: 4 },
  emptyBtnText:       { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});

const lc = StyleSheet.create({
  card:         { borderRadius: 20, padding: 18, marginBottom: 16, gap: 15 },
  topRow:       { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar:       { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarImage:  { width: '100%', height: '100%', borderRadius: 18 },
  initials:     { fontFamily: 'Inter_700Bold', fontSize: 19 },
  nameRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name:         { fontFamily: 'Inter_700Bold', fontSize: 16 },
  agency:       { fontFamily: 'Inter_400Regular', fontSize: 12 },
  verifiedBadge:{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 6, borderWidth: 1, paddingHorizontal: 6, paddingVertical: 2 },
  verifiedText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.6 },
  statsRow:     { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 14 },
  stat:         { flex: 1, alignItems: 'center', gap: 2 },
  statVal:      { fontFamily: 'Inter_700Bold', fontSize: 19 },
  statLabel:    { fontFamily: 'Inter_400Regular', fontSize: 11 },
  statDiv:      { width: 1, marginVertical: 4 },
  tagsRow:      { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag:          { borderRadius: 8, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 4 },
  tagText:      { fontFamily: 'Inter_500Medium', fontSize: 11 },
  areasRow:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  areasText:    { fontFamily: 'Inter_400Regular', fontSize: 12, flex: 1 },
  about:        { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  ctaRow:       { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingTop: 14 },
  callBtn:      { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  callBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  profileCta:   { flexDirection: 'row', alignItems: 'center', gap: 5 },
  profileCtaText:{ fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});
