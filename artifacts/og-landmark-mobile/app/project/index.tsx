import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { PublicProjectCard } from '@/components/PublicProjectCard';
import { BrandedRefreshControl } from '@/components/BrandedRefreshControl';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { getAllPublicProjects, type DeveloperProject } from '@/lib/developerStore';
import { useFocusEffect, useRouter } from 'expo-router';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { glassControlStyle } from '@/components/glassControls';

export default function PublicProjectsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [projects, setProjects] = useState<DeveloperProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const loadingRef = useRef(false);
  const projectsRef = useRef<DeveloperProject[]>([]);
  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);
  const bottomInset = insets.bottom + (Platform.OS === 'web' ? 34 : 0);

  const loadProjects = useCallback(async (showLoading: boolean) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    if (showLoading && projectsRef.current.length === 0) setLoading(true);
    try {
      const nextProjects = await getAllPublicProjects();
      projectsRef.current = nextProjects;
      setProjects(nextProjects);
      setLoadError(false);
    } catch (error) {
      console.warn('[Projects] Could not load the public project feed.', error);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
      loadingRef.current = false;
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = (showLoading: boolean) => {
      if (active) void loadProjects(showLoading);
    };

    refresh(true);
    const interval = setInterval(() => refresh(false), 60_000);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh(false);
    });

    return () => {
      active = false;
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [loadProjects]));

  const retry = () => {
    setRefreshing(true);
    void loadProjects(true);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: topInset + 12,
          paddingBottom: bottomInset + 24,
          paddingHorizontal: 18,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <BrandedRefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadProjects(false);
            }}
          />
        }
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)' as any)}
            accessibilityRole="button"
            accessibilityLabel="Back to Home"
            testID="projects-catalogue-back"
            style={[styles.backButton, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}
          >
            <Feather name="arrow-left" size={18} color={colors.marketplaceNavy} />
          </Pressable>
          <View style={styles.heading}>
            <View style={styles.eyebrowRow}>
              <View style={[styles.eyebrowAccent, { backgroundColor: colors.marketplaceGold }]} />
              <Text style={[styles.eyebrow, { color: colors.marketplaceMuted }]}>OG LANDMARK PROJECTS</Text>
            </View>
            <Text style={[styles.title, { color: colors.marketplaceNavy }]}>Exceptional developments</Text>
            <Text style={[styles.subtitle, { color: colors.marketplaceMuted }]}>
              Browse public projects and explore their details.
            </Text>
          </View>
        </View>

        <View style={styles.resultRow}>
          <Text style={[styles.resultLabel, { color: colors.marketplaceMuted }]}>
            {projects.length} {projects.length === 1 ? 'project' : 'projects'}
          </Text>
          {loadError && projects.length > 0 ? (
            <Text style={[styles.refreshNotice, { color: colors.marketplaceMuted }]}>
              Could not refresh. Showing the last loaded projects.
            </Text>
          ) : null}
        </View>

        {loading && projects.length === 0 ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="small" color={colors.marketplaceBlue} />
            <Text style={[styles.stateText, { color: colors.marketplaceMuted }]}>Loading projects…</Text>
          </View>
        ) : loadError && projects.length === 0 ? (
          <View style={[styles.stateCard, styles.emptyCard, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
            <Feather name="alert-circle" size={24} color={colors.marketplaceBlue} />
            <Text style={[styles.emptyTitle, { color: colors.marketplaceNavy }]}>Projects unavailable</Text>
            <Text style={[styles.emptyText, { color: colors.marketplaceMuted }]}>
              The public project list could not be loaded. Please try again.
            </Text>
            <NavyGradientPressable onPress={retry} style={[styles.retryButton, glassControlStyle(colors, 'action')]}>
              <Text style={[styles.retryText, { color: colors.actionForeground }]}>Try again</Text>
            </NavyGradientPressable>
          </View>
        ) : projects.length === 0 ? (
          <View style={[styles.stateCard, styles.emptyCard, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
            <Feather name="layers" size={24} color={colors.marketplaceBlue} />
            <Text style={[styles.emptyTitle, { color: colors.marketplaceNavy }]}>No projects yet</Text>
            <Text style={[styles.emptyText, { color: colors.marketplaceMuted }]}>
              Public developments will appear here when they are available.
            </Text>
          </View>
        ) : (
          projects.map((project) => (
            <PublicProjectCard
              key={project.id}
              project={project}
              onPress={() => router.push(`/project/${project.id}` as any)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { gap: 18, marginBottom: 22 },
  backButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 14,
  },
  heading: { gap: 6 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  eyebrowAccent: { width: 16, height: 2, borderRadius: 1 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.2 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 26, letterSpacing: -0.5 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },
  resultRow: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 },
  resultLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  refreshNotice: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'right' },
  stateCard: { alignItems: 'center', justifyContent: 'center', paddingVertical: 36, gap: 10 },
  emptyCard: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 24, paddingVertical: 30 },
  stateText: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  emptyTitle: { fontFamily: 'Inter_700Bold', fontSize: 17, textAlign: 'center' },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  retryButton: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10, marginTop: 4 },
  retryText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
