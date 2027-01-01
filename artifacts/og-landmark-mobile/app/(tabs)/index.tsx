import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, AppState, Image, Linking,
  Modal, PanResponder, Platform, Pressable, ScrollView, StatusBar,
  StyleSheet, View, useWindowDimensions,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { setAudioModeAsync } from 'expo-audio';
import { VideoView, useVideoPlayer, type VideoPlayer, type VideoSource } from 'expo-video';
import * as Location from 'expo-location';
import { Image as ExpoImage } from 'expo-image';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
// BlurView removed — crashes Android GPU
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { SkeletonShimmer } from '@/components/SkeletonShimmer';
import { useColors } from '@/hooks/useColors';
import brandColors from '@/constants/colors';
import { useLanguage } from '@/context/LanguageContext';
import { useDemoPropertyVisibility } from '@/context/DemoPropertyVisibilityContext';
import { BrandMark } from '@/components/BrandMark';
import { NotificationBell } from '@/components/NotificationBell';
import { toExpoImageSource } from '@/lib/expoImageSource';
import { PropertyDemoBadge } from '@/components/PropertyDemoBadge';
import { VideoWatermark } from '@/components/VideoWatermark';
import { getAgents, getBanners, getLocalPreviewProjectSettings, getMobileSettings, getProperties, resolveMediaUrl, API_BASE, type BannerSlide, type MobileContent } from '@/lib/api';
import { apiPropertyToProperty } from '@/lib/properties';
import {
  filterVisibleDemoProperties,
  selectHomePropertySource,
} from '@/lib/demoPropertyVisibility';
import { selectRecommendedProperties } from '@/lib/recommendedProperties';
import { selectLatestProperties } from '@/lib/latestProperties';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { formatPrice, properties, propertyImages, Property } from '@/lib/properties';
import { useAuth } from '@/context/AuthContext';
import { useTabBarScrollHandler } from '@/context/TabBarScrollContext';
import { getAllPublicProjects, DeveloperProject } from '@/lib/developerStore';
import { apiAgentToSample, SampleAgent } from '@/lib/agentsData';
import { useSaved } from '@/context/SavedContext';
import {
  CalcCorners as SharedCalcCorners,
  CalcUnit as SharedCalcUnit,
  CalcResult as SharedCalcResult,
  computePlotArea as computeSharedPlotArea,
  CALC_FIELDS as SHARED_CALC_FIELDS,
} from '@/lib/plotCalculator';
import { PlotMeasurementCalculator } from '@/components/PlotMeasurementCalculator';
import { StatusNotice } from '@/components/PolishedUI';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import { BrandedRefreshControl } from '@/components/BrandedRefreshControl';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  FadeOutUp,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  AGENT_CARD_SCROLL_STEP,
  AGENT_MARQUEE_SPEED_PX_PER_SECOND,
  getAgentMarqueeDurationMs,
} from '@/lib/agentCarouselPlayback';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import HomeCategoryBannerCarousel, { type HomeCategoryBannerSlide } from '@/components/HomeCategoryBannerCarousel';
import {
  repeatHomeBannerSlides,
  selectHomeBannerRecords,
  type HomeBannerCategory,
} from '@/lib/homeBannerSlides';

const HOME_REFRESH_INTERVAL_MS = 60_000;

// ─── Drawer types & data ──────────────────────────────────────────────────────

type DrawerRoute = '/explore' | '/(tabs)/post-ad' | '/(tabs)/saved' | '/(auth)/login' | '/settings/legal?section=about' | '/settings/legal?section=legal' | '/settings/privacy' | '/settings/contact';
type DrawerInfo  = { title: string; eyebrow: string; body: string };
type DrawerItem  = { label: string; detail: string; icon: keyof typeof Feather.glyphMap; route?: DrawerRoute; info?: DrawerInfo };

const drawerItems: DrawerItem[] = [
  { label: 'Home',              detail: 'Discover your next property',    icon: 'home' },
  { label: 'Add Property',      detail: 'List a property for buyers',     icon: 'plus-circle',  route: '/(tabs)/post-ad' },
  { label: 'Search Properties', detail: 'Find homes, plots and more',     icon: 'search',       route: '/explore' },
  { label: 'Favorites',         detail: 'Your saved properties',          icon: 'heart',        route: '/(tabs)/saved' },
  { label: 'Saved Searches',    detail: 'Keep your property searches close', icon: 'bookmark' },
];
const discoverItems: DrawerItem[] = [
  { label: 'OG Landmark News',  detail: 'Property market updates',               icon: 'trending-up', info: { eyebrow: 'FROM THE LANDMARK DESK',  title: 'OG Landmark News',  body: 'Keep up with property market updates, new opportunities and the stories shaping real estate across Pakistan.' } },
  { label: 'OG Landmark Blogs', detail: 'Ideas for better property decisions',   icon: 'edit-3',      info: { eyebrow: 'THE LANDMARK JOURNAL',     title: 'OG Landmark Blogs', body: 'Thoughtful guides for buyers, sellers and investors — from choosing the right area to making confident property decisions.' } },
];
const companyItems: DrawerItem[] = [
  { label: 'About Us',              detail: 'Our company, purpose and principles', icon: 'info', route: '/settings/legal?section=about' },
  { label: 'Contact Us',            detail: 'WhatsApp, phone and email support', icon: 'phone', route: '/settings/contact' },
  { label: 'Privacy Policy',        detail: 'How we handle your information', icon: 'shield', route: '/settings/privacy' },
  { label: 'Terms & Conditions',    detail: 'Read the platform terms', icon: 'file-text', route: '/settings/legal?section=legal' },
];

// ─── MenuDrawer ───────────────────────────────────────────────────────────────

