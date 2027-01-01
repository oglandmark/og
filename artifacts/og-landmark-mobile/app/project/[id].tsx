/**
 * Premium Project Detail — works for both static demo projects and developer-created projects.
 * Feels like a premium project microsite, not a standard property detail page.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert, Image, Linking, Modal, Platform, Pressable,
  ScrollView, Share, StyleSheet, View, useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import brandColors from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useDemoPropertyVisibility } from '@/context/DemoPropertyVisibilityContext';
import { projects as staticProjects } from '@/lib/projects';
import {
  DeveloperProject, formatPKR,
  getDevProjectById, statusColor,
} from '@/lib/developerStore';
import { getBlocks, getUnits, InventoryBlock, InventoryUnit, unitStatusColor } from '@/lib/inventoryStore';
import { getPaymentPlans, PaymentPlan, fmtPKR } from '@/lib/paymentPlanStore';
import { addInquiry } from '@/lib/inquiriesStore';
import { PinnedMapCard } from '@/components/LocationPicker';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import VisitSchedulerModal from '@/components/VisitSchedulerModal';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { BrandMark } from '@/components/BrandMark';
// ── Development milestone derivation ─────────────────────────────────────────

const MILESTONES = [
  'Land Acquisition & Planning',
  'Foundation & Infrastructure',
  'Building Construction',
  'Interior & Finishing',
  'Possession Ready',
];

function milestonesComplete(status: string): number {
  switch (status) {
    case 'Pre-Launch':            return 1;
    case 'Under Construction':    return 2;
    case 'Construction Ongoing':  return 2;
    case 'Near Completion':       return 3;
    case 'Ready for Possession':  return 4;
    case 'Completed':             return 5;
    default:                      return 0;
  }
}

function progressPct(status: string): number {
  return Math.round((milestonesComplete(status) / MILESTONES.length) * 100);
}

// ── Amenity icons ─────────────────────────────────────────────────────────────

const AMENITY_ICON: Record<string, string> = {
  Mosque: 'moon', Park: 'wind', Playground: 'smile', School: 'book',
  'Hospital / Clinic': 'activity', 'Shopping Area': 'shopping-bag',
  'Community Hall': 'users', 'Boundary Wall': 'shield', 'Security Guards': 'user-check',
  'CCTV Surveillance': 'camera', 'Main Boulevard': 'map', 'Underground Utilities': 'zap',
  'Gas Connection': 'thermometer', 'Water Supply': 'droplet', 'Sewage System': 'server',
  'Street Lights': 'sun', 'Wide Roads': 'navigation', 'Generator Backup': 'battery-charging',
  'Swimming Pool': 'wind', 'Gym / Fitness': 'activity', 'Sports Complex': 'award',
  Graveyard: 'anchor', 'Gated Entry': 'lock', 'Green Belts': 'leaf',
};

// ── Project Inquiry Modal ─────────────────────────────────────────────────────

function ProjectInquiryModal({
  visible, onClose, projectName, projectCity, projectPrice, projectApiId, developer, colors, insets,
}: {
  visible: boolean; onClose: () => void; projectName: string;
  projectCity: string; projectPrice: number; projectApiId?: number;
  developer: string; colors: ReturnType<typeof useColors>;
  insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  const [name, setName]       = useState('');
  const [phone, setPhone]     = useState('');
  const [budget, setBudget]   = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent]       = useState(false);

  const handleSend = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert('Required', 'Please enter your name and phone number.');
      return;
    }
    setSending(true);
    try {
      await addInquiry({
        propertyId:    projectApiId ?? 0,
        propertyTitle: projectName,
        propertyType:  'Project',
        propertyCity:  projectCity,
        propertyPrice: projectPrice,
        agentName:     developer,
        message:       `Name: ${name.trim()}\nPhone: ${phone.trim()}${budget.trim() ? `\nBudget: ${budget.trim()}` : ''}\n\n${message.trim() || 'I am interested in this project. Please contact me with more details.'}`,
      });
      setSent(true);
    } catch {
      Alert.alert('Error', 'Could not send inquiry. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const reset = () => { setSent(false); setName(''); setPhone(''); setBudget(''); setMessage(''); };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[iqm.overlay, { backgroundColor: popupScrimColor(colors) }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <PopupGlassSurface colors={colors} style={[iqm.sheet, { paddingBottom: insets.bottom + 16 }]} radius={26} motion="sheet">
          <View style={[iqm.handle, { backgroundColor: colors.border }]} />
          {sent ? (
            <View style={iqm.successWrap}>
              <NavyGradientSurface style={[iqm.successIcon, { backgroundColor: colors.tealSoft }]}>
                <Feather name="check-circle" size={36} color={colors.teal} />
              </NavyGradientSurface>
              <Text style={[iqm.successTitle, { color: colors.foreground }]}>Inquiry Sent!</Text>
              <Text style={[iqm.successDesc, { color: colors.mutedForeground }]}>
                Your inquiry has been submitted. Check Profile → My Inquiries for its status and any updates.
              </Text>
              <NavyGradientPressable onPress={() => { reset(); onClose(); }}
                style={[iqm.successBtn, glassControlStyle(colors, 'success')]}>
                <Text style={[iqm.successBtnText, { color: colors.successForeground }]}>Done</Text>
              </NavyGradientPressable>
            </View>
          ) : (
            <>
              <View style={iqm.header}>
                <View style={{ flex: 1 }}>
                  <Text style={[iqm.title, { color: colors.foreground }]}>Project Inquiry</Text>
                  <Text style={[iqm.sub, { color: colors.mutedForeground }]} numberOfLines={1}>{projectName}</Text>
                </View>
                <Pressable onPress={onClose} style={[iqm.closeBtn, glassControlStyle(colors, 'secondary')]}>
                  <Feather name="x" size={16} color={colors.mutedForeground} />
                </Pressable>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={[iqm.label, { color: colors.mutedForeground }]}>YOUR NAME *</Text>
                <TextInput value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor={colors.mutedForeground}
                  style={[iqm.input, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]} />
                <Text style={[iqm.label, { color: colors.mutedForeground }]}>PHONE *</Text>
                <TextInput value={phone} onChangeText={setPhone} placeholder="03XX-XXXXXXX" keyboardType="phone-pad" placeholderTextColor={colors.mutedForeground}
                  style={[iqm.input, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]} />
                <Text style={[iqm.label, { color: colors.mutedForeground }]}>BUDGET (OPTIONAL)</Text>
                <TextInput value={budget} onChangeText={setBudget} placeholder="e.g. PKR 50 Lakh" placeholderTextColor={colors.mutedForeground}
                  style={[iqm.input, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]} />
                <Text style={[iqm.label, { color: colors.mutedForeground }]}>MESSAGE (OPTIONAL)</Text>
                <TextInput value={message} onChangeText={setMessage} multiline numberOfLines={3}
                  placeholder="Any specific requirements or questions…"
                  placeholderTextColor={colors.mutedForeground}
                  style={[iqm.input, iqm.multiline, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]} />
                <NavyGradientPressable onPress={handleSend} disabled={sending}
                  style={[iqm.sendBtn, { ...glassControlStyle(colors, 'gold'), opacity: sending ? 0.7 : 1 }]}>
                  <Text style={[iqm.sendBtnText, { color: colors.primaryActionForeground }]}>{sending ? 'Sending…' : 'Submit Inquiry'}</Text>
                  <Feather name="send" size={15} color={colors.primaryActionForeground} />
                </NavyGradientPressable>
              </ScrollView>
            </>
          )}
        </PopupGlassSurface>
      </View>
    </Modal>
  );
}

const iqm = StyleSheet.create({
  overlay:      { flex: 1, justifyContent: 'flex-end' },
  sheet:        { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingHorizontal: 18, maxHeight: '90%' },
  handle:       { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  header:       { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 },
  title:        { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.3 },
  sub:          { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 3 },
  closeBtn:     { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  label:        { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1, marginBottom: 7, marginTop: 4 },
  input:        { borderWidth: 1, borderRadius: 12, padding: 13, fontFamily: 'Inter_400Regular', fontSize: 13, marginBottom: 14 },
  multiline:    { minHeight: 80, textAlignVertical: 'top' },
  sendBtn:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 10, marginTop: 4, marginBottom: 8 },
  sendBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  successWrap:  { alignItems: 'center', paddingVertical: 24, gap: 12, paddingHorizontal: 8 },
  successIcon:  { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  successTitle: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  successDesc:  { fontFamily: 'Inter_400Regular', fontSize: 13, textAlign: 'center', lineHeight: 20, color: '#001F3F' },
  successBtn:   { borderRadius: 14, paddingHorizontal: 40, paddingVertical: 9, marginTop: 8 },
  successBtnText:{ fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});

// ── Main screen ───────────────────────────────────────────────────────────────

export default function ProjectDetailScreen() {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const colors  = useColors();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const galleryImageSize = Math.max(
    1,
    Math.min(screenWidth, screenHeight - insets.top - insets.bottom - 100),
  );
  const { user } = useAuth();
  const { id }  = useLocalSearchParams<{ id: string }>();
  const { deletedDemoProjectIds } = useDemoPropertyVisibility();
  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);

  // ── Data ───────────────────────────────────────────────────────────────────
  const staticProjectDeleted = deletedDemoProjectIds.includes(id || '')
    && staticProjects.some((project) => project.id === id);
  const staticProject = staticProjectDeleted ? null : staticProjects.find((p) => p.id === id) ?? null;
  const [devProject,   setDevProject]   = useState<DeveloperProject | null>(null);
  const [units,        setUnits]        = useState<InventoryUnit[]>([]);
  const [blocks,       setBlocks]       = useState<InventoryBlock[]>([]);
  const [payPlan,      setPayPlan]      = useState<PaymentPlan | null>(null);
  const [loading,      setLoading]      = useState(!staticProject);

  // ── UI state ───────────────────────────────────────────────────────────────
  const [galleryOpen,   setGalleryOpen]   = useState(false);
  const [galleryIndex,  setGalleryIndex]  = useState(0);
  const [inquiryOpen,   setInquiryOpen]   = useState(false);
  const [visitOpen,     setVisitOpen]     = useState(false);
  const [saved,         setSaved]         = useState(false);
  const [unitFilter,    setUnitFilter]    = useState<string>('All');

  useEffect(() => {
    let active = true;
    if (staticProject) {
      setDevProject(null);
      setLoading(false);
      return () => { active = false; };
    }

    setLoading(true);
    (async () => {
      try {
        const dp = await getDevProjectById(id ?? '');
        if (!active) return;
        setDevProject(dp);
        setLoading(false);
        if (!dp) return;

        // Public project details must not wait on developer-only inventory endpoints.
        try {
          const [b, u, allPlans] = await Promise.all([
            getBlocks(dp.id),
            getUnits(dp.id),
            getPaymentPlans(dp.developerId),
          ]);
          if (!active) return;
          setBlocks(b);
          setUnits(u);
          const projectPlans = allPlans.filter((pl) => pl.projectId === dp.id);
          setPayPlan(projectPlans[0] ?? null);
        } catch (error) {
          console.warn('Optional project inventory details could not be loaded.', error);
        }
      } catch (error) {
        if (!active) return;
        console.error('Project details could not be loaded.', error);
        setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [id]);

  // ── Derived values ─────────────────────────────────────────────────────────
  const name        = devProject?.name        ?? staticProject?.name ?? '—';
  const type        = devProject?.type        ?? staticProject?.category ?? 'Project';
  const developer   = devProject
    ? (user?.role === 'developer' && user.id === devProject.developerId ? (user.companyName ?? user.name) : 'Project team')
    : (staticProject?.developer ?? 'Project team');
  const developerId = devProject?.developerId ?? 'demo';
  const location    = devProject
    ? [devProject.city, devProject.district].filter(Boolean).join(', ')
    : (staticProject?.location ?? '');
  const displayLocation = location || 'Location not provided';
  const priceText   = devProject
    ? (devProject.startingPrice > 0 ? `Starting from PKR ${formatPKR(devProject.startingPrice)}` : 'Price on request')
    : (staticProject?.priceRange ?? '—');
  const totalUnits  = devProject?.totalUnits    ?? staticProject?.units.length ?? 0;
  const availUnits  = devProject?.availableUnits ?? 0;
  const description = devProject?.fullDescription || devProject?.shortDescription || staticProject?.description || '';
  const photos: any[] = devProject
    ? [
        ...(devProject.coverImageUri ? [devProject.coverImageUri] : []),
        ...devProject.photos.filter((uri) => uri !== devProject.coverImageUri),
      ].map((uri) => ({ uri }))
    : (staticProject?.image ? [staticProject.image] : []);
  const heroImage = photos[0] ?? null;
  const amenities  = devProject?.amenities ?? [];
  const hasMap = Number.isFinite(devProject?.latitude) && Number.isFinite(devProject?.longitude);
  const directionsUrl = devProject?.googleMapsLink?.trim()
    || (hasMap ? `https://www.google.com/maps/dir/?api=1&destination=${devProject?.latitude},${devProject?.longitude}` : null);
  const officePhone = devProject?.projectOfficePhone?.trim() || '+923272569000';
  const isProjectReviewed = devProject?.verificationStatus === 'Verified';
  const devStatus  = devProject?.developmentStatus ?? '';
  const isDemoProject = !devProject;

  // ── Unit filter ────────────────────────────────────────────────────────────
  const unitTypes = ['All', ...Array.from(new Set(units.map((u) => u.type)))];
  const filteredUnits = unitFilter === 'All' ? units : units.filter((u) => u.type === unitFilter);

  const handleShare = async () => {
    await Share.share({
      message: `${name} — ${displayLocation}\n${priceText}\n\nOG Landmark Projects`,
      title: name,
    });
  };

  const openDirections = () => {
    if (directionsUrl) void Linking.openURL(directionsUrl);
  };

  const quickActions = [
    { icon: 'phone-call', label: 'Call Office', onPress: () => Linking.openURL(`tel:${officePhone}`) },
    { icon: 'message-circle', label: 'WhatsApp', onPress: () => Linking.openURL('https://wa.me/923272569000') },
    { icon: 'calendar', label: 'Visit', onPress: () => setVisitOpen(true), highlight: true },
    ...(directionsUrl ? [{ icon: 'map-pin', label: 'Directions', onPress: openDirections }] : []),
    { icon: 'share-2', label: 'Share', onPress: handleShare },
  ];

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.marketplaceCanvas, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading project…</Text>
      </View>
    );
  }
  if (staticProjectDeleted) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.marketplaceCanvas, alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>This project is no longer available.</Text>
      </View>
    );
  }

  return (
    <>
    <ScrollView style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      showsVerticalScrollIndicator={false}>

      {/* ── HERO ────────────────────────────────────────────────────────── */}
      <View style={styles.hero}>
        {heroImage ? (
          <Image source={heroImage} style={styles.heroImage} resizeMode="cover" />
        ) : (
          <LinearGradient
            colors={[colors.marketplaceNavy, colors.marketplaceBlue, colors.marketplaceNavy]}
            locations={[0, 0.56, 1]}
            style={StyleSheet.absoluteFill}
          >
            <View style={styles.heroPlaceholder}>
              <BrandMark inverse size="default" />
              <Text style={styles.heroPlaceholderText}>Project imagery coming soon</Text>
            </View>
          </LinearGradient>
        )}
        {/* gradient overlay */}
        <LinearGradient
          colors={['rgba(0, 31, 63, 0.04)', 'rgba(0, 31, 63, 0.28)', colors.marketplaceHeroBottom]}
          locations={[0, 0.45, 1]}
          style={styles.heroGradient}
          pointerEvents="none"
        />

        {/* gallery tap — rendered BEFORE top controls so buttons stay on top */}
        {photos.length > 0 ? (
          <Pressable
            style={[StyleSheet.absoluteFill, { zIndex: 1 }]}
            onPress={() => { setGalleryIndex(0); setGalleryOpen(true); }}
            accessibilityRole="button"
            accessibilityLabel="Open project gallery"
          />
        ) : null}

        {/* top controls — zIndex above gallery tap */}
        <View style={[styles.heroTopRow, { top: topInset + 8, zIndex: 10 }]}>
          <NavyGradientPressable onPress={() => router.back()} style={[styles.heroRound, glassControlStyle(colors, 'utility')]} hitSlop={10}>
            <Feather name="arrow-left" size={20} color={colors.marketplaceSurface} />
          </NavyGradientPressable>
          <View style={styles.heroTopRight}>
            <NavyGradientPressable onPress={() => setSaved(!saved)} style={[styles.heroRound, glassControlStyle(colors, 'utility')]} hitSlop={10} accessibilityRole="button" accessibilityLabel={saved ? 'Remove project from saved' : 'Save project'}>
              <Feather name="heart" size={19} color={saved ? colors.marketplaceGold : colors.marketplaceSurface} />
            </NavyGradientPressable>
            <NavyGradientPressable onPress={handleShare} style={[styles.heroRound, glassControlStyle(colors, 'utility')]} hitSlop={10}>
              <Feather name="share-2" size={19} color={colors.marketplaceSurface} />
            </NavyGradientPressable>
          </View>
        </View>

        {/* bottom identity */}
        <View style={styles.heroBottom}>
          {isDemoProject && (
            <View style={styles.sampleBadge}>
              <Text style={styles.sampleText}>SAMPLE PROJECT</Text>
            </View>
          )}
          <View style={styles.heroBrandLine}>
            <View style={[styles.heroBrandAccent, { backgroundColor: colors.marketplaceGold }]} />
            <Text style={styles.heroBrandText}>OG LANDMARK PROJECTS</Text>
            {isProjectReviewed ? (
              <View style={[styles.reviewedChip, { backgroundColor: `${colors.marketplaceSurface}24` }]}>
                <Feather name="check-circle" size={10} color={colors.marketplaceGold} />
                <Text style={styles.reviewedText}>Project reviewed</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>{type}</Text>
          </View>
          <Text style={styles.heroName}>{name}</Text>
          <View style={styles.heroDevRow}>
            <Feather name="layers" size={12} color={colors.marketplaceGold} />
            <Text style={styles.heroDevText}>{devProject?.developmentStatus || devProject?.status || 'Project details'}</Text>
          </View>
          <View style={styles.heroLocRow}>
            <Feather name="map-pin" size={12} color="rgba(255, 253, 247, 0.8)" />
            <Text style={styles.heroLocText}>{displayLocation}</Text>
          </View>
        </View>

        {/* photo count */}
        {photos.length > 1 && (
          <View style={styles.photoCount}>
            <Feather name="camera" size={12} color="#FFFDF7" />
            <Text style={styles.photoCountText}>{photos.length}</Text>
          </View>
        )}
      </View>

      {/* ── PRICE + CTA ROW ─────────────────────────────────────────────── */}
      <View style={[styles.ctaBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.priceLabel, { color: colors.mutedForeground }]}>STARTING FROM</Text>
          <Text style={[styles.priceText, { color: colors.foreground }]} numberOfLines={1}>{priceText.replace('Starting from ', '')}</Text>
        </View>
        <NavyGradientPressable onPress={() => setInquiryOpen(true)}
          style={({ pressed }) => [styles.enquireBtn, { ...glassControlStyle(colors, 'gold'), opacity: pressed ? 0.85 : 1 }]}>
          <Text style={[styles.enquireBtnText, { color: colors.primaryActionForeground }]}>Enquire Now</Text>
        </NavyGradientPressable>
      </View>

      {/* ── QUICK ACTIONS ────────────────────────────────────────────────── */}
      <View style={[styles.quickActions, { backgroundColor: colors.secondary, borderBottomColor: colors.border }]}>
        {quickActions.map((a: any) => (
          <NavyGradientPressable key={a.label} onPress={a.onPress} style={[styles.quickAction, glassControlStyle(colors, a.highlight ? 'gold' : 'secondary')]}>
            <NavyGradientSurface style={[styles.quickIcon, {
              backgroundColor: a.highlight ? colors.goldGlass : colors.card,
              borderColor: a.highlight ? colors.goldGlassBorder : colors.border,
            }]}>
              <Feather name={a.icon as any} size={16} color={a.highlight ? colors.primaryActionForeground : colors.action} />
            </NavyGradientSurface>
            <Text style={[styles.quickLabel, { color: a.highlight ? colors.primaryActionForeground : colors.mutedForeground, fontFamily: a.highlight ? 'Inter_600SemiBold' : 'Inter_400Regular' }]}>{a.label}</Text>
          </NavyGradientPressable>
        ))}
      </View>

      {/* ── OVERVIEW ─────────────────────────────────────────────────────── */}
      <AnimatedReveal>
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Project Overview</Text>
          {description ? (
            <Text style={[styles.desc, { color: colors.mutedForeground }]}>{description}</Text>
          ) : null}

          <View style={[styles.statsGrid, { borderColor: colors.border }]}>
            {[
              { label: 'Total Units', value: totalUnits > 0 ? String(totalUnits) : '—' },
              { label: 'Available', value: devProject ? (availUnits > 0 ? String(availUnits) : '—') : '—' },
              { label: 'Project Area', value: devProject?.totalArea || '—' },
              { label: 'Completion', value: devProject?.expectedCompletion || (isDemoProject ? 'TBD' : '—') },
            ].map((s, i) => (
              <View key={s.label} style={[styles.statCell, i % 2 === 0 ? { borderRightWidth: 1, borderRightColor: colors.border } : {}, i < 2 ? { borderBottomWidth: 1, borderBottomColor: colors.border } : {}]}>
                <Text style={[styles.statVal, { color: colors.foreground }]}>{s.value}</Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          {/* Status + legal badges */}
          {devProject && (
            <View style={styles.badgesRow}>
              {devProject.status ? (
                <View style={[styles.statusChip, { backgroundColor: statusColor(devProject.status).bg }]}>
                  <Text style={[styles.statusChipText, { color: statusColor(devProject.status).text }]}>{devProject.status}</Text>
                </View>
              ) : null}
              {devProject.nocStatus === 'Approved' && (
                <NavyGradientSurface style={[styles.statusChip, { backgroundColor: colors.tealSoft }]}>
                  <Feather name="check-circle" size={10} color={colors.teal} />
                  <Text style={[styles.statusChipText, { color: colors.teal }]}>NOC Approved</Text>
                </NavyGradientSurface>
              )}
              {devProject.approvedBy.length > 0 && (
                <View style={[styles.statusChip, { backgroundColor: colors.accent }]}>
                  <Feather name="award" size={10} color={colors.accentForeground} />
                  <Text style={[styles.statusChipText, { color: colors.accentForeground }]}>{devProject.approvedBy.join(' · ')}</Text>
                </View>
              )}
            </View>
          )}
        </View>
      </AnimatedReveal>

      {/* ── DEVELOPED BY ─────────────────────────────────────────────────── */}
      <AnimatedReveal delay={40}>
        <View style={[styles.devCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionEyebrow, { color: colors.primary }]}>PROJECT TEAM</Text>
          <View style={styles.devCardRow}>
            <NavyGradientSurface style={[styles.devAvatar, { backgroundColor: colors.action }]}>
              <Text style={styles.devAvatarText}>
                {developer.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()}
              </Text>
            </NavyGradientSurface>
            <View style={{ flex: 1 }}>
              <View style={styles.devNameRow}>
                <Text style={[styles.devName, { color: colors.foreground }]}>{developer}</Text>
              </View>
              {devProject?.type && <Text style={[styles.devType, { color: colors.mutedForeground }]}>{devProject.type}</Text>}
            </View>
          </View>
          {devProject ? (
            <Pressable onPress={() => router.push(`/dev-profile/${developerId}`)}
              style={({ pressed }) => [styles.viewDevBtn, { ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.8 : 1 }]}>
              <Text style={[styles.viewDevText, { color: colors.action }]}>View Developer Profile</Text>
              <Feather name="arrow-right" size={13} color={colors.action} />
            </Pressable>
          ) : null}
        </View>
      </AnimatedReveal>

      {/* ── GALLERY ──────────────────────────────────────────────────────── */}
      {photos.length > 1 && (
        <AnimatedReveal delay={60}>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Project Gallery</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 18 }}>
              {photos.map((photo, i) => (
                <Pressable key={i} onPress={() => { setGalleryIndex(i); setGalleryOpen(true); }}>
                  <Image source={photo} style={[styles.galleryThumb, { borderColor: colors.border }]} resizeMode="cover" />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </AnimatedReveal>
      )}

      {/* ── AVAILABLE UNITS ───────────────────────────────────────────────── */}
      {(units.length > 0 || (staticProject?.units && staticProject.units.length > 0)) && (
        <AnimatedReveal delay={80}>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Available Units</Text>

            {/* filter tabs — only if we have real inventory units */}
            {units.length > 1 && unitTypes.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
                {unitTypes.map((t) => (
                  <Pressable key={t} onPress={() => setUnitFilter(t)}
                    style={[styles.filterTab, glassControlStyle(colors, unitFilter === t ? 'selected' : 'secondary'), { borderWidth: unitFilter === t ? 1.5 : 1 }]}>
                    <Text style={[styles.filterTabText, { color: unitFilter === t ? colors.selectionForeground : colors.mutedForeground, fontWeight: unitFilter === t ? '600' : '400' }]}>{t}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {/* inventory units */}
            {filteredUnits.map((u) => {
              const sc = unitStatusColor(u.status);
              return (
                <View key={u.id} style={[styles.unitCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.unitTop}>
                    <View>
                      <Text style={[styles.unitNumber, { color: colors.foreground }]}>{u.unitNumber}</Text>
                      <Text style={[styles.unitType, { color: colors.mutedForeground }]}>{u.type}</Text>
                    </View>
                    <View style={[styles.unitStatus, { backgroundColor: sc.bg }]}>
                      <Text style={[styles.unitStatusText, { color: sc.text }]}>{u.status}</Text>
                    </View>
                  </View>
                  <View style={[styles.unitDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.unitMeta}>
                    <UnitMetaItem icon="maximize-2" label={u.size} colors={colors} />
                    {u.bedrooms !== undefined && u.bedrooms > 0 && <UnitMetaItem icon="home" label={`${u.bedrooms} Bed`} colors={colors} />}
                    {u.floor && <UnitMetaItem icon="layers" label={`Floor ${u.floor}`} colors={colors} />}
                    {u.facing && <UnitMetaItem icon="compass" label={u.facing} colors={colors} />}
                    {u.isCorner && <UnitMetaItem icon="corner-up-right" label="Corner" colors={colors} />}
                    {u.isParkFacing && <UnitMetaItem icon="wind" label="Park Facing" colors={colors} />}
                  </View>
                  <Text style={[styles.unitPrice, { color: colors.foreground }]}>
                    PKR {formatPKR(u.price)}
                  </Text>
                  {u.status === 'Available' && (
                    <Pressable onPress={() => setInquiryOpen(true)}
                      style={({ pressed }) => [styles.unitEnquire, { ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.8 : 1 }]}>
                      <Text style={[styles.unitEnquireText, { color: colors.action }]}>Enquire about this unit</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}

            {/* static project units fallback */}
            {units.length === 0 && staticProject?.units.map((u) => (
              <View key={u.name} style={[styles.unitCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.unitTop}>
                  <View>
                    <Text style={[styles.unitNumber, { color: colors.foreground }]}>{u.name}</Text>
                    {u.bedrooms !== '—' && <Text style={[styles.unitType, { color: colors.mutedForeground }]}>{u.bedrooms} Bed · {u.bathrooms} Bath</Text>}
                  </View>
                  <NavyGradientSurface style={[styles.unitStatus, { backgroundColor: colors.tealSoft }]}>
                    <Text style={[styles.unitStatusText, { color: colors.teal }]}>Available</Text>
                  </NavyGradientSurface>
                </View>
                <View style={[styles.unitDivider, { backgroundColor: colors.border }]} />
                <View style={styles.unitMeta}>
                  <UnitMetaItem icon="maximize-2" label={u.area} colors={colors} />
                </View>
                <Text style={[styles.unitPrice, { color: colors.foreground }]}>{u.price}</Text>
                <Pressable onPress={() => setInquiryOpen(true)}
                  style={({ pressed }) => [styles.unitEnquire, { ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.8 : 1 }]}>
                  <Text style={[styles.unitEnquireText, { color: colors.action }]}>Enquire about this unit</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </AnimatedReveal>
      )}

      {/* ── PAYMENT PLAN ─────────────────────────────────────────────────── */}
      {payPlan && (
        <AnimatedReveal delay={100}>
          <View style={[styles.section, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Payment Plan</Text>
            <Text style={[styles.payPlanName, { color: colors.mutedForeground }]}>{payPlan.planName} — {payPlan.unitType}</Text>
            <View style={[styles.payCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {[
                { label: 'Total Price', value: fmtPKR(payPlan.totalPrice), highlight: true },
                { label: 'Booking Amount', value: fmtPKR(payPlan.bookingAmount) },
                { label: 'Down Payment', value: fmtPKR(payPlan.downPayment) },
                { label: 'Confirmation', value: fmtPKR(payPlan.confirmationAmount) },
                { label: 'Monthly Instalment', value: fmtPKR(payPlan.monthlyInstallment) },
                { label: 'Duration', value: payPlan.installmentCount > 0 ? `${payPlan.installmentCount} months` : '—' },
                { label: 'Possession Charges', value: fmtPKR(payPlan.possessionCharges) },
              ].filter((row) => row.value !== '—').map((row, i) => (
                <View key={row.label} style={[styles.payRow, i > 0 ? { borderTopWidth: 1, borderTopColor: colors.border } : {}]}>
                  <Text style={[styles.payRowLabel, { color: colors.mutedForeground }]}>{row.label}</Text>
                  <Text style={[styles.payRowValue, { color: row.highlight ? colors.action : colors.foreground, fontFamily: row.highlight ? 'Inter_700Bold' : 'Inter_600SemiBold' }]}>PKR {row.value}</Text>
                </View>
              ))}
            </View>
            <NavyGradientPressable onPress={() => setInquiryOpen(true)}
              style={({ pressed }) => [styles.payRequestBtn, { ...glassControlStyle(colors, 'gold'), opacity: pressed ? 0.85 : 1 }]}>
              <Text style={[styles.payRequestText, { color: colors.primaryActionForeground }]}>Request Full Payment Plan</Text>
              <Feather name="arrow-right" size={14} color={colors.primaryActionForeground} />
            </NavyGradientPressable>
          </View>
        </AnimatedReveal>
      )}

      {/* ── AMENITIES ─────────────────────────────────────────────────────── */}
      {amenities.length > 0 && (
        <AnimatedReveal delay={110}>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Project Amenities</Text>
            <View style={styles.amenitiesGrid}>
              {amenities.map((a) => (
                <View key={a} style={[styles.amenityChip, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <Feather name={(AMENITY_ICON[a] ?? 'check') as any} size={13} color={colors.primary} />
                  <Text style={[styles.amenityText, { color: colors.foreground }]}>{a}</Text>
                </View>
              ))}
            </View>
          </View>
        </AnimatedReveal>
      )}

      {/* static project features / key points */}
      {staticProject && (
        <AnimatedReveal delay={115}>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Key Features</Text>
            {staticProject.features.map((group) => (
              <View key={group.title} style={[styles.featureCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <Text style={[styles.featureTitle, { color: colors.foreground }]}>{group.title}</Text>
                {group.items.map((item) => (
                  <View key={item} style={styles.featureItem}>
                    <Feather name="check-circle" size={12} color={colors.teal} />
                    <Text style={[styles.featureText, { color: colors.mutedForeground }]}>{item}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </AnimatedReveal>
      )}

      {/* ── DEVELOPMENT PROGRESS ─────────────────────────────────────────── */}
      {devStatus && (
        <AnimatedReveal delay={120}>
          <View style={[styles.section, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Development Progress</Text>
            <View style={styles.progressRow}>
              <Text style={[styles.progressPct, { color: colors.action }]}>{progressPct(devStatus)}%</Text>
              <Text style={[styles.progressStatus, { color: colors.mutedForeground }]}>{devStatus}</Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View style={[styles.progressFill, { backgroundColor: colors.splashWhite, width: `${progressPct(devStatus)}%` as any }]} />
            </View>
            <View style={styles.milestones}>
              {MILESTONES.map((m, i) => {
                const done = i < milestonesComplete(devStatus);
                return (
                  <View key={m} style={styles.milestoneRow}>
                    <NavyGradientSurface style={[styles.milestoneIcon, { backgroundColor: done ? colors.tealSoft : colors.border }]}>
                      <Feather name={done ? 'check' : 'circle'} size={11} color={done ? colors.teal : colors.mutedForeground} />
                    </NavyGradientSurface>
                    <Text style={[styles.milestoneText, { color: done ? colors.foreground : colors.mutedForeground }]}>{m}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </AnimatedReveal>
      )}

      {/* ── LOCATION ─────────────────────────────────────────────────────── */}
      <AnimatedReveal delay={130}>
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Project Location</Text>
          <View style={styles.locationInfo}>
            <Feather name="map-pin" size={14} color={colors.primary} />
            <Text style={[styles.locationText, { color: colors.mutedForeground }]}>
              {devProject ? devProject.address || location : location}
            </Text>
          </View>
          {devProject?.nearbyLandmark ? (
            <Text style={[styles.nearbyText, { color: colors.mutedForeground }]}>
              Near: {devProject.nearbyLandmark}
            </Text>
          ) : null}
          {hasMap ? (
            <PinnedMapCard
              latitude={devProject?.latitude}
              longitude={devProject?.longitude}
              address={devProject?.address || displayLocation}
              colors={colors}
            />
          ) : (
            <View style={[styles.mapUnavailable, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Feather name="map" size={16} color={colors.marketplaceBlue} />
              <Text style={[styles.mapUnavailableText, { color: colors.mutedForeground }]}>
                A precise map pin has not been added for this project.
              </Text>
            </View>
          )}
          {directionsUrl ? (
            <Pressable onPress={openDirections}
              style={({ pressed }) => [styles.directionsBtn, { ...glassControlStyle(colors, 'selected'), opacity: pressed ? 0.8 : 1 }]}>
              <Feather name="navigation" size={14} color={colors.action} />
              <Text style={[styles.directionsBtnText, { color: colors.action }]}>Get Directions</Text>
            </Pressable>
          ) : null}
        </View>
      </AnimatedReveal>

    </ScrollView>

    {/* ── INQUIRY MODAL ────────────────────────────────────────────────── */}
    <ProjectInquiryModal
      visible={inquiryOpen}
      onClose={() => setInquiryOpen(false)}
      projectName={name}
      projectCity={displayLocation}
      projectPrice={devProject?.startingPrice ?? 0}
      projectApiId={devProject?.apiId}
      developer={developer}
      colors={colors}
      insets={insets}
    />

    {/* ── VISIT SCHEDULER MODAL ────────────────────────────────────────── */}
    <VisitSchedulerModal
      visible={visitOpen}
      onClose={() => setVisitOpen(false)}
      providerType="developer"
      providerId={developerId}
      projectTitle={name}
      contactPerson={developer}
      contactPhone={devProject?.projectOfficePhone ?? '03272569000'}
      location={displayLocation}
      buyerId={user?.id}
    />

    {/* ── GALLERY MODAL ────────────────────────────────────────────────── */}
    {/* ── INLINE GALLERY MODAL ─────────────────────────────────────── */}
    <Modal visible={galleryOpen} transparent animationType="fade" onRequestClose={() => setGalleryOpen(false)} statusBarTranslucent>
      <NavyGradientSurface style={{ flex: 1, backgroundColor: `${colors.marketplaceNavy}EE`, justifyContent: 'center', alignItems: 'center' }}>
        <NavyGradientPressable style={[{ position: 'absolute', top: (Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top) + 12, right: insets.right + 12, zIndex: 10, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }, glassControlStyle(colors, 'utility')]} onPress={() => setGalleryOpen(false)}>
          <Feather name="x" size={20} color={colors.marketplaceSurface} />
        </NavyGradientPressable>
        <Image
          source={photos[galleryIndex] ?? photos[0]}
          style={{
            width: galleryImageSize,
            height: galleryImageSize,
          }}
          resizeMode="contain"
        />
        {photos.length > 1 && (
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <NavyGradientPressable onPress={() => setGalleryIndex(Math.max(0, galleryIndex - 1))} style={[{ padding: 10 }, glassControlStyle(colors, 'utility')]}>
              <Feather name="chevron-left" size={24} color="#FFFDF7" />
            </NavyGradientPressable>
            <Text style={{ color: colors.marketplaceSurface, fontFamily: 'Inter_400Regular', fontSize: 13, paddingTop: 12 }}>{galleryIndex + 1} / {photos.length}</Text>
            <NavyGradientPressable onPress={() => setGalleryIndex(Math.min(photos.length - 1, galleryIndex + 1))} style={[{ padding: 10 }, glassControlStyle(colors, 'utility')]}>
              <Feather name="chevron-right" size={24} color="#FFFDF7" />
            </NavyGradientPressable>
          </View>
        )}
      </NavyGradientSurface>
    </Modal>
    </>
  );
}

function UnitMetaItem({ icon, label, colors }: { icon: string; label: string; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.metaItem}>
      <Feather name={icon as any} size={11} color={colors.mutedForeground} />
      <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:          { flex: 1 },
  loadingText:     { fontFamily: 'Inter_400Regular', fontSize: 14 },
  // Hero
  hero:            { height: 370, position: 'relative', overflow: 'hidden' },
  heroImage:       { width: '100%', height: '100%' },
  heroGradient:    { ...StyleSheet.absoluteFill },
  heroPlaceholder:{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  heroPlaceholderText: { fontFamily: 'Inter_500Medium', fontSize: 12, color: brandColors.light.splashWhite },
  heroTopRow:      { position: 'absolute', left: 18, right: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroTopRight:    { flexDirection: 'row', gap: 10 },
  heroRound:       { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0, 31, 63, 0.68)', alignItems: 'center', justifyContent: 'center' },
  heroBottom:      { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 18, paddingBottom: 20 },
  sampleBadge:     { alignSelf: 'flex-start', backgroundColor: '#FFFDF7', borderRadius: 5, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 8 },
  sampleText:      { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1, color: '#001F3F' },
  heroBrandLine:   { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  heroBrandAccent: { width: 16, height: 2, borderRadius: 1 },
  heroBrandText:   { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.3, color: brandColors.light.splashWhite },
  reviewedChip:    { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4, marginLeft: 4 },
  reviewedText:    { fontFamily: 'Inter_600SemiBold', fontSize: 8, color: brandColors.light.splashWhite },
  typeBadge:       { alignSelf: 'flex-start', backgroundColor: '#FFFDF7', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 8 },
  typeBadgeText:   { fontFamily: 'Inter_700Bold', fontSize: 10, color: '#001F3F', letterSpacing: 0.5 },
  heroName:        { fontFamily: 'Inter_700Bold', fontSize: 26, color: '#FFFDF7', letterSpacing: -0.5, marginBottom: 6 },
  heroDevRow:      { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 },
  heroDevText:     { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: brandColors.light.splashWhite },
  heroLocRow:      { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroLocText:     { fontFamily: 'Inter_400Regular', fontSize: 12, color: 'rgba(255, 253, 247, 0.85)' },
  photoCount:      { position: 'absolute', top: 16, right: 18, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0, 31, 63, 0.68)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  photoCountText:  { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: '#FFFDF7' },
  // CTA bar
  ctaBar:          { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1 },
  priceLabel:      { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1 },
  priceText:       { fontFamily: 'Inter_700Bold', fontSize: 16, marginTop: 2 },
  enquireBtn:      { borderRadius: 12, paddingHorizontal: 18, paddingVertical: 9 },
  enquireBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  // Quick actions
  quickActions:    { flexDirection: 'row', paddingVertical: 14, borderBottomWidth: 1 },
  quickAction:     { flex: 1, alignItems: 'center', gap: 6 },
  quickIcon:       { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  quickLabel:      { fontFamily: 'Inter_400Regular', fontSize: 10 },
  // Sections
  section:         { padding: 18 },
  sectionTitle:    { fontFamily: 'Inter_700Bold', fontSize: 18, marginBottom: 12, letterSpacing: -0.2 },
  sectionEyebrow:  { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1, marginBottom: 10 },
  desc:            { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginBottom: 16 },
  // Stats grid
  statsGrid:       { borderRadius: 14, overflow: 'hidden', marginBottom: 14 },
  statCell:        { width: '50%', padding: 14 },
  statVal:         { fontFamily: 'Inter_700Bold', fontSize: 18, marginBottom: 3 },
  statLabel:       { fontFamily: 'Inter_400Regular', fontSize: 11 },
  // Badges
  badgesRow:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusChip:      { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5 },
  statusChipText:  { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.3 },
  accentForeground:{ color: '#001F3F' },
  // Developer card
  devCard:         { marginHorizontal: 18, marginBottom: 4, borderRadius: 16, padding: 16 },
  devCardRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  devAvatar:       { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  devAvatarText:   { fontFamily: 'Inter_700Bold', fontSize: 16, color: '#FFFDF7' },
  devNameRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  devName:         { fontFamily: 'Inter_700Bold', fontSize: 14 },
  devType:         { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  viewDevBtn:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingVertical: 9 },
  viewDevText:     { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  // Gallery
  galleryThumb:    { width: 160, height: 110, borderRadius: 12, borderWidth: 1 },
  // Units
  filterTab:       { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  filterTabText:   { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  unitCard:        { borderRadius: 14, padding: 14, marginBottom: 10 },
  unitTop:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  unitNumber:      { fontFamily: 'Inter_700Bold', fontSize: 14 },
  unitType:        { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  unitStatus:      { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  unitStatusText:  { fontFamily: 'Inter_700Bold', fontSize: 10 },
  unitDivider:     { height: 1, marginVertical: 10 },
  unitMeta:        { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  metaItem:        { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText:        { fontFamily: 'Inter_400Regular', fontSize: 11 },
  unitPrice:       { fontFamily: 'Inter_700Bold', fontSize: 16, marginBottom: 10 },
  unitEnquire:     { borderWidth: 1, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  unitEnquireText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  // Payment plan
  payPlanName:     { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: -6, marginBottom: 12 },
  payCard:         { borderRadius: 14, overflow: 'hidden', marginBottom: 14 },
  payRow:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  payRowLabel:     { fontFamily: 'Inter_400Regular', fontSize: 12 },
  payRowValue:     { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  payRequestBtn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, paddingVertical: 11 },
  payRequestText:  { fontFamily: 'Inter_700Bold', fontSize: 13 },
  // Amenities
  amenitiesGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amenityChip:     { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 8 },
  amenityText:     { fontFamily: 'Inter_400Regular', fontSize: 12 },
  // Static features
  featureCard:     { borderRadius: 12, padding: 14, marginBottom: 10 },
  featureTitle:    { fontFamily: 'Inter_600SemiBold', fontSize: 13, marginBottom: 10 },
  featureItem:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 },
  featureText:     { fontFamily: 'Inter_400Regular', fontSize: 12 },
  // Progress
  progressRow:     { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 10 },
  progressPct:     { fontFamily: 'Inter_700Bold', fontSize: 32 },
  progressStatus:  { fontFamily: 'Inter_400Regular', fontSize: 13 },
  progressTrack:   { height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 18 },
  progressFill:    { height: '100%', borderRadius: 3 },
  milestones:      { gap: 10 },
  milestoneRow:    { flexDirection: 'row', alignItems: 'center', gap: 10 },
  milestoneIcon:   { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  milestoneText:   { fontFamily: 'Inter_400Regular', fontSize: 13 },
  // Location
  locationInfo:    { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  locationText:    { fontFamily: 'Inter_400Regular', fontSize: 13, flex: 1 },
  nearbyText:      { fontFamily: 'Inter_400Regular', fontSize: 12, marginBottom: 12 },
  mapUnavailable:  { minHeight: 64, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  mapUnavailableText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  directionsBtn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderRadius: 12, paddingVertical: 10, marginTop: 12 },
  directionsBtnText:{ fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});