function MenuDrawer({ open, onClose, onNavigate, onInfo }: { open: boolean; onClose: () => void; onNavigate: (route?: DrawerRoute) => void; onInfo: (info: DrawerInfo) => void }) {
  const colors = useColors();
  const { lang, setLang } = useLanguage();
  const { role: drawerRole } = useAuth();
  const drawerRouter = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const panelWidth = Math.min(width * 0.76, 310);
  const drawerProgress = useSharedValue(open ? 1 : 0);
  const drawerPanelMotion = useAnimatedStyle(() => ({
    transform: [{ translateX: (drawerProgress.value - 1) * panelWidth }],
  }), [panelWidth]);
  const drawerBackdropMotion = useAnimatedStyle(() => ({
    opacity: drawerProgress.value,
  }));
  const mounted = open;
  const [selectedInfo, setSelectedInfo] = useState<DrawerInfo | null>(null);

  useEffect(() => {
    drawerProgress.value = reduceMotion
      ? (open ? 1 : 0)
      : withSpring(open ? 1 : 0, { damping: 24, stiffness: 190, mass: 0.8 });
  }, [drawerProgress, open, reduceMotion]);

  useEffect(() => {
    if (!open) setSelectedInfo(null);
  }, [open]);

  return (
    <Modal visible={mounted} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.drawerRoot}>
        <Animated.View style={[StyleSheet.absoluteFill, s.drawerBackdrop, drawerBackdropMotion]}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.marketplaceDrawerScrim }]} />
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
        </Animated.View>
        <Animated.View style={[s.drawerPanel, { width: panelWidth, paddingBottom: insets.bottom, backgroundColor: colors.marketplaceCanvas, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy }, drawerPanelMotion]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.drawerScrollContent} keyboardShouldPersistTaps="handled">
            <LinearGradient
              colors={[colors.marketplaceDrawerHeroTop, colors.marketplaceDrawerHeroMid, colors.marketplaceDrawerHeroBottom]}
              locations={[0, 0.52, 1]}
              style={[s.drawerHero, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) + 16 }]}
              testID="home-drawer-gradient-hero"
            >
              <View style={s.drawerHeader}>
                <BrandMark inverse />
                <Pressable onPress={onClose} style={({ pressed }) => [s.drawerClose, { backgroundColor: colors.marketplaceDrawerHeroGlass, borderColor: colors.marketplaceDrawerHeroBorder, opacity: pressed ? 0.72 : 1 }]} accessibilityRole="button" accessibilityLabel="Close navigation menu" testID="home-drawer-close">
                  <Feather name="x" size={18} color={colors.marketplaceSurface} />
                </Pressable>
              </View>
              <Pressable onPress={() => onNavigate('/(auth)/login')} style={({ pressed }) => [s.drawerAccount, { backgroundColor: colors.marketplaceDrawerHeroGlass, borderColor: colors.marketplaceDrawerHeroBorder, opacity: pressed ? 0.78 : 1 }]} accessibilityRole="button" accessibilityLabel="Sign in to your account" testID="home-drawer-sign-in">
                <View style={[s.drawerAccountIcon, { backgroundColor: colors.marketplaceGold + '2B' }]}><Feather name="user" size={18} color={colors.marketplaceGold} /></View>
                <View style={s.drawerAccountCopy}><Text style={[s.drawerAccountTitle, { color: colors.marketplaceSurface }]}>Welcome to OG Landmark</Text><Text style={[s.drawerAccountDetail, { color: colors.marketplaceSurface }]}>Sign in to manage your properties</Text></View>
                <Feather name="arrow-up-right" size={16} color={colors.marketplaceGold} />
              </Pressable>
            </LinearGradient>
            <View style={s.drawerSectionHeading}><View style={[s.drawerSectionRule, { backgroundColor: colors.marketplaceGold }]} /><Text style={[s.drawerSectionLabel, { color: colors.marketplaceNavy }]}>EXPLORE</Text></View>
            <View style={s.drawerList}>
              {drawerItems.map((item, i) => (
                i === 0 ? (
                  <NavyGradientPressable key={item.label} onPress={() => onNavigate(item.route)} style={({ pressed }) => [s.drawerItem, { backgroundColor: colors.marketplaceNavy, borderColor: colors.marketplaceNavy, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.84 : 1 }]} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: true }} testID="home-drawer-selected-home">
                    <View style={[s.drawerItemIcon, { backgroundColor: colors.marketplaceDrawerHeroGlass }]}><Feather name={item.icon} size={18} color={colors.marketplaceGold} /></View>
                    <View style={s.drawerItemCopy}><Text style={[s.drawerItemLabel, { color: colors.marketplaceSurface }]}>{item.label}</Text><Text style={[s.drawerItemDetail, { color: colors.marketplaceSurface, opacity: 0.76 }]}>{item.detail}</Text></View>
                    <Feather name="chevron-right" size={17} color={colors.marketplaceGold} />
                  </NavyGradientPressable>
                ) : (
                  <Pressable key={item.label} onPress={() => item.info ? onInfo(item.info) : onNavigate(item.route)} style={({ pressed }) => [s.drawerItem, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.76 : 1 }]} accessibilityRole="button" accessibilityLabel={item.label} testID={`home-drawer-item-${item.label.toLowerCase().replaceAll(' ', '-')}`}>
                    <View style={[s.drawerItemIcon, { backgroundColor: colors.marketplaceLightBlue }]}><Feather name={item.icon} size={18} color={colors.marketplaceBlue} /></View>
                    <View style={s.drawerItemCopy}><Text style={[s.drawerItemLabel, { color: colors.marketplaceNavy }]}>{item.label}</Text><Text style={[s.drawerItemDetail, { color: colors.marketplaceMuted }]}>{item.detail}</Text></View>
                    <Feather name="chevron-right" size={16} color={colors.marketplaceMuted} />
                  </Pressable>
                )
              ))}
            </View>
            <View style={[s.drawerDivider, { backgroundColor: colors.marketplaceBorder }]} />
            <View style={s.drawerSectionHeading}><View style={[s.drawerSectionRule, { backgroundColor: colors.marketplaceGold }]} /><Text style={[s.drawerSectionLabel, { color: colors.marketplaceNavy }]}>DISCOVER</Text></View>
            <View style={s.drawerList}>
              {discoverItems.map((item) => (
                <Pressable key={item.label} onPress={() => { if (item.info) { setSelectedInfo(item.info); onInfo(item.info); } }} style={({ pressed }) => [s.drawerItem, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.76 : 1 }]} accessibilityRole="button" accessibilityLabel={item.label}>
                  <View style={[s.drawerItemIcon, { backgroundColor: colors.marketplaceLightBlue }]}><Feather name={item.icon} size={18} color={colors.marketplaceBlue} /></View>
                  <View style={s.drawerItemCopy}><Text style={[s.drawerItemLabel, { color: colors.marketplaceNavy }]}>{item.label}</Text><Text style={[s.drawerItemDetail, { color: colors.marketplaceMuted }]}>{item.detail}</Text></View>
                  <Feather name="chevron-right" size={16} color={colors.marketplaceMuted} />
                </Pressable>
              ))}
            </View>
            <View style={[s.drawerDivider, { backgroundColor: colors.marketplaceBorder }]} />
            <View style={s.drawerSectionHeading}><View style={[s.drawerSectionRule, { backgroundColor: colors.marketplaceGold }]} /><Text style={[s.drawerSectionLabel, { color: colors.marketplaceNavy }]}>COMPANY & SUPPORT</Text></View>
            <View style={s.drawerList}>
              {companyItems.map((item) => (
                <Pressable key={item.label} onPress={() => { if (item.route) onNavigate(item.route); else if (item.info) { setSelectedInfo(item.info); onInfo(item.info); } }} style={({ pressed }) => [s.drawerSupportItem, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.76 : 1 }]} accessibilityRole="button" accessibilityLabel={item.label}>
                  <View style={[s.drawerItemIcon, { backgroundColor: colors.marketplaceLightBlue }]}><Feather name={item.icon} size={18} color={colors.marketplaceBlue} /></View>
                  <View style={s.drawerItemCopy}><Text style={[s.drawerItemLabel, { color: colors.marketplaceNavy }]}>{item.label}</Text><Text style={[s.drawerItemDetail, { color: colors.marketplaceMuted }]}>{item.detail}</Text></View>
                  <Feather name="chevron-right" size={16} color={colors.marketplaceMuted} />
                </Pressable>
              ))}
            </View>
            {/* Admin Panel — only visible to admin role */}
            {drawerRole === 'admin' && (
              <>
                <View style={[s.drawerDivider, { backgroundColor: colors.marketplaceBorder }]} />
                <View style={s.drawerSectionHeading}><View style={[s.drawerSectionRule, { backgroundColor: colors.marketplaceGold }]} /><Text style={[s.drawerSectionLabel, { color: colors.marketplaceNavy }]}>ADMIN</Text></View>
                <View style={s.drawerList}>
                  {[
                    { label: 'Admin Dashboard', detail: 'Stats, approvals & overview', icon: 'shield' as const, route: '/admin/' },
                    { label: 'Property Management', detail: 'Approve, reject & feature listings', icon: 'home' as const, route: '/admin/properties' },
                    { label: 'User Management', detail: 'View & manage user accounts', icon: 'users' as const, route: '/admin/users' },
                    { label: 'App Settings', detail: 'Feature flags & push notifications', icon: 'settings' as const, route: '/admin/settings' },
                  ].map((item) => (
                    <Pressable
                      key={item.label}
                      onPress={() => { onClose(); drawerRouter.push(item.route as any); }}
                      style={({ pressed }) => [s.drawerItem, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.76 : 1 }]}
                      accessibilityRole="button"
                      accessibilityLabel={item.label}
                      testID={`home-drawer-admin-${item.label.toLowerCase().replaceAll(' ', '-')}`}
                    >
                      <View style={[s.drawerItemIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                        <Feather name={item.icon} size={18} color={colors.marketplaceBlue} />
                      </View>
                      <View style={s.drawerItemCopy}>
                        <Text style={[s.drawerItemLabel, { color: colors.marketplaceNavy }]}>{item.label}</Text>
                        <Text style={[s.drawerItemDetail, { color: colors.marketplaceMuted }]}>{item.detail}</Text>
                      </View>
                      <Feather name="chevron-right" size={16} color={colors.marketplaceMuted} />
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            <View style={[s.drawerDivider, { backgroundColor: colors.marketplaceBorder }]} />
            <View style={s.drawerSectionHeading}><View style={[s.drawerSectionRule, { backgroundColor: colors.marketplaceGold }]} /><Text style={[s.drawerSectionLabel, { color: colors.marketplaceNavy }]}>LANGUAGE / زبان</Text></View>
            <View style={s.drawerLangRow}>
              {(['en', 'ur'] as const).map((l) => (
                <NavyGradientPressable key={l} onPress={() => { void setLang(l); }} style={[s.drawerLangBtn, { backgroundColor: lang === l ? colors.marketplaceNavy : colors.marketplaceSurface, borderColor: lang === l ? colors.marketplaceNavy : colors.marketplaceBorder }]} accessibilityRole="button" accessibilityLabel={l === 'en' ? 'English' : 'Urdu'} accessibilityState={{ selected: lang === l }} testID={`home-drawer-language-${l}`}>
                <Text style={[s.drawerLangBtnText, { color: lang === l ? colors.marketplaceSurface : colors.marketplaceNavy }]}>{l === 'en' ? 'English' : 'اردو'}</Text>
                </NavyGradientPressable>
              ))}
            </View>
            <View style={s.drawerFooter}><BrandMark showName={false} size="hero" /><Text style={[s.drawerFooterText, { color: colors.mutedForeground }]}>Real estate with perspective</Text></View>
          </ScrollView>
          {selectedInfo && (
            <View style={[s.infoOverlay, { backgroundColor: popupScrimColor(colors) }]}>
              <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedInfo(null)} accessibilityLabel="Close information panel" />
              <PopupGlassSurface colors={colors} style={s.infoCard} radius={26} motion="sheet" showHandle>
                 <View style={s.infoCardTop}><NavyGradientSurface style={[s.infoCardIcon, { backgroundColor: colors.goldGlass }]}><Feather name="compass" size={20} color={colors.goldForeground} /></NavyGradientSurface><Pressable onPress={() => setSelectedInfo(null)} accessibilityLabel="Close information panel" style={glassControlStyle(colors, 'secondary')}><Feather name="x" size={20} color={colors.foreground} /></Pressable></View>
                <Text style={[s.infoEyebrow, { color: colors.primary }]}>{selectedInfo.eyebrow}</Text>
                <Text style={[s.infoTitle, { color: colors.foreground }]}>{selectedInfo.title}</Text>
                <Text style={[s.infoBody, { color: colors.mutedForeground }]}>{selectedInfo.body}</Text>
                <NavyGradientPressable onPress={() => setSelectedInfo(null)} style={[s.infoButton, glassControlStyle(colors, 'action')]}><Text style={[s.infoButtonText, { color: colors.actionForeground }]}>Got it</Text><Feather name="arrow-right" size={15} color={colors.actionForeground} /></NavyGradientPressable>
              </PopupGlassSurface>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

// ─── Home discovery shortcuts ────────────────────────────────────────────────
const HOME_DISCOVERY_CATEGORIES = [
  { key: 'houses', label: 'Houses', propertyType: 'House', category: undefined },
  { key: 'plots-land', label: 'Plots & Land', propertyType: 'Plot', category: undefined },
  { key: 'agriculture-land', label: 'Agriculture Land', propertyType: 'Agriculture Land', category: undefined },
  { key: 'commercial', label: 'Commercial', propertyType: 'Commercial', category: undefined },
  { key: 'projects', label: 'Projects', propertyType: undefined, category: 'Projects' },
  { key: 'industrial', label: 'Industrial', propertyType: 'Industrial', category: undefined },
] as const;

// ─── Static placeholder images ────────────────────────────────────────────────

// ─── Helper types ─────────────────────────────────────────────────────────────

type Colors = ReturnType<typeof useColors>;

// ─── Section Header ───────────────────────────────────────────────────────────

function SectionHeader({ title, onViewAll, colors }: { eyebrow: string; title: string; onViewAll?: () => void; colors: Colors }) {
  return (
    <View style={s.sectionHeader}>
      <View style={s.sectionHeaderContent}>
        <View style={[s.sectionAccent, { backgroundColor: colors.marketplaceGold }]} />
        <Text numberOfLines={2} style={[s.sectionTitle, { color: colors.marketplaceNavy }]}>{title}</Text>
      </View>
      {onViewAll && (
        <Pressable onPress={onViewAll} hitSlop={10} style={s.viewAllBtn}>
          <Text style={[s.viewAllText, { color: colors.marketplaceBlue }]}>View all</Text>
          <Feather name="arrow-right" size={13} color={colors.marketplaceBlue} />
        </Pressable>
      )}
    </View>
  );
}

// ─── Fullscreen video playback (Expo 57 expo-video) ───────────────────────────
function FullscreenVideo({
  source, muted, onPlayerReady, onBufferingChange, onPlayingChange, onError, onFinished, style,
}: {
  source: VideoSource;
  muted: boolean;
  onPlayerReady: (player: VideoPlayer) => void;
  onBufferingChange: (buffering: boolean) => void;
  onPlayingChange: (playing: boolean) => void;
  onError: () => void;
  onFinished: () => void;
  style: any;
}) {
  const player = useVideoPlayer(source, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = muted;
    videoPlayer.volume = 1;
    videoPlayer.play();
  });

  useEffect(() => {
    onPlayerReady(player);
    const statusSubscription = player.addListener('statusChange', ({ status }) => {
      onBufferingChange(status === 'loading');
      if (status === 'error') onError();
    });
    const playingSubscription = player.addListener('playingChange', ({ isPlaying }) => {
      onPlayingChange(isPlaying);
    });
    const completionSubscription = player.addListener('playToEnd', onFinished);
    return () => {
      statusSubscription.remove();
      playingSubscription.remove();
      completionSubscription.remove();
    };
  }, [onBufferingChange, onError, onFinished, onPlayerReady, onPlayingChange, player]);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  return <VideoView player={player} style={style} contentFit="contain" nativeControls={false} />;
}

// ─── Featured Property Card (large cinematic) ─────────────────────────────────

function FeaturedPropertyCard({ property, colors, onPress, onSave }: {
  property: Property; colors: Colors;
  onPress: () => void; onSave: () => void;
}) {
  const { isSaved } = useSaved();
  const saved        = isSaved(property.id);
  const images       = propertyImages(property);
  const [activeImage, setActiveImage] = useState(0);
  const imageSwipeResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      images.length > 1
      && Math.abs(gesture.dx) > 12
      && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) < 36) return;
      setActiveImage((current) => gesture.dx < 0
        ? (current + 1) % images.length
        : (current - 1 + images.length) % images.length);
      void Haptics.selectionAsync();
    },
    onPanResponderTerminationRequest: () => false,
  }), [images.length]);

  // ── Video tour state ───────────────────────────────────────────────────────
  const [videoVisible, setVideoVisible] = useState(false);
  const [isBuffering,  setIsBuffering]  = useState(true);
  const [isMutedV,     setIsMutedV]     = useState(false);
  const [isPlayingV,   setIsPlayingV]   = useState(false);
  const [hasError,     setHasError]     = useState(false);
  const videoPlayerRef = useRef<VideoPlayer | null>(null);

  const videoSource: { uri: string } | number | null =
    property.videoAsset != null ? property.videoAsset
    : property.videoUrl ? { uri: property.videoUrl }
    : null;
  const hasVideo = videoSource !== null;

  async function openVideoTour(e: any) {
    e.stopPropagation();
    if (!hasVideo) return;
    try { await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: false }); } catch {}
    setIsBuffering(true); setHasError(false); setIsPlayingV(true); setIsMutedV(false);
    setVideoVisible(true);
  }
  function closeVideo() {
    videoPlayerRef.current?.pause();
    if (videoPlayerRef.current) videoPlayerRef.current.currentTime = 0;
    setVideoVisible(false); setIsPlayingV(false);
  }
  function toggleMute() {
    const next = !isMutedV; setIsMutedV(next);
    if (videoPlayerRef.current) videoPlayerRef.current.muted = next;
  }
  function togglePlay() {
    if (isPlayingV) { videoPlayerRef.current?.pause(); }
    else            { videoPlayerRef.current?.play(); }
    setIsPlayingV(p => !p);
  }
  // ──────────────────────────────────────────────────────────────────────────

  const priceStr = formatPrice(property.price, property.status);

  const handleSave = (e: any) => {
    e.stopPropagation(); onSave();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <>
    <View
      style={[fp.card, { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy }]}
      {...imageSwipeResponder.panHandlers}
    >
      <View style={fp.imageFrame}>
        <AnimatedPressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`View ${property.title}`}
          scaleTo={0.985}
          style={StyleSheet.absoluteFill}
        >
          <NavyGradientSurface
            pointerEvents="none"
            style={[fp.image, { backgroundColor: colors.marketplaceNavy }]}
          />
          <ExpoImage
            source={toExpoImageSource(images[activeImage] ?? property.image)}
            style={fp.image}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          <LinearGradient
            colors={['transparent', colors.marketplacePhotoOverlay]}
            style={StyleSheet.absoluteFill}
          />
        </AnimatedPressable>

        <View style={fp.topRow} pointerEvents="box-none">
          <NavyGradientSurface style={[fp.badge, { backgroundColor: colors.marketplaceNavy + 'D1' }]}>
            <Text style={[fp.badgeText, { color: colors.marketplaceSurface }]}>{property.type.toUpperCase()}</Text>
          </NavyGradientSurface>
          <PropertyDemoBadge visible={property.isDemo === true} compact />
          <View style={{ flex: 1 }} />
          <Pressable
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove from favorites' : 'Save to favorites'}
            style={[fp.saveBtn, { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy }]}
          >
            <Feather name="heart" size={16} color={saved ? colors.marketplaceBlue : colors.marketplaceNavy} />
          </Pressable>
        </View>

        <Text style={[fp.price, { color: colors.marketplaceSurface, textShadowColor: colors.marketplaceHeroBottom }]}>{priceStr}</Text>
      </View>

      <View style={fp.info}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`View ${property.title}`}
          style={fp.detailsHit}
        >
          <Text style={[fp.title, { color: colors.marketplaceNavy }]} numberOfLines={1}>
            {property.title}
          </Text>
          <View style={fp.metaRow}>
            <Feather name="map-pin" size={12} color={colors.marketplaceMuted} />
            <Text style={[fp.meta, { color: colors.marketplaceMuted }]} numberOfLines={1}>
              {property.city}
            </Text>
          </View>
          <View style={fp.specRow}>
            <Feather name="maximize-2" size={12} color={colors.marketplaceNavy} />
            <Text style={[fp.spec, { color: colors.marketplaceNavy }]}>
              {property.area} {property.areaUnit}
            </Text>
            {property.bedrooms > 0 ? (
              <>
                <Feather name="home" size={12} color={colors.marketplaceNavy} />
                <Text style={[fp.spec, { color: colors.marketplaceNavy }]}>{property.bedrooms} bed</Text>
              </>
            ) : null}
            {property.bathrooms > 0 ? (
              <>
                <Feather name="droplet" size={12} color={colors.marketplaceNavy} />
                <Text style={[fp.spec, { color: colors.marketplaceNavy }]}>{property.bathrooms} bath</Text>
              </>
            ) : null}
          </View>
        </Pressable>

        <View style={fp.cardActionsRow}>
          <Pressable
            onPress={openVideoTour}
            disabled={!hasVideo}
            accessibilityRole="button"
            accessibilityLabel={hasVideo ? 'Play video tour' : 'Video tour unavailable'}
            style={({ pressed }) => [
              fp.videoTourBtn,
              { backgroundColor: colors.marketplaceLightBlue, opacity: !hasVideo ? 0.5 : pressed ? 0.78 : 1 },
            ]}
          >
            <Feather name="play" size={13} color={colors.marketplaceBlue} />
            <Text style={[fp.videoTourText, { color: colors.marketplaceBlue }]}>Video tour</Text>
          </Pressable>

          <NavyGradientPressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`View ${property.title}`}
            style={({ pressed }) => [fp.viewBtn, { backgroundColor: colors.marketplaceNavy, opacity: pressed ? 0.82 : 1 }]}
          >
            <Text style={[fp.viewBtnText, { color: colors.marketplaceSurface }]}>View</Text>
            <Feather name="arrow-up-right" size={13} color={colors.marketplaceSurface} />
          </NavyGradientPressable>
        </View>
      </View>
    </View>

    {/* ── Fullscreen Video Player Modal ── */}
    <Modal
      visible={videoVisible}
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={closeVideo}
    >
      <StatusBar hidden />
      <NavyGradientSurface style={fp.fsContainer}>

        {/* Close */}
            <Pressable style={[fp.fsClose, glassControlStyle(colors, 'secondary')]} onPress={closeVideo} hitSlop={14}>
          <View style={fp.fsCloseInner}><Feather name="x" size={20} color="#FFFDF7" /></View>
        </Pressable>

        {hasError ? (
          <View style={fp.fsError}>
            <Feather name="alert-circle" size={36} color={colors.splashWhite} />
            <Text style={fp.fsErrorText}>Video load nahi ho saka</Text>
            <NavyGradientPressable onPress={closeVideo} style={[fp.fsErrorBtn, glassControlStyle(colors, 'utility')]}>
              <Text style={fp.fsErrorBtnText}>Close</Text>
            </NavyGradientPressable>
          </View>
        ) : (
          <>
            <Pressable style={fp.fsVideoWrap} onPress={togglePlay}>
              <FullscreenVideo
                source={videoSource!}
                muted={isMutedV}
                onPlayerReady={(player) => { videoPlayerRef.current = player; }}
                onBufferingChange={setIsBuffering}
                onPlayingChange={setIsPlayingV}
                onError={() => setHasError(true)}
                onFinished={closeVideo}
                style={fp.fsVideo}
              />
              <VideoWatermark />
            </Pressable>

            {isBuffering && (
              <View style={fp.fsBuffer} pointerEvents="none">
                <ActivityIndicator size="large" color={colors.splashWhite} />
              </View>
            )}

            {!isPlayingV && !isBuffering && (
              <View style={fp.fsPauseIcon} pointerEvents="none">
                <Feather name="play" size={38} color="#FFFDF7" />
              </View>
            )}

            {/* Control bar */}
            <View style={fp.fsBar}>
          <Pressable onPress={toggleMute} style={[fp.fsMuteBtn, glassControlStyle(colors, 'secondary')]}>
                <Feather name={isMutedV ? 'volume-x' : 'volume-2'} size={18} color={colors.splashWhite} />
                <Text style={[fp.fsMuteLabel, { color: colors.splashWhite }]}>
                  {isMutedV ? 'Unmute' : 'Sound On'}
                </Text>
              </Pressable>
              <View style={fp.fsTitleWrap}>
                <Feather name="video" size={12} color={colors.splashWhite} />
                <Text style={fp.fsTitleText} numberOfLines={1}>{property.title}</Text>
              </View>
            </View>
          </>
        )}
      </NavyGradientSurface>
    </Modal>
    </>
  );
}

const fp = StyleSheet.create({
  // ── Card ──────────────────────────────────────────────────────────────────
  card:         { width: 204, borderRadius: 20, overflow: 'hidden', marginRight: 12, shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 7 }, elevation: 4 },
  imageFrame:   { height: 126, overflow: 'hidden', position: 'relative' },
  image:        { ...StyleSheet.absoluteFill },
  topRow:       { position: 'absolute', top: 9, left: 9, right: 9, flexDirection: 'row', alignItems: 'center', gap: 5 },
  badge:        { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  badgeText:    { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  saveBtn:      { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  price:        { position: 'absolute', left: 11, bottom: 8, fontFamily: 'Inter_700Bold', fontSize: 16, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 5 },
  info:         { paddingHorizontal: 11, paddingTop: 10, paddingBottom: 11 },
  detailsHit:   { minWidth: 0 },
  title:        { fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 17 },
  metaRow:      { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  meta:         { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 10 },
  specRow:      { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap', marginTop: 7, marginBottom: 8 },
  spec:         { fontFamily: 'Inter_500Medium', fontSize: 10, marginRight: 2 },
  cardActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  videoTourBtn: { flex: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 10, paddingHorizontal: 5 },
  videoTourText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  viewBtn:      { flex: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 6 },
  viewBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 10 },

  // ── Fullscreen player ─────────────────────────────────────────────────────
  fsContainer:  { flex: 1, backgroundColor: '#001F3F' },
  fsVideoWrap:  { ...StyleSheet.absoluteFill },
  fsVideo:      { flex: 1 },
  fsClose:      { position: 'absolute', top: 48, right: 16, zIndex: 30 },
  fsCloseInner: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0, 31, 63, 0.600)', borderWidth: 1.5, borderColor: 'rgba(255, 253, 247, 0.200)', alignItems: 'center', justifyContent: 'center' },
  fsBuffer:     { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 31, 63, 0.349)', zIndex: 10 },
  fsPauseIcon:  { position: 'absolute', alignSelf: 'center', top: '50%', marginTop: -30, width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(0, 31, 63, 0.502)', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  fsBar:        { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 32, paddingTop: 14, backgroundColor: 'rgba(0, 31, 63, 0.600)', zIndex: 20, gap: 12 },
  fsMuteBtn:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: brandColors.light.splashGold + '1F', borderWidth: 1.5, borderColor: brandColors.light.splashGold + '66', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  fsMuteLabel:  { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  fsTitleWrap:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'flex-end' },
  fsTitleText:  { color: '#FFFDF7', fontWeight: '600', fontSize: 12, flex: 1, textAlign: 'right', opacity: 0.85 },
  fsError:      { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  fsErrorText:  { color: brandColors.light.splashWhite, fontWeight: '700', fontSize: 15 },
  fsErrorBtn:   { marginTop: 8, paddingHorizontal: 24, paddingVertical: 10, backgroundColor: brandColors.light.splashGold, borderRadius: 10 },
  fsErrorBtnText:{ color: '#FFFDF7', fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});

// ─── Agent Card (premium) ─────────────────────────────────────────────────────

function AgentCarousel({ agents, colors, isVisible, onAgentPress }: { agents: SampleAgent[]; colors: Colors; isVisible: boolean; onAgentPress: (id: string) => void }) {
  const visibleAgents = agents.length
    ? agents
    : [];
  const cycleWidth = visibleAgents.length * AGENT_CARD_SCROLL_STEP;
  const fullDuration = getAgentMarqueeDurationMs(visibleAgents.length);
  const translateX = useSharedValue(0);
  const dragOriginRef = useRef(0);
  const dragPositionRef = useRef(0);
  const animationClockRef = useRef({
    startedAt: 0,
    fromX: 0,
    firstLegDuration: 0,
  });
  const marqueeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const getCurrentOffset = useCallback(() => {
    const { startedAt, fromX, firstLegDuration } = animationClockRef.current;
    if (!startedAt || fullDuration <= 0) return 0;
    const elapsed = Math.max(0, Date.now() - startedAt);
    if (elapsed < firstLegDuration) {
      return Math.max(
        -cycleWidth,
        fromX - (AGENT_MARQUEE_SPEED_PX_PER_SECOND * elapsed) / 1000,
      );
    }
    const loopElapsed = (elapsed - firstLegDuration) % fullDuration;
    return -(AGENT_MARQUEE_SPEED_PX_PER_SECOND * loopElapsed) / 1000;
  }, [cycleWidth, fullDuration]);

  const startMarquee = useCallback((fromX: number) => {
    cancelAnimation(translateX);
    if (!isVisible || visibleAgents.length < 2) {
      translateX.value = 0;
      animationClockRef.current.startedAt = 0;
      return;
    }

    const remainingDistance = Math.max(0, cycleWidth + fromX);
    const duration = Math.max(
      1,
      Math.round((remainingDistance / AGENT_MARQUEE_SPEED_PX_PER_SECOND) * 1000),
    );
    animationClockRef.current = {
      startedAt: Date.now(),
      fromX,
      firstLegDuration: duration,
    };
    translateX.value = withTiming(
      -cycleWidth,
      {
        duration,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.Never,
      },
      (finished) => {
        if (!finished) return;
        translateX.value = 0;
        translateX.value = withRepeat(
          withTiming(-cycleWidth, {
            duration: fullDuration,
            easing: Easing.linear,
            reduceMotion: ReduceMotion.Never,
          }),
          -1,
          false,
          undefined,
          ReduceMotion.Never,
        );
      },
    );
  }, [cycleWidth, fullDuration, isVisible, translateX, visibleAgents.length]);

  useEffect(() => {
    translateX.value = 0;
    if (!isVisible || visibleAgents.length < 2) return undefined;
    startMarquee(0);
    return () => cancelAnimation(translateX);
  }, [isVisible, startMarquee, translateX, visibleAgents.length]);

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) =>
      Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderGrant: () => {
      cancelAnimation(translateX);
      dragOriginRef.current = getCurrentOffset();
      dragPositionRef.current = dragOriginRef.current;
    },
    onPanResponderMove: (_event, gesture) => {
      const nextOffset = Math.max(
        -cycleWidth,
        Math.min(0, dragOriginRef.current + gesture.dx),
      );
      dragPositionRef.current = nextOffset;
      translateX.value = nextOffset;
    },
    onPanResponderRelease: () => startMarquee(dragPositionRef.current),
    onPanResponderTerminate: () => startMarquee(dragPositionRef.current),
  }), [cycleWidth, getCurrentOffset, startMarquee, translateX]);
  const renderedAgents = visibleAgents.length > 1
    ? [...visibleAgents, ...visibleAgents]
    : visibleAgents;

  return (
    <View style={s.agentCarouselViewport} {...panResponder.panHandlers}>
      <Animated.View style={[s.agentTrack, marqueeStyle]}>
        {renderedAgents.map((agent, index) => {
          const isDuplicate = index >= visibleAgents.length;
          return (
            <AgentCard
              key={`${agent.id}-${index}`}
              agent={agent}
              colors={colors}
              isDuplicate={isDuplicate}
              onPress={() => onAgentPress(agent.id)}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}

function AgentCard({ agent, colors, isDuplicate = false, onPress }: { agent: SampleAgent; colors: Colors; isDuplicate?: boolean; onPress: () => void }) {
  const phone = (agent.profilePhone || agent.phone || '').replace(/[^\d+]/g, '');
  const whatsappPhone = phone.replace(/\D/g, '');
  const openCall = () => {
    if (phone) void Linking.openURL(`tel:${phone}`).catch(() => undefined);
  };
  const openChat = () => {
    if (whatsappPhone) void Linking.openURL(`https://wa.me/${whatsappPhone}`).catch(() => undefined);
  };

  return (
    <View
      style={[ac.card, { backgroundColor: 'transparent' }]}
      accessibilityElementsHidden={isDuplicate}
      importantForAccessibility={isDuplicate ? 'no-hide-descendants' : 'auto'}
    >
      <View style={[ac.avatarWrap, { borderColor: colors.marketplaceGold }]}>
        {agent.profileImage ? (
          <Image source={agent.profileImage} style={ac.avatarImage} resizeMode="cover" />
        ) : (
          <NavyGradientSurface style={ac.avatar}>
            <Text style={[ac.initials, { color: colors.marketplaceSurface }]}>{agent.initials}</Text>
          </NavyGradientSurface>
        )}
        {agent.verified && (
          <View style={[ac.verifiedBadge, { backgroundColor: colors.marketplaceGold }]}>
            <Feather name="check" size={11} color={colors.marketplaceNavy} />
          </View>
        )}
      </View>

      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`View ${agent.displayName}`} style={ac.profile}>
        <Text style={[ac.name, { color: colors.marketplaceNavy }]} numberOfLines={1}>{agent.displayName}</Text>
        <Text style={[ac.agency, { color: colors.marketplaceMuted }]} numberOfLines={1}>{agent.agency}</Text>
        <View style={ac.ratingRow}>
          {agent.rating > 0 ? <FontAwesome name="star" size={11} color={colors.marketplaceGold} /> : null}
          <Text style={[ac.ratingValue, { color: colors.marketplaceNavy }]}>
            {agent.rating > 0 ? agent.rating.toFixed(1) : 'Profile'}
          </Text>
          {agent.listings > 0 ? (
            <Text style={[ac.reviewCount, { color: colors.marketplaceMuted }]}>· {agent.listings} listings</Text>
          ) : null}
        </View>
      </Pressable>

      <View style={ac.actionRow}>
        <Pressable onPress={openCall} disabled={!phone} accessibilityRole="button" accessibilityLabel={`Call ${agent.displayName}`} style={[ac.actionButton, { backgroundColor: colors.marketplaceLightBlue, opacity: phone ? 1 : 0.5 }]}>
          <Feather name="phone" size={13} color={colors.marketplaceBlue} />
          <Text style={[ac.actionText, { color: colors.marketplaceBlue }]}>Call</Text>
        </Pressable>
        <NavyGradientPressable onPress={openChat} disabled={!whatsappPhone} accessibilityRole="button" accessibilityLabel={`Chat with ${agent.displayName}`} style={[ac.actionButton, { backgroundColor: colors.marketplaceNavy, opacity: whatsappPhone ? 1 : 0.5 }]}>
          <Feather name="message-circle" size={13} color={colors.marketplaceSurface} />
          <Text style={[ac.actionText, { color: colors.marketplaceSurface }]}>Chat</Text>
        </NavyGradientPressable>
      </View>
    </View>
  );
}

const ac = StyleSheet.create({
  card: { width: 174, minHeight: 206, marginRight: 12, borderRadius: 20, padding: 12, alignItems: 'center' },
  avatarWrap: { width: 68, height: 68, borderWidth: 2, borderRadius: 34, padding: 3, marginBottom: 8, position: 'relative' },
  avatarImage: { width: '100%', height: '100%', borderRadius: 30 },
  avatar: { flex: 1, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: 'Inter_700Bold', fontSize: 21 },
  verifiedBadge: { position: 'absolute', right: -2, bottom: -1, width: 21, height: 21, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  profile: { width: '100%', alignItems: 'center', flex: 1, minHeight: 59 },
  name: { fontFamily: 'Inter_700Bold', fontSize: 12, marginBottom: 2 },
  agency: { fontFamily: 'Inter_400Regular', fontSize: 9, marginBottom: 5 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingValue: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  reviewCount: { fontFamily: 'Inter_500Medium', fontSize: 9 },
  actionRow: { width: '100%', flexDirection: 'row', gap: 7, marginTop: 8 },
  actionButton: { flex: 1, minHeight: 32, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  actionText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
});

// ─── Project Showcase Card ────────────────────────────────────────────────────

function ProjectComingSoonCard({ colors }: { colors: Colors }) {
  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel="OG Landmark projects are coming soon"
      testID="home-projects-coming-soon"
      style={pcs.card}
    >
      <LinearGradient
        colors={[colors.splashNavy, colors.action, colors.splashNavy]}
        locations={[0, 0.58, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={[pcs.goldGlow, { backgroundColor: `${colors.splashWhite}20` }]} />
      <View pointerEvents="none" style={[pcs.tealGlow, { backgroundColor: `${colors.splashWhite}18` }]} />
      <BrandMark inverse size="default" />
      <View style={pcs.message}>
        <View style={[pcs.iconWrap, { borderColor: `${colors.splashWhite}70`, backgroundColor: `${colors.splashWhite}18` }]}>
          <Feather name="layers" size={22} color={colors.splashWhite} />
        </View>
        <Text style={[pcs.eyebrow, { color: colors.splashWhite }]}>OG LANDMARK PROJECTS</Text>
        <Text style={[pcs.title, { color: colors.splashWhite }]}>Coming soon</Text>
        <Text style={[pcs.description, { color: colors.splashMuted }]}>
          New developments are being prepared. Approved projects will appear here soon.
        </Text>
      </View>
      <View style={[pcs.footer, { borderTopColor: colors.actionGlassBorder }]}>
        <View style={[pcs.footerDot, { backgroundColor: colors.splashWhite }]} />
        <Text style={[pcs.footerText, { color: colors.splashWhite }]}>A better way to discover property</Text>
      </View>
    </View>
  );
}

const pcs = StyleSheet.create({
  card: {
    width: 320,
    minHeight: 252,
    marginRight: 14,
    padding: 17,
    paddingBottom: 20,
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderRadius: 22,
  },
  goldGlow: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    top: 42,
    right: -62,
  },
  tealGlow: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    bottom: 20,
    left: -66,
  },
  message: { gap: 8 },
  iconWrap: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: 4,
  },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.25 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 25, letterSpacing: -0.4 },
  description: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  footerDot: { width: 6, height: 6, borderRadius: 3 },
  footerText: { flex: 1, flexShrink: 1, fontFamily: 'Inter_500Medium', fontSize: 9, lineHeight: 14, letterSpacing: 0.15 },
});

// ─── Dev Project Card ──────────────────────────────────────────────────────────

function DevProjectCard({ project, colors, onPress }: { project: DeveloperProject; colors: Colors; onPress: () => void }) {
  return (
    <View style={[dpc.card, { shadowColor: colors.marketplaceNavy }]}>
      {project.coverImageUri ? (
        <Image source={{ uri: project.coverImageUri }} style={dpc.image} resizeMode="cover" />
      ) : (
        <View style={[dpc.imagePlaceholder, { backgroundColor: colors.marketplaceLightBlue }]}>
          <Feather name="layers" size={28} color={colors.marketplaceBlue} />
        </View>
      )}
      <LinearGradient colors={['transparent', colors.marketplaceHeroBottom]} locations={[0.25, 1]} style={dpc.gradient} />
      <View style={dpc.badgeRow}>
        <NavyGradientSurface style={[dpc.statusBadge, { backgroundColor: colors.marketplaceNavy }]}>
          <Text style={[dpc.statusText, { color: colors.marketplaceSurface }]}>{project.developmentStatus || project.status}</Text>
        </NavyGradientSurface>
        {project.expectedCompletion ? (
          <View style={[dpc.completionBadge, { backgroundColor: `${colors.marketplaceSurface}47` }]}>
            <Text style={[dpc.completionText, { color: colors.marketplaceSurface }]}>Possession {project.expectedCompletion}</Text>
          </View>
        ) : null}
      </View>
      <View style={dpc.info}>
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`View ${project.name}`} style={dpc.infoText}>
          <Text style={[dpc.type, { color: colors.marketplaceGold }]}>{project.type}</Text>
          <Text style={[dpc.name, { color: colors.marketplaceSurface }]}>{project.name}</Text>
          <Text style={[dpc.type, { color: colors.marketplaceSurface }]}>{project.area ? `${project.area}, ` : ''}{project.city}</Text>
          {project.tagline || project.shortDescription ? (
            <Text style={[dpc.tagline, { color: `${colors.marketplaceSurface}D9` }]} numberOfLines={2}>
              {project.tagline || project.shortDescription}
            </Text>
          ) : null}
        </Pressable>
        <View style={dpc.metaRow}>
          {project.paymentPlanAvailable ? (
            <View style={[dpc.planBadge, { backgroundColor: colors.marketplaceGold }]}>
              <Feather name="calendar" size={10} color={colors.marketplaceGoldForeground} />
              <Text style={[dpc.planText, { color: colors.marketplaceGoldForeground }]}>Payment plan</Text>
            </View>
          ) : null}
          {project.availableUnits > 0 ? (
            <Text style={[dpc.availability, { color: colors.marketplaceSurface }]}>
              {project.availableUnits} available
            </Text>
          ) : null}
        </View>
        <View style={dpc.footer}>
          <View style={dpc.priceWrap}>
            <Text style={[dpc.priceLabel, { color: `${colors.marketplaceSurface}C9` }]}>Starting price</Text>
            <Text style={[dpc.price, { color: colors.marketplaceGold }]}>{project.startingPrice > 0 ? formatPrice(project.startingPrice, 'For Sale') : 'Contact for price'}</Text>
          </View>
          <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Explore ${project.name}`} style={[dpc.exploreButton, { backgroundColor: colors.marketplaceSurface }]}>
            <Text style={[dpc.exploreText, { color: colors.marketplaceNavy }]}>Explore</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const dpc = StyleSheet.create({
  card:             { width: 320, minHeight: 272, borderRadius: 22, overflow: 'hidden', marginRight: 14, position: 'relative', paddingHorizontal: 14, paddingTop: 66, paddingBottom: 14, justifyContent: 'flex-end', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  image:            { ...StyleSheet.absoluteFill },
  imagePlaceholder: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  gradient:         { ...StyleSheet.absoluteFill },
  badgeRow:         { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  statusBadge:      { maxWidth: '56%', flexShrink: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6 },
  statusText:       { fontFamily: 'Inter_700Bold', fontSize: 9 },
  completionBadge:  { maxWidth: '40%', flexShrink: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6 },
  completionText:   { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  info:             { zIndex: 1 },
  infoText:         { marginBottom: 10 },
  name:             { fontFamily: 'Inter_700Bold', fontSize: 16, lineHeight: 20, marginBottom: 3 },
  type:             { fontFamily: 'Inter_600SemiBold', fontSize: 10, lineHeight: 14, marginBottom: 4 },
  tagline:          { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14, marginTop: 2 },
  metaRow:          { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 22, marginBottom: 8 },
  planBadge:        { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4 },
  planText:         { fontFamily: 'Inter_700Bold', fontSize: 8 },
  availability:     { fontFamily: 'Inter_500Medium', fontSize: 9 },
  footer:           { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  priceWrap:        { flex: 1 },
  priceLabel:       { fontFamily: 'Inter_500Medium', fontSize: 9, marginBottom: 2 },
  price:            { fontFamily: 'Inter_700Bold', fontSize: 15 },
  exploreButton:    { minWidth: 72, minHeight: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  exploreText:      { fontFamily: 'Inter_700Bold', fontSize: 11 },
});

// ─── Recommended For You ───────────────────────────────────────────────────────

function RecommendedCard({ property, colors, onPress }: { property: Property; colors: Colors; onPress: () => void }) {
  const { isSaved, toggleSaved } = useSaved();
  const saved = isSaved(property.id);

  return (
    <View style={[rc.card, { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy }]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`View ${property.title}`} style={rc.imageWrap}>
        <Image source={property.image} style={rc.image} resizeMode="cover" />
        <View style={[rc.matchChip, { backgroundColor: colors.marketplaceGold }]}>
          <Text style={[rc.matchText, { color: colors.marketplaceGoldForeground }]} numberOfLines={1}>{property.type}</Text>
        </View>
        <PropertyDemoBadge visible={property.isDemo === true} compact style={rc.demoBadge} />
      </Pressable>

      <View style={rc.body}>
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`View ${property.title}`} style={rc.detailsHit}>
          <Text style={[rc.title, { color: colors.marketplaceNavy }]} numberOfLines={2}>{property.title}</Text>
          <Text style={[rc.meta, { color: colors.marketplaceMuted }]} numberOfLines={1}>{property.city}</Text>
          <Text style={[rc.spec, { color: colors.marketplaceMuted }]} numberOfLines={1}>
            {property.type}
            {property.bedrooms > 0 ? ` · ${property.bedrooms} bed` : ''}
            {property.bathrooms > 0 ? ` · ${property.bathrooms} bath` : ''}
          </Text>
          <Text style={[rc.price, { color: colors.marketplaceBlue }]}>{formatPrice(property.price, property.status)}</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => { toggleSaved(property.id); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
        accessibilityRole="button"
        accessibilityLabel={saved ? 'Remove from favorites' : 'Save to favorites'}
        style={[rc.saveBtn, { backgroundColor: colors.marketplaceSurface }]}
      >
        <Feather name="heart" size={14} color={saved ? colors.marketplaceBlue : colors.marketplaceNavy} />
      </Pressable>
    </View>
  );
}

const rc = StyleSheet.create({
  card:         { width: '100%', minHeight: 104, flexDirection: 'row', gap: 10, padding: 8, borderRadius: 18, overflow: 'hidden', shadowOpacity: 0.11, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  imageWrap:    { width: 92, height: 88, borderRadius: 14, overflow: 'hidden', flexShrink: 0, position: 'relative' },
  image:        { ...StyleSheet.absoluteFill },
  saveBtn:      { position: 'absolute', top: 11, right: 11, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  matchChip:    { position: 'absolute', top: 6, left: 6, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4, maxWidth: '88%' },
  demoBadge:    { position: 'absolute', top: 38, left: 8 },
  matchText:    { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.25 },
  body:         { flex: 1, minWidth: 0, paddingVertical: 2, paddingRight: 26 },
  detailsHit:   { flex: 1 },
  price:        { fontFamily: 'Inter_700Bold', fontSize: 14, marginTop: 'auto' },
  title:        { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 15, marginBottom: 2 },
  meta:         { fontFamily: 'Inter_400Regular', fontSize: 10, marginBottom: 3 },
  spec:         { fontFamily: 'Inter_400Regular', fontSize: 9 },
});

function formatLatestTime(createdAt?: string): string {
  const timestamp = Date.parse(createdAt || '');
  if (!Number.isFinite(timestamp)) return 'Recently';
  const minutes = Math.floor(Math.max(0, Date.now() - timestamp) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function HomeLatestCard({ property, colors, onPress }: { property: Property; colors: Colors; onPress: () => void }) {
  const image = propertyImages(property)[0] ?? property.image;
  const place = property.location?.locality || property.city;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${property.title}. ${formatPrice(property.price, property.status)}. ${property.type}, ${place}. Open property details.`}
      testID={`home-latest-card-${property.id}`}
      style={[hl.card, { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy }]}
    >
      <View style={hl.imageWrap}>
        <ExpoImage
          source={toExpoImageSource(image)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
        <NavyGradientSurface style={[hl.ageBadge, { backgroundColor: colors.marketplaceNavy }]}>
          <Text style={[hl.ageText, { color: colors.marketplaceSurface }]} numberOfLines={1}>
            {formatLatestTime(property.createdAt)}
          </Text>
        </NavyGradientSurface>
      </View>
      <View style={hl.body}>
        <Text style={[hl.price, { color: colors.marketplaceNavy }]} numberOfLines={1}>
          {formatPrice(property.price, property.status)}
        </Text>
        <Text style={[hl.meta, { color: colors.marketplaceMuted }]} numberOfLines={2}>
          {property.type}{place ? ` · ${place}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

const hl = StyleSheet.create({
  card: { width: '48%', borderRadius: 18, overflow: 'hidden', shadowOpacity: 0.1, shadowRadius: 13, shadowOffset: { width: 0, height: 7 }, elevation: 3 },
  imageWrap: { height: 108, overflow: 'hidden', position: 'relative' },
  ageBadge: { position: 'absolute', top: 8, left: 8, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  ageText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  body: { minHeight: 76, paddingHorizontal: 11, paddingTop: 9, paddingBottom: 11, gap: 4 },
  price: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  meta: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15 },
});

// ─── Agricultural & Commercial Card ──────────────────────────────────────────

function AgriCommCard({ property, colors, isAgri, onPress }: {
  property: Property; colors: Colors; isAgri: boolean; onPress: () => void;
}) {
  const accentColor = isAgri ? colors.teal : colors.action;
  return (
    <Pressable
      onPress={onPress}
    >
      <View style={[acp.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Image source={property.image} style={acp.image} resizeMode="cover" />
        <LinearGradient colors={['#001F3F00', '#001F3FCC']} style={acp.gradient} />
        <View style={[acp.typeBadge, { backgroundColor: accentColor + 'cc' }]}>
          <Text style={acp.typeBadgeText}>{isAgri ? 'AGRI LAND' : 'COMMERCIAL'}</Text>
        </View>
        <PropertyDemoBadge visible={property.isDemo === true} compact style={acp.demoBadge} />
        <View style={acp.info}>
          <Text style={acp.price}>{formatPrice(property.price, property.status)}</Text>
          <Text style={acp.title} numberOfLines={1}>{property.title}</Text>
          <View style={acp.metaRow}>
            <Feather name="map-pin" size={9} color="#FFFDF7AA" />
            <Text style={acp.meta}>{property.city}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const acp = StyleSheet.create({
  card:        { width: 200, height: 200, borderRadius: 18, overflow: 'hidden', marginRight: 14 },
  image:       { ...StyleSheet.absoluteFill },
  gradient:    { ...StyleSheet.absoluteFill },
  typeBadge:   { position: 'absolute', top: 12, left: 12, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4 },
  demoBadge:   { position: 'absolute', top: 12, right: 12 },
  typeBadgeText:{ fontFamily: 'Inter_700Bold', fontSize: 8, color: '#FFFDF7', letterSpacing: 0.6 },
  info:        { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14 },
  price:       { fontFamily: 'Inter_700Bold', fontSize: 14, color: '#FFFDF7', marginBottom: 3 },
  title:       { fontFamily: 'Inter_500Medium', fontSize: 11, color: '#FFFDF7EE', marginBottom: 5 },
  metaRow:     { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta:        { fontFamily: 'Inter_400Regular', fontSize: 9, color: '#FFFDF7AA' },
});

// ─── Plot Area Calculator ─────────────────────────────────────────────────────

function CalcResultCell({ label, value, accent, colors }: { label: string; value: string; accent?: boolean; colors: Colors }) {
  return (
    <View style={[cc.cell, { backgroundColor: colors.card, borderColor: accent ? colors.primary + '55' : colors.border }]}>
      <Text style={[cc.cellVal, { color: accent ? colors.primary : colors.foreground }]}>{value}</Text>
      <Text style={[cc.cellLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function PlotCalculator({ colors }: { colors: Colors }) {
  return <PlotMeasurementCalculator colors={colors} compact />;

  const [open,    setOpen]    = useState(false);
  const [corners, setCorners] = useState<SharedCalcCorners>(4);
  const [unit,    setUnit]    = useState<SharedCalcUnit>('ft');
  const [inputs,  setInputs]  = useState<Record<string, string>>({});
  const [result,  setResult]  = useState<SharedCalcResult | null>(null);
  const [error,   setError]   = useState('');
  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (!next) { setResult(null); setError(''); }
  };

  const panelStyle = { overflow: 'hidden' as const };

  // Auto-calculate whenever any input, corner count, or unit changes
  useEffect(() => {
    const hasAnyInput = Object.values(inputs).some(value => value.trim() !== '');
    if (!hasAnyInput) { setResult(null); setError(''); return; }
    const res = computeSharedPlotArea(corners, inputs, unit);
    if (typeof res === 'string') { setError(res); setResult(null); }
    else {
      setResult(res); setError('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [inputs, corners, unit]);

  const setField = (key: string, val: string) => setInputs(p => ({ ...p, [key]: val }));
  const switchCorners = (n: SharedCalcCorners) => { setCorners(n); setInputs({}); };
  const reset = () => { setInputs({}); };

  const fields = SHARED_CALC_FIELDS[corners];

  return (
    <View style={[cc.wrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Header toggle */}
      <Pressable onPress={toggleOpen} style={({ pressed }) => [cc.header, glassControlStyle(colors, 'secondary'), { opacity: pressed ? 0.8 : 1 }]}>
        <NavyGradientSurface style={[cc.headerIcon, { backgroundColor: colors.action + '18' }]}>
          <Feather name="grid" size={16} color={colors.action} />
        </NavyGradientSurface>
        <View style={{ flex: 1 }}>
          <Text style={[cc.headerTitle, { color: colors.foreground }]}>Plot Area Calculator</Text>
          <Text style={[cc.headerSub,   { color: colors.mutedForeground }]}>3 · 4 · 5 · 6 · 7 corners — surface measurements only</Text>
        </View>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colors.action} />
      </Pressable>

      {/* Expandable body */}
      <View style={panelStyle}>
        <View style={[cc.body, { borderTopColor: colors.border }]}>

          {/* Corner + Unit selectors */}
          <View style={cc.selRow}>
            <View style={{ flex: 1 }}>
              <Text style={[cc.selLabel, { color: colors.mutedForeground }]}>Corners</Text>
              <View style={[cc.seg, { backgroundColor: colors.secondary }]}>
                {([3, 4, 5, 6, 7] as SharedCalcCorners[]).map(n => (
                  <Pressable key={n} onPress={() => switchCorners(n)}
                style={[cc.segItem, glassControlStyle(colors, n === corners ? 'selected' : 'secondary')]}>
                    <Text style={[cc.segText, { color: n === corners ? colors.selectionForeground : colors.mutedForeground }]}>{n}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[cc.selLabel, { color: colors.mutedForeground }]}>Input unit</Text>
              <View style={[cc.seg, { backgroundColor: colors.secondary }]}>
                {(['ft', 'in', 'm'] as SharedCalcUnit[]).map(u => (
                  <Pressable key={u} onPress={() => { setUnit(u); setResult(null); }}
                style={[cc.segItem, glassControlStyle(colors, u === unit ? 'selected' : 'secondary')]}>
                    <Text style={[cc.segText, { color: u === unit ? colors.selectionForeground : colors.mutedForeground }]}>
                      {u === 'ft' ? 'Feet' : u === 'in' ? 'Inches' : 'Meters'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {/* Diagram hint */}
          <View style={[cc.hint, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <Feather name="info" size={11} color={colors.mutedForeground} />
            <Text style={[cc.hintText, { color: colors.mutedForeground }]}>
              {corners === 3
                ? 'Triangle: enter all 3 boundary sides.'
                : corners === 4
                  ? '4 corners: enter 4 boundary sides + surface diagonal AC.'
                  : corners === 5
                    ? '5 corners: enter 5 boundary sides + surface diagonals AC and AD.'
                    : corners === 6
                      ? '6 corners: enter 6 boundary sides + surface diagonals AC, AD and AE.'
                      : '7 corners: enter 7 boundary sides + surface diagonals AC, AD, AE and AF.'}
              {' Surface measurements only — height/depth is not used.'}
            </Text>
          </View>

          {/* Input grid */}
          <View style={cc.grid}>
            {fields.map(f => (
              <View key={f.key} style={cc.fieldBox}>
                <View style={cc.fieldLabelRow}>
                  <Text style={[cc.fieldLabel, { color: colors.foreground }]}>{f.label}</Text>
                  <Text style={[cc.fieldHint,  { color: colors.mutedForeground }]}>{f.hint}</Text>
                </View>
                <TextInput
                  value={inputs[f.key] ?? ''}
                  onChangeText={v => setField(f.key, v)}
                  keyboardType="decimal-pad"
                  placeholder={`0.00 ${unit}`}
                  placeholderTextColor={colors.mutedForeground + '66'}
                  style={[cc.input, {
                    backgroundColor: colors.background,
                    borderColor: inputs[f.key] ? colors.action + '66' : colors.border,
                    color: colors.foreground,
                  }]}
                />
              </View>
            ))}
          </View>

          {/* Error */}
          {!!error && (
            <View style={cc.errorRow}>
              <Feather name="alert-circle" size={12} color="#001F3F" />
              <Text style={cc.errorText}>{error}</Text>
            </View>
          )}

          {/* Reset */}
          <Pressable onPress={reset}
            style={({ pressed }) => [cc.resetBtn, { ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.72 : 1 }]}>
            <Feather name="refresh-ccw" size={13} color={colors.mutedForeground} />
            <Text style={[cc.resetText, { color: colors.mutedForeground }]}>Clear all fields</Text>
          </Pressable>

          {/* Results */}
          {result && (
            <View style={[cc.results, { backgroundColor: colors.secondary, borderColor: colors.primary + '44' }]}>
              <View style={cc.resultHeader}>
                <Feather name="check-circle" size={14} color={colors.primary} />
                <Text style={[cc.resultTitle, { color: colors.primary }]}>AREA RESULT</Text>
              </View>
              <View style={cc.resultGrid}>
                <CalcResultCell label="Square Feet"  value={result!.sqft.toLocaleString('en', { maximumFractionDigits: 2 })} accent colors={colors} />
                <CalcResultCell label="Marla"        value={result!.marla.toFixed(3)} colors={colors} />
                <CalcResultCell label="Kanal"        value={result!.kanal.toFixed(3)} colors={colors} />
                <CalcResultCell label="Acre"         value={result!.acre.toFixed(4)}  colors={colors} />
                <CalcResultCell label="Square Meter" value={result!.sqm.toFixed(2)} colors={colors} />
              </View>
              <Text style={[cc.resultNote, { color: colors.mutedForeground }]}>
                1 Marla = 272.25 sq ft · 1 Kanal = 20 Marla · 1 Acre = 8 Kanal
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const cc = StyleSheet.create({
  wrapper:      { marginHorizontal: 18, marginBottom: 14, borderRadius: 20, overflow: 'hidden' },
  header:       { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  headerIcon:   { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerTitle:  { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  headerSub:    { fontFamily: 'Inter_400Regular',  fontSize: 10, marginTop: 2 },
  body:         { borderTopWidth: 1, padding: 16, gap: 14 },
  selRow:       { flexDirection: 'row', gap: 12 },
  selLabel:     { fontFamily: 'Inter_500Medium', fontSize: 10, marginBottom: 6 },
  seg:          { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segItem:      { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  segText:      { fontFamily: 'Inter_700Bold', fontSize: 11 },
  hint:         { flexDirection: 'row', alignItems: 'flex-start', gap: 7, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  hintText:     { fontFamily: 'Inter_400Regular', fontSize: 10, flex: 1, lineHeight: 15 },
  grid:         { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fieldBox:     { width: '47.5%' },
  fieldLabelRow:{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 5 },
  fieldLabel:   { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  fieldHint:    { fontFamily: 'Inter_400Regular',  fontSize: 9 },
  input:        { borderWidth: 1, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 11, fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  errorRow:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  errorText:    { fontFamily: 'Inter_400Regular', fontSize: 11, color: '#001F3F', flex: 1 },
  resetBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderRadius: 12, paddingVertical: 11 },
  resetText:    { fontFamily: 'Inter_500Medium', fontSize: 12 },
  results:      { borderRadius: 16, padding: 14, gap: 12 },
  resultHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  resultTitle:  { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 1.5 },
  resultGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell:         { width: '47.5%', borderRadius: 13, padding: 13, alignItems: 'center' },
  cellVal:      { fontFamily: 'Inter_700Bold', fontSize: 20, marginBottom: 3 },
  cellLabel:    { fontFamily: 'Inter_500Medium', fontSize: 9, letterSpacing: 0.5 },
  resultNote:   { fontFamily: 'Inter_400Regular', fontSize: 9, textAlign: 'center', lineHeight: 13 },
});

// ─── Home Screen ──────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const baseColors = useColors();
  const router     = useRouter();
  const navigation = useNavigation();
  const insets     = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const tabBarScrollHandler = useTabBarScrollHandler();
  const [locationPermission, requestLocationPermission] = Location.useForegroundPermissions();
  const { hiddenDemoPropertyIds } = useDemoPropertyVisibility();
  const { toggleSaved } = useSaved();

  // Scroll-to-top when user taps the Home tab icon while already on this screen
  const mainScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    const unsub = navigation.addListener('tabPress' as any, () => {
      mainScrollRef.current?.scrollTo({ y: 0, animated: true });
    });
    return unsub;
  }, [navigation]);

  const [homeMode, setHomeMode] = useState<'Buy' | 'Rent' | 'Plots' | 'Commercial'>('Buy');
  const transaction: 'Buy' | 'Rent' = homeMode === 'Rent' ? 'Rent' : 'Buy';
  const [drawerOpen,       setDrawerOpen]       = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [apiProps,         setApiProps]         = useState<Property[]>([]);
  const [apiLoading,       setApiLoading]       = useState(true);
  const [refreshing,       setRefreshing]       = useState(false);
  const [homeProjects,     setHomeProjects]     = useState<DeveloperProject[]>([]);
  const [homeProjectsLoading, setHomeProjectsLoading] = useState(true);
  const [showProjectComingSoonCard, setShowProjectComingSoonCard] = useState(true);
  const homeProjectsRequestRef = useRef(false);
  const [managedAgents,    setManagedAgents]    = useState<SampleAgent[]>([]);
  const [managedAgentsLoading, setManagedAgentsLoading] = useState(true);
  const [managedAgentsLoadError, setManagedAgentsLoadError] = useState(false);
  const managedAgentsLoadedRef = useRef(false);
  const homePropertiesRequestedRef = useRef(false);
  const [mobileContent,    setMobileContent]    = useState<MobileContent | null>(null);
  const [bannerSlides, setBannerSlides] = useState<HomeCategoryBannerSlide[]>([]);
  const [bannerLoading, setBannerLoading] = useState(true);
  const [bannerError, setBannerError] = useState(false);
  const homeContent = mobileContent?.homepage;
  const homeSections = homeContent?.sections ?? {};
  const configuredFeaturedTitle = String(homeSections.featuredTitle || '').trim();
  const featuredTitle = configuredFeaturedTitle.toLowerCase() === 'featured properti'
    ? 'Featured properties'
    : configuredFeaturedTitle || 'Featured properties';
  const colors = useMemo(() => ({
    ...baseColors,
    primary: homeContent?.theme?.primary || baseColors.primary,
    action: homeContent?.theme?.action || baseColors.action,
  }), [baseColors, homeContent?.theme?.primary, homeContent?.theme?.action]);

  const handleShowNearby = useCallback(async () => {
    if (nearbyLoading) return;
    setNearbyLoading(true);
    try {
      let permissionGranted = locationPermission?.granted === true;
      let canAskAgain = locationPermission?.canAskAgain ?? true;
      if (!permissionGranted) {
        const requestedPermission = await requestLocationPermission();
        permissionGranted = requestedPermission.granted;
        canAskAgain = requestedPermission.canAskAgain;
      }

      if (!permissionGranted) {
        if (!canAskAgain && Platform.OS !== 'web') {
          Alert.alert('Allow location access', 'Enable location access in Settings to see properties near you.', [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open Settings', onPress: () => { void Linking.openSettings().catch(() => undefined); } },
          ]);
        } else {
          Alert.alert('Location access needed', 'Allow location access to search for nearby properties.');
        }
        return;
      }

      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      router.push({
        pathname: '/explore',
        params: {
          type: transaction,
          nearMe: '1',
          lat: String(position.coords.latitude),
          lng: String(position.coords.longitude),
          radiusKm: '25',
        },
      });
    } catch {
      Alert.alert('Location unavailable', 'We could not read your location. Please try again.');
    } finally {
      setNearbyLoading(false);
    }
  }, [locationPermission, nearbyLoading, requestLocationPermission, router, transaction]);

  // ── Pause Home-only motion when another tab is active ─────────────────────
  const [tabFocused,     setTabFocused]     = useState(true);

  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);
  const loadHomeSettings = getMobileSettings;

  const refreshHomeBanners = useCallback(async () => {
    setBannerLoading(true);
    try {
      const records: BannerSlide[] = await getBanners();
      const slides = repeatHomeBannerSlides(
        selectHomeBannerRecords(records).map((banner): HomeCategoryBannerSlide => {
          const category = banner.category!.toLowerCase() as HomeBannerCategory;
          return {
            id: banner.id,
            category,
            ...(banner.type === 'image' && banner.imageUrl
              ? { image: { uri: resolveMediaUrl(banner.imageUrl) ?? banner.imageUrl } }
              : {}),
            ...(banner.type === 'video' && banner.videoUrl ? { videoUrl: resolveMediaUrl(banner.videoUrl) ?? banner.videoUrl } : {}),
            eyebrow: banner.eyebrow,
            title: banner.title,
            subtitle: banner.subtitle,
          };
        }),
      );
      setBannerSlides(slides);
      setBannerError(false);
    } catch {
      setBannerError(true);
      setBannerSlides([]);
    } finally {
      setBannerLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refreshHomeBanners();
  }, [refreshHomeBanners]));

  const refreshHomeProjects = useCallback(async () => {
    if (homeProjectsRequestRef.current) return;
    homeProjectsRequestRef.current = true;
    try {
      setHomeProjects(await getAllPublicProjects());
    } catch {
      // The home uses the branded Coming Soon state when no public feed is available.
    } finally {
      setHomeProjectsLoading(false);
      homeProjectsRequestRef.current = false;
    }
  }, []);

  const refreshHome = useCallback(async () => {
    setRefreshing(true);
    const jobs: Promise<unknown>[] = [
      refreshHomeProjects(),
      loadHomeSettings().then(async (settings) => {
        const previewSettings = await getLocalPreviewProjectSettings();
        setMobileContent(settings.content);
        setShowProjectComingSoonCard(
          previewSettings?.showProjectComingSoonCard ?? settings.showProjectComingSoonCard !== false,
        );
      }).catch(() => undefined),
      getAgents().then((records) => {
        setManagedAgents(records.map(apiAgentToSample));
        setManagedAgentsLoadError(false);
        managedAgentsLoadedRef.current = true;
      }).catch(() => setManagedAgentsLoadError(true)),
      getProperties({ limit: 60, sort: 'latest' }).then((items) => {
        setApiProps(items.map(apiPropertyToProperty));
        setPropertyError('');
      }).catch(() => undefined),
    ];
    await Promise.all(jobs);
    setRefreshing(false);
  }, [refreshHomeProjects]);

  // ── Keep Home-only animations paused while Home is inactive ──────────────
  useFocusEffect(useCallback(() => {
    setTabFocused(true);
    return () => setTabFocused(false);
  }, []));


  const [propertyError, setPropertyError] = useState('');
  useFocusEffect(useCallback(() => {
    let active = true;
    let loading = false;
    const refreshSettings = async () => {
      if (!active || loading) return;
      loading = true;
      try {
        const settings = await getMobileSettings();
        if (active) {
          const previewSettings = await getLocalPreviewProjectSettings();
          if (!active) return;
          setMobileContent(settings.content);
          setShowProjectComingSoonCard(
            previewSettings?.showProjectComingSoonCard ?? settings.showProjectComingSoonCard !== false,
          );
        }
      } catch {
        // Keep the last good Admin-managed content while the API is unavailable.
      } finally {
        loading = false;
      }
    };
    void refreshSettings();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refreshSettings();
    }, HOME_REFRESH_INTERVAL_MS);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refreshSettings();
    });
    return () => {
      active = false;
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, []));

  useFocusEffect(useCallback(() => {
    let active = true;
    let loading = false;
    const refreshProjects = async () => {
      if (!active || loading) return;
      loading = true;
      try {
        await refreshHomeProjects();
      } finally {
        loading = false;
      }
    };
    void refreshProjects();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refreshProjects();
    }, HOME_REFRESH_INTERVAL_MS);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refreshProjects();
    });
    return () => {
      active = false;
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [refreshHomeProjects]));

  useFocusEffect(useCallback(() => {
    let active = true;
    let loading = false;
    const refreshAgents = async () => {
      if (!active || loading) return;
      loading = true;
      try {
        let lastError: unknown;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          if (!active) return;
          try {
            const records = await getAgents();
            if (!active) return;
            managedAgentsLoadedRef.current = true;
            setManagedAgents(records.map(apiAgentToSample));
            setManagedAgentsLoadError(false);
            return;
          } catch (error: unknown) {
            lastError = error;
          }
          if (attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 700));
          }
        }
        if (!active) return;
        if (lastError) {
          setManagedAgentsLoadError(true);
        }
      } catch {
        if (!active) return;
        setManagedAgentsLoadError(true);
      } finally {
        if (active && !managedAgentsLoadedRef.current) setManagedAgentsLoading(false);
        loading = false;
      }
    };
    void refreshAgents();
    const interval = setInterval(() => void refreshAgents(), HOME_REFRESH_INTERVAL_MS);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refreshAgents();
    });
    return () => {
      active = false;
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, []));

  // Keep the Home property feed fresh across Admin edits while the app is open.
  useFocusEffect(useCallback(() => {
    let active = true;
    let loading = false;
    let firstLoad = true;
    let loggedPropertyRequestError = false;
    const refreshProperties = async () => {
      if (!active || loading) return;
      loading = true;
      if (firstLoad && !homePropertiesRequestedRef.current) {
        homePropertiesRequestedRef.current = true;
        setApiLoading(true);
        setPropertyError('');
      }
      try {
        const items = await getProperties({ limit: 60, sort: 'latest' });
        if (active) {
          setApiProps(items.map(apiPropertyToProperty));
          setPropertyError('');
        }
      } catch (error) {
        if (active) {
          if (!loggedPropertyRequestError) {
            console.error('[Home] Live property request failed', { apiBase: API_BASE, error });
            loggedPropertyRequestError = true;
          }
          const message = error instanceof Error ? error.message : String(error);
          setPropertyError(__DEV__
            ? `Live properties are temporarily unavailable. Demo listings are disabled. (${message.slice(0, 120)})`
            : 'Live properties are temporarily unavailable. Demo listings are disabled.');
        }
      } finally {
        if (active && firstLoad) setApiLoading(false);
        firstLoad = false;
        loading = false;
      }
    };
    void refreshProperties();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refreshProperties();
    }, HOME_REFRESH_INTERVAL_MS);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refreshProperties();
    });
    return () => {
      active = false;
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, []));

  const handleDrawerNavigate = (route?: DrawerRoute) => { setDrawerOpen(false); if (route) router.push(route as any); };
  const handleDrawerInfo = (_info: DrawerInfo) => { setDrawerOpen(true); };

  // Use API properties when available, fall back to local mock
  const propertySource = useMemo(() => selectHomePropertySource(apiProps), [apiProps]);
  const allProps = useMemo(
    () => filterVisibleDemoProperties(propertySource, hiddenDemoPropertyIds),
    [propertySource, hiddenDemoPropertyIds],
  );
  const modeProps = useMemo(() => allProps.filter((property) => {
    const status = property.status?.toLowerCase() ?? '';
    const matchesTransaction = !status
      || (transaction === 'Rent' ? status.includes('rent') : !status.includes('rent'));
    const type = property.type?.toLowerCase() ?? '';
    const matchesType = homeMode === 'Plots'
      ? type.includes('plot')
      : homeMode === 'Commercial'
        ? /commercial|shop|office|plaza|warehouse|building/.test(type)
        : true;
    return matchesTransaction && matchesType;
  }), [allProps, homeMode, transaction]);
  // Keep the Home viewport light; the complete catalogue remains available in Explore.
  const featuredProps = useMemo(() => modeProps.filter((p) => p.featured).slice(0, 8), [modeProps]);
  const latestProps = useMemo(() => selectLatestProperties(modeProps), [modeProps]);
  const recommendedProps = useMemo(
    () => selectRecommendedProperties(modeProps, transaction),
    [modeProps, transaction],
  );
  // getAgents reads the public mobile directory, which already excludes
  // hidden, inactive, and unapproved Admin records.
  const publicAgents = managedAgents;
  const cityCount = useMemo(
    () => new Set(allProps.map((property) => property.city.trim()).filter(Boolean)).size,
    [allProps],
  );
  const installmentProject = useMemo(
    () => homeProjects.find((project) => project.paymentPlanAvailable),
    [homeProjects],
  );

  return (
    <ScrollView
      ref={mainScrollRef}
      style={[s.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{ paddingBottom: tabBarHeight }}
      showsVerticalScrollIndicator={false}
      onScroll={tabBarScrollHandler}
      scrollEventThrottle={16}
      refreshControl={Platform.OS === 'web' || Platform.OS === 'android' ? undefined : (
        <BrandedRefreshControl refreshing={refreshing} onRefresh={() => { void refreshHome(); }} />
      )}
    >
      <LinearGradient
        colors={[colors.marketplaceGlow, colors.marketplaceCanvas]}
        locations={[0, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={s.homeBackgroundGlow}
        pointerEvents="none"
      />
      <View style={s.homeDiscoveryTop} testID="home-discovery-top">
        <StatusBar barStyle="dark-content" />
        <View style={[s.homeDiscoveryContent, { paddingTop: topInset + 10 }]}>
          <View style={s.homeGreetingRow}>
            <Pressable
              onPress={() => setDrawerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Open navigation menu"
              testID="home-menu-action"
              style={({ pressed }) => [
                s.homeHeaderIconButton,
                { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.76 : 1 },
              ]}
            >
              <Feather name="menu" size={20} color={colors.marketplaceNavy} />
            </Pressable>
            <View pointerEvents="none" style={s.homeBrandCenter}>
               <BrandMark compact />
            </View>
            <View style={[s.homeBellWrap, { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy }]}>
              <NotificationBell compact />
            </View>
          </View>

          <Text style={[s.homeGreeting, { color: colors.marketplaceMuted }]}>Assalam o Alaikum</Text>
          <Text style={[s.homeHeadline, { color: colors.marketplaceNavy }]}>
            Find your next{'\n'}place to call home
          </Text>
          <View style={[s.homeModeTrack, { backgroundColor: colors.marketplaceSegment }]}>
            {(['Buy', 'Rent', 'Plots', 'Commercial'] as const).map((mode) => {
              const selected = homeMode === mode;
              return (
                <Pressable
                  key={mode}
                  testID={`home-mode-${mode.toLowerCase()}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setHomeMode(mode)}
                  style={[
                    s.homeModeTab,
                    selected && s.homeModeTabSelected,
                    { shadowColor: colors.marketplaceNavy, opacity: selected ? 1 : 0.82 },
                  ]}
                >
                  {selected ? (
                    <LinearGradient
                      colors={[colors.marketplaceBlue, colors.marketplaceNavy]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[StyleSheet.absoluteFill, s.homeModeGradient]}
                      pointerEvents="none"
                    />
                  ) : null}
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    style={[
                      s.homeModeText,
                      { color: selected ? colors.marketplaceSurface : colors.marketplaceMuted },
                    ]}
                  >
                    {mode}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View
            style={[
              s.homeSearchRow,
              { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy },
            ]}
          >
            <Pressable
              onPress={() => router.push('/explore' as any)}
              accessibilityRole="button"
              accessibilityLabel="Search properties by city or neighborhood"
              testID="home-search-action"
              style={({ pressed }) => [s.homeSearchAction, { opacity: pressed ? 0.82 : 1 }]}
            >
              <Feather name="search" size={19} color={colors.marketplaceMuted} />
              <Text style={[s.homeSearchPlaceholder, { color: colors.marketplaceMuted }]} numberOfLines={1}>Search by city, neighborhood...</Text>
            </Pressable>
            <NavyGradientPressable
              onPress={() => router.push('/explore' as any)}
              accessibilityRole="button"
              accessibilityLabel="Open property filters"
              testID="home-filter-action"
              hitSlop={8}
              style={[s.homeFilterButton, { backgroundColor: colors.marketplaceNavy }]}
            >
              <Feather name="sliders" size={17} color={colors.marketplaceSurface} />
            </NavyGradientPressable>
          </View>

          <Pressable
            onPress={() => { void handleShowNearby(); }}
            disabled={nearbyLoading}
            accessibilityRole="button"
            accessibilityLabel="Show properties near me"
            accessibilityHint="Uses your current location to search within 25 kilometres"
            testID="home-nearby-action"
            style={({ pressed }) => [s.homeNearbyAction, { opacity: pressed || nearbyLoading ? 0.72 : 1 }]}
          >
            {nearbyLoading ? (
              <ActivityIndicator size="small" color={colors.marketplaceBlue} />
            ) : (
              <Feather name="navigation" size={15} color={colors.marketplaceBlue} />
            )}
            <Text style={[s.homeNearbyText, { color: colors.marketplaceBlue }]}>Show properties near me</Text>
          </Pressable>

          <View style={s.homeHeroWrap} testID="home-hero-banner">
            {bannerSlides.length ? <HomeCategoryBannerCarousel slides={bannerSlides} isVisible={tabFocused} /> : (
              bannerLoading ? (
                <View style={[s.homeBannerLoading, { backgroundColor: colors.card, borderColor: colors.border }]} testID="home-banner-loading">
                  <View style={[s.homeBannerSkeleton, { backgroundColor: colors.muted }]} />
                  <View style={[s.homeBannerSkeletonShort, { backgroundColor: colors.muted }]} />
                </View>
              ) : bannerError ? (
                <View style={[s.homeBannerLoading, { backgroundColor: colors.card, borderColor: colors.border }]} testID="home-banner-error">
                  <Feather name="alert-circle" size={20} color={colors.action} />
                  <Text style={{ color: colors.foreground }}>Categories could not load.</Text>
                  <NavyGradientPressable onPress={() => { void refreshHomeBanners(); }}
                    style={[s.homeBannerRetry, { ...glassControlStyle(colors, 'utility') }]}>
                    <Text style={{ color: colors.actionForeground, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>Try again</Text>
                  </NavyGradientPressable>
                </View>
              ) : null
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={s.homeCategoryScroll}
            contentContainerStyle={s.homeCategoryRow}
            testID="home-property-category-shortcuts"
          >
            {HOME_DISCOVERY_CATEGORIES.map((category, index) => {
              const selected = index === 0;
              return (
                <Pressable
                  key={category.key}
                  testID={`home-property-category-${category.key}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Browse ${category.label}`}
                  accessibilityHint={`Show ${category.label.toLowerCase()} in Explore`}
                  onPress={() => router.push({
                    pathname: '/explore',
                    params: {
                      type: transaction,
                      ...(category.propertyType ? { propertyType: category.propertyType } : {}),
                      ...(category.category ? { category: category.category } : {}),
                    },
                  })}
                  style={({ pressed }) => [
                    s.homeCategoryChip,
                    selected && s.homeCategoryChipSelected,
                    { backgroundColor: selected ? 'transparent' : colors.marketplaceSurface, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.76 : 1 },
                  ]}
                >
                  {selected ? (
                    <LinearGradient
                      colors={[colors.marketplaceBlue, colors.marketplaceNavy]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[StyleSheet.absoluteFill, s.homeCategoryGradient]}
                      pointerEvents="none"
                    />
                  ) : null}
                  <Text style={[s.homeCategoryLabel, { color: selected ? colors.marketplaceSurface : colors.marketplaceNavy }]}>
                    {category.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* ─── FEATURED PROPERTIES ────────────────────────────────────────── */}
      <View>
        <SectionHeader eyebrow={homeSections.featuredEyebrow || 'HANDPICKED FOR YOU'} title={featuredTitle} onViewAll={() => router.push({ pathname: '/explore', params: { type: transaction } })} colors={colors} />
        {apiLoading ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hRow}>
            {[1, 2, 3].map((i) => (
              <SkeletonShimmer key={i} width={272} height={328} borderRadius={24} style={{ marginRight: 14 }} />
            ))}
          </ScrollView>
        ) : featuredProps.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} removeClippedSubviews contentContainerStyle={s.hRow}>
            {featuredProps.map((p) => (
              <FeaturedPropertyCard
                key={p.id}
                property={p}
                colors={colors}
                onPress={() => router.push(`/property/${p.id}`)}
                onSave={() => toggleSaved(p.id)}
              />
            ))}
          </ScrollView>
        ) : (
          <StatusNotice
            icon={propertyError ? 'wifi-off' : 'search'}
            title={propertyError ? 'Unable to load live properties' : 'No featured properties yet'}
            message={propertyError || 'Newly approved properties will appear here.'}
            actionLabel={propertyError ? 'Try again' : undefined}
            onAction={propertyError ? () => { setApiLoading(true); getProperties({ limit: 60, sort: 'latest' }).then((ps) => { setApiProps(ps.map(apiPropertyToProperty)); setPropertyError(''); }).catch(() => setPropertyError('Please check your connection and try again.')).finally(() => setApiLoading(false)); } : undefined}
            tone={propertyError ? 'error' : 'neutral'}
          />
        )}
      </View>

      {/* ─── RECOMMENDED FOR YOU ─────────────────────────────────────────── */}
      <AnimatedReveal delay={140}>
        <SectionHeader
          eyebrow={homeSections.recommendedEyebrow || (transaction === 'Buy' ? 'FOR BUYERS' : 'FOR RENTERS')}
          title={homeSections.recommendedTitle || 'Recommended for you'}
          onViewAll={() => router.push({ pathname: '/explore', params: { type: transaction } })}
          colors={colors}
        />
        {recommendedProps.length > 0 ? (
          <View style={s.recommendedList}>
            {recommendedProps.map((p) => (
              <RecommendedCard
                key={`rec-${p.id}`}
                property={p}
                colors={colors}
                onPress={() => router.push(`/property/${p.id}`)}
              />
            ))}
          </View>
        ) : (
          <View style={[s.recommendedEmpty, { backgroundColor: colors.surfaceTint }]}>
            <Feather name={apiLoading ? 'loader' : 'star'} size={17} color={colors.action} />
            <Text style={[s.recommendedEmptyText, { color: colors.mutedForeground }]}>
              {apiLoading
                ? 'Finding live properties for you…'
                : propertyError
                  ? 'Recommendations are unavailable right now. Check your connection.'
                  : 'Personalized picks will appear when matching approved live listings are available.'}
            </Text>
          </View>
        )}
      </AnimatedReveal>

      {/* ─── LATEST PROPERTIES ───────────────────────────────────────────── */}
      <AnimatedReveal delay={170}>
        <SectionHeader eyebrow={homeSections.latestEyebrow || 'JUST LISTED'} title={homeSections.latestTitle || 'Latest properties'} onViewAll={() => router.push({ pathname: '/explore', params: { type: transaction } })} colors={colors} />
        <View style={s.latestGrid} testID="home-latest-grid">
          {latestProps.slice(0, 4).map((p) => (
            <HomeLatestCard
              key={`latest-${p.id}`}
              property={p}
              colors={colors}
              onPress={() => router.push(`/property/${p.id}`)}
            />
          ))}
        </View>
      </AnimatedReveal>

      {/* ─── PREMIUM PROJECTS ────────────────────────────────────────────── */}
      {(homeProjectsLoading || homeProjects.length > 0 || showProjectComingSoonCard) && (
        <AnimatedReveal delay={200}>
          <SectionHeader eyebrow={homeSections.projectsEyebrow || 'PREMIUM PROJECTS'} title={homeSections.projectsTitle || 'Exceptional developments'} onViewAll={() => router.push('/project' as any)} colors={colors} />
          {homeProjectsLoading ? (
            <View style={[s.hRow, { paddingVertical: 28 }]}>
              <ActivityIndicator size="small" color={colors.splashGold} />
            </View>
          ) : homeProjects.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} removeClippedSubviews contentContainerStyle={s.hRow}>
              {homeProjects.map((project) => (
                <DevProjectCard key={project.id} project={project} colors={colors} onPress={() => router.push(`/project/${project.id}` as any)} />
              ))}
            </ScrollView>
          ) : (
            <View style={s.hRow}>
              <ProjectComingSoonCard colors={colors} />
            </View>
          )}
        </AnimatedReveal>
      )}

      {/* ─── VERIFIED BUSINESS ASSOCIATES ────────────────────────────────── */}
      <AnimatedReveal delay={260}>
        <View style={s.agentSectionRow}>
          <View style={s.agentHeading}>
            <View style={s.agentTitleLine}>
              <View style={[s.sectionAccent, { backgroundColor: colors.marketplaceGold }]} />
              <Text style={[s.agentTitle, { color: colors.marketplaceNavy }]}>{homeSections.agentsTitle || 'Verified Business Associates'}</Text>
            </View>
            <View style={s.agentSubtitleRow}>
              <Feather name="check" size={13} color={colors.marketplaceMuted} />
              <Text style={[s.agentSubtitle, { color: colors.marketplaceMuted }]}>Business Associate profiles are reviewed by OG Landmark</Text>
            </View>
          </View>
          <Pressable onPress={() => router.push('/agent/find' as any)}
            style={({ pressed }) => [s.seeAllPill, { opacity: pressed ? 0.75 : 1 }]}>
            <Text style={[s.seeAllText, { color: colors.marketplaceBlue }]}>See all</Text>
          </Pressable>
        </View>
        {publicAgents.length > 0 ? (
          <AgentCarousel
            agents={publicAgents}
            colors={colors}
            isVisible={tabFocused}
            onAgentPress={(agentId) => router.push(`/agent/${agentId}` as any)}
          />
        ) : managedAgentsLoading ? (
          <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 24 }}>
            <ActivityIndicator size="small" color={colors.action} />
            <Text style={{ color: colors.mutedForeground, fontSize: 14, textAlign: 'center', marginTop: 10 }}>
              Loading Business Associates…
            </Text>
          </View>
        ) : managedAgentsLoadError ? (
          <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 24 }}>
            <Text style={{ color: colors.mutedForeground, fontSize: 14, textAlign: 'center' }}>
              Business Associates could not be loaded right now.
            </Text>
            <Pressable onPress={() => router.push('/agent/find' as any)} style={[{ padding: 8 }, glassControlStyle(colors, 'secondary')]}>
              <Text style={{ color: colors.action, fontSize: 13 }}>Find Business Associates</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 24 }}>
            <Text style={{ color: colors.marketplaceMuted, fontSize: 13, textAlign: 'center' }}>
              No verified Business Associates are available right now.
            </Text>
          </View>
        )}
      </AnimatedReveal>

      {/* ─── TOOLS & CALCULATORS ─────────────────────────────────────────── */}
      <AnimatedReveal delay={290}>
        <View style={s.toolsSectionRow}>
          <View style={s.agentTitleLine}>
            <View style={[s.sectionAccent, { backgroundColor: colors.marketplaceGold }]} />
            <Text style={[s.agentTitle, { color: colors.marketplaceNavy }]}>{homeSections.toolsTitle || 'Explore tools'}</Text>
          </View>
          <Pressable onPress={() => router.push('/tools' as any)}
            style={({ pressed }) => [s.seeAllPill, { opacity: pressed ? 0.75 : 1 }]}>
            <Text style={[s.seeAllText, { color: colors.marketplaceBlue }]}>All tools</Text>
          </Pressable>
        </View>
        <View style={s.toolsGrid} testID="home-tools-grid">
          {([
            { icon: 'map-pin' as const, label: 'Search properties', sub: 'Browse live property listings', kind: 'explore', tone: 'blue' },
            { icon: 'trending-up' as const, label: 'Price estimator', sub: 'Estimate using your own details', kind: 'tool', toolKey: 'price', tone: 'blue' },
            { icon: 'maximize-2' as const, label: 'Land calculator', sub: 'Measure plot sides & diagonals', kind: 'tool', toolKey: 'area', tone: 'blue' },
            { icon: 'percent' as const, label: 'ROI calculator', sub: 'Model costs and returns', kind: 'tool', toolKey: 'roi', tone: 'blue' },
            { icon: 'calendar' as const, label: 'Payment plans', sub: 'Explore live developer projects', kind: 'projects', tone: 'gold' },
            { icon: 'bookmark' as const, label: 'Saved searches', sub: 'Open your saved filters', kind: 'profile', tone: 'gold' },
          ]).map((tool) => (
            <Pressable
              key={tool.label}
              testID={`home-tool-${tool.label.toLowerCase().replaceAll(' ', '-')}`}
              onPress={() => {
                if (tool.kind === 'explore') router.push('/explore' as any);
                else if (tool.kind === 'projects') router.push({ pathname: '/explore', params: { category: 'Projects' } } as any);
                else if (tool.kind === 'profile') router.push('/(tabs)/profile' as any);
                else router.push({ pathname: '/tools', params: { tool: tool.toolKey } } as any);
              }}
              style={({ pressed }) => [
                s.toolTile,
                { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy, opacity: pressed ? 0.82 : 1 },
              ]}
            >
              {tool.tone === 'blue' ? (
                <NavyGradientSurface style={[s.toolTileIcon, { backgroundColor: colors.marketplaceNavy, shadowColor: colors.marketplaceNavy }]}>
                  <Feather name={tool.icon} size={22} color={colors.marketplaceSurface} />
                </NavyGradientSurface>
              ) : (
                <View style={[s.toolTileIcon, { backgroundColor: colors.marketplaceGold, shadowColor: colors.marketplaceNavy }]}>
                  <Feather name={tool.icon} size={22} color={colors.marketplaceNavy} />
                </View>
              )}
              <Text style={[s.toolTileLabel, { color: colors.marketplaceNavy }]} numberOfLines={2}>{tool.label}</Text>
              <Text style={[s.toolTileSub, { color: colors.marketplaceMuted }]} numberOfLines={2}>{tool.sub}</Text>
            </Pressable>
          ))}
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={310}>
        <View style={s.homeCtaStack}>
          <View style={[s.homeValueCard, { shadowColor: colors.marketplaceNavy, borderColor: colors.marketplaceGold }]} testID="home-valuation-card">
            <LinearGradient
              colors={[colors.marketplaceBlue, colors.marketplaceNavy]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={[s.homeValueGlow, { backgroundColor: `${colors.marketplaceGold}35` }]} />
            <Text style={[s.homeCtaTitle, { color: colors.marketplaceSurface }]}>What is your property worth?</Text>
            <Text style={[s.homeCtaDescription, { color: colors.marketplaceSurface }]}>Get an indicative estimate from your property area and price details.</Text>
            <Pressable
              onPress={() => router.push({ pathname: '/tools', params: { tool: 'price' } } as any)}
              accessibilityRole="button"
              testID="home-valuation-action"
              style={({ pressed }) => [s.homeValueButton, { backgroundColor: colors.marketplaceSurface, opacity: pressed ? 0.82 : 1 }]}
            >
              <Text style={[s.homeValueButtonText, { color: colors.marketplaceNavy }]}>Get free valuation</Text>
              <Feather name="arrow-right" size={15} color={colors.marketplaceNavy} />
            </Pressable>
          </View>

          <View style={[s.homeBudgetCard, { shadowColor: colors.marketplaceNavy }]} testID="home-budget-card">
            <LinearGradient
              colors={[colors.marketplaceBlue, colors.marketplaceNavy]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={s.homeBudgetCopy}>
              <Text style={[s.homeCtaTitle, { color: colors.marketplaceSurface }]}>Plan your installments</Text>
              <Text style={[s.homeCtaDescription, { color: colors.marketplaceSurface }]}>Review payment plans published on live developer projects.</Text>
            </View>
            <Pressable
              onPress={() => installmentProject
                ? router.push(`/project/${installmentProject.id}` as any)
                : router.push({ pathname: '/explore', params: { category: 'Projects' } } as any)}
              accessibilityRole="button"
              testID="home-budget-action"
              style={({ pressed }) => [s.homeBudgetButton, { backgroundColor: colors.marketplaceGold, opacity: pressed ? 0.82 : 1 }]}
            >
              <Text style={[s.homeBudgetButtonText, { color: colors.marketplaceGoldForeground }]}>View plans</Text>
            </Pressable>
          </View>

          <View style={[s.homeLiveStats, { backgroundColor: colors.marketplaceSurface, shadowColor: colors.marketplaceNavy }]} testID="home-live-stats">
            {[
              { value: apiLoading ? '—' : allProps.length.toLocaleString(), label: 'Listings' },
              { value: managedAgentsLoading ? '—' : publicAgents.length.toLocaleString(), label: 'Verified Business Associates' },
              { value: apiLoading ? '—' : cityCount.toLocaleString(), label: 'Cities' },
            ].map((stat) => (
              <View key={stat.label} style={s.homeLiveStat}>
                <Text style={[s.homeLiveStatValue, { color: colors.marketplaceNavy }]}>{stat.value}</Text>
                <Text style={[s.homeLiveStatLabel, { color: colors.marketplaceMuted }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </AnimatedReveal>

      {/* ─── DRAWERS & MODALS ─────────────────────────────────────────────── */}
      <MenuDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} onNavigate={handleDrawerNavigate} onInfo={handleDrawerInfo} />
    </ScrollView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  screen: { flex: 1 },

  homeBackgroundGlow: { position: 'absolute', top: 0, left: 0, right: 0, height: 560 },
  homeDiscoveryTop: { paddingBottom: 0 },
  homeDiscoveryContent: { paddingHorizontal: 20 },
  homeGreetingRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', position: 'relative', marginBottom: 8 },
  homeGreeting: { fontFamily: 'Inter_400Regular', fontSize: 14, marginTop: 1 },
  homeHeadline: { fontFamily: 'Inter_700Bold', fontSize: 24, lineHeight: 29, letterSpacing: -0.4, marginTop: 2, marginBottom: 2 },
  homeModeTrack: { flexDirection: 'row', gap: 4, borderRadius: 16, padding: 4, marginTop: 13 },
  homeModeTab: { flex: 1, minWidth: 0, minHeight: 42, borderRadius: 12, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  homeModeTabSelected: { shadowOpacity: 0.28, shadowRadius: 9, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  homeModeGradient: { borderRadius: 12 },
  homeModeText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  homeHeaderIconButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  homeBrandCenter: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  homeBellWrap: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  homeSearchRow: { minHeight: 58, marginTop: 12, borderRadius: 18, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  homeSearchAction: { flex: 1, minWidth: 0, minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 10 },
  homeSearchPlaceholder: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 13 },
  homeFilterButton: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  homeNearbyAction: { minHeight: 28, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10, marginBottom: 2, paddingRight: 6 },
  homeNearbyText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  homeHeroWrap: { marginTop: 12, marginBottom: 8 },
  homeBannerLoading: { height: 210, borderRadius: 26, borderWidth: 1, padding: 18, justifyContent: 'flex-end', gap: 8, overflow: 'hidden' },
  homeBannerSkeleton: { height: 22, width: '72%', borderRadius: 6 },
  homeBannerSkeletonShort: { height: 12, width: '48%', borderRadius: 5 },
  homeBannerRetry: { minHeight: 36, borderRadius: 10, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  homeCategoryScroll: { marginHorizontal: -20 },
  homeCategoryRow: { gap: 10, paddingHorizontal: 20, paddingTop: 0, paddingBottom: 2 },
  homeCategoryChip: { minHeight: 42, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  homeCategoryChipSelected: { borderWidth: 0, shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  homeCategoryGradient: { borderRadius: 16 },
  homeCategoryLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 13.5 },

  // Section headers
  sectionHeader:    { paddingHorizontal: 18, paddingTop: 28, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionHeaderContent: { flex: 1, minWidth: 0, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  sectionAccent:    { width: 4, height: 19, borderRadius: 4, flexShrink: 0 },
  sectionTitle:     { fontFamily: 'Inter_700Bold', fontSize: 18, flexShrink: 1 },
  viewAllBtn:       { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8 },
  viewAllText:      { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  hRow:             { paddingHorizontal: 18, paddingBottom: 8 },
  latestGrid:       { marginHorizontal: 18, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, paddingBottom: 8 },
  agentCarouselViewport: { width: '100%', overflow: 'hidden' },
  agentTrack:       { flexDirection: 'row', paddingLeft: 18, paddingBottom: 8 },

  // Recommended property rows
  recommendedList:  { marginHorizontal: 18, gap: 9, paddingBottom: 8 },
  recommendedEmpty: { marginHorizontal: 18, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  recommendedEmptyText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },

  // Agents section header
  agentSectionRow:  { paddingHorizontal: 18, paddingTop: 28, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  agentHeading:     { flex: 1, minWidth: 0, paddingRight: 10 },
  agentTitleLine:   { flexDirection: 'row', alignItems: 'center', gap: 9 },
  agentTitle:       { fontFamily: 'Inter_700Bold', fontSize: 18, flexShrink: 1 },
  agentSubtitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5, marginLeft: 13 },
  agentSubtitle:    { fontFamily: 'Inter_400Regular', fontSize: 11 },
  seeAllPill:       { minHeight: 30, alignItems: 'center', justifyContent: 'center', paddingLeft: 8 },
  seeAllText:       { fontFamily: 'Inter_600SemiBold', fontSize: 12 },

  // Tools utility section
  toolsSectionRow:  { paddingHorizontal: 18, paddingTop: 28, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  toolsGrid:        { marginHorizontal: 18, marginBottom: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  toolTile:         { width: '48%', minHeight: 150, borderRadius: 22, borderWidth: 1, padding: 15, gap: 9, shadowOpacity: 0.1, shadowRadius: 13, shadowOffset: { width: 0, height: 7 }, elevation: 3 },
  toolTileIcon:     { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  toolTileLabel:    { fontFamily: 'Inter_700Bold', fontSize: 14, lineHeight: 18 },
  toolTileSub:      { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15 },

  homeCtaStack:     { marginHorizontal: 18, marginTop: 28, gap: 16 },
  homeValueCard:    { minHeight: 164, borderRadius: 22, borderWidth: 1, overflow: 'hidden', padding: 18, justifyContent: 'center', gap: 8, shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  homeValueGlow:    { position: 'absolute', width: 150, height: 150, borderRadius: 75, top: -42, right: -28 },
  homeCtaTitle:     { fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 23 },
  homeCtaDescription:{ maxWidth: 260, fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  homeValueButton:  { minHeight: 40, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, paddingHorizontal: 15, marginTop: 4 },
  homeValueButtonText:{ fontFamily: 'Inter_700Bold', fontSize: 12 },
  homeBudgetCard:   { minHeight: 112, borderRadius: 22, overflow: 'hidden', padding: 17, flexDirection: 'row', alignItems: 'center', gap: 10, shadowOpacity: 0.14, shadowRadius: 15, shadowOffset: { width: 0, height: 7 }, elevation: 4 },
  homeBudgetCopy:   { flex: 1, gap: 5 },
  homeBudgetButton: { minHeight: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  homeBudgetButtonText:{ fontFamily: 'Inter_700Bold', fontSize: 12 },
  homeLiveStats:    { minHeight: 90, marginTop: 2, borderRadius: 20, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 7 }, elevation: 3 },
  homeLiveStat:     { flex: 1, alignItems: 'center', gap: 3 },
  homeLiveStatValue:{ fontFamily: 'Inter_700Bold', fontSize: 21 },
  homeLiveStatLabel:{ fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'center' },

  // Reference-led marketplace navigation drawer
  drawerRoot:         { flex: 1, flexDirection: 'row' },
  drawerBackdrop:     { backgroundColor: 'transparent' },
  drawerPanel:        { height: '100%', overflow: 'hidden', borderRightWidth: 1, shadowOpacity: 0.26, shadowRadius: 24, shadowOffset: { width: 8, height: 0 }, elevation: 16 },
  drawerScrollContent:{ paddingTop: 0, paddingBottom: 22, flexGrow: 1 },
  drawerHero:         { paddingBottom: 19 },
  drawerHeader:       { paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  drawerClose:        { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  drawerAccount:      { minHeight: 68, marginHorizontal: 17, marginTop: 22, borderRadius: 17, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  drawerAccountIcon:  { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  drawerAccountCopy:  { flex: 1 },
  drawerAccountTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginBottom: 4 },
  drawerAccountDetail:{ opacity: 0.7, fontFamily: 'Inter_400Regular', fontSize: 9 },
  drawerSectionHeading:{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 19, marginTop: 18, marginBottom: 10 },
  drawerSectionRule:  { width: 18, height: 2, borderRadius: 2 },
  drawerSectionLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.55 },
  drawerList:         { paddingHorizontal: 12, gap: 8 },
  drawerItem:         { minHeight: 60, borderRadius: 15, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  drawerItemIcon:     { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  drawerItemCopy:     { flex: 1 },
  drawerItemLabel:    { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginBottom: 3 },
  drawerItemDetail:   { fontFamily: 'Inter_400Regular', fontSize: 9 },
  drawerDivider:      { height: 1, marginHorizontal: 20, marginTop: 18 },
  drawerSupportItem:  { minHeight: 60, marginHorizontal: 12, borderWidth: 1, borderRadius: 15, paddingHorizontal: 10, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  drawerLangRow:      { flexDirection: 'row', paddingHorizontal: 12, gap: 8, marginTop: 1, marginBottom: 8 },
  drawerLangBtn:      { flex: 1, borderRadius: 13, borderWidth: 1.5, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  drawerLangBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  drawerFooter:       { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  drawerFooterText:   { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 5 },
  infoOverlay:        { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', paddingHorizontal: 12, paddingBottom: 18 },
  infoCard:           { width: '100%', maxWidth: 480, alignSelf: 'center', borderRadius: 26, padding: 20, overflow: 'hidden', shadowColor: '#001F3F', shadowOpacity: 0.28, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
  infoCardTop:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  infoCardIcon:       { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  infoEyebrow:        { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.4, marginTop: 22, marginBottom: 6 },
  infoTitle:          { fontFamily: 'Inter_700Bold', fontSize: 22, lineHeight: 27 },
  infoBody:           { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginTop: 11 },
  infoButton:         { height: 40, borderRadius: 13, marginTop: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  infoButtonText:     { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
