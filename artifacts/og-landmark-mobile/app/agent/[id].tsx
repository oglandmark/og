/**
 * Agent Professional Profile — public buyer-facing view of a verified agent.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Image, Linking, Modal, Platform, Pressable,
  ScrollView, Share, StyleSheet, View,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { BrandMark } from '@/components/BrandMark';
import { useAuth } from '@/context/AuthContext';
import { apiAgentToSample, SampleAgent } from '@/lib/agentsData';
import { getAgents } from '@/lib/api';
import { addInquiry } from '@/lib/inquiriesStore';
import { getMyListings, UserListing } from '@/lib/listingsStore';
import { PropertyCard } from '@/components/PropertyCard';
import { properties } from '@/lib/properties';
import { filterVisibleDemoProperties, isAdminApprovedProperty } from '@/lib/demoPropertyVisibility';
import { useDemoPropertyVisibility } from '@/context/DemoPropertyVisibilityContext';
import VisitSchedulerModal from '@/components/VisitSchedulerModal';
import { PUBLIC_CONTACT_PHONE_E164, publicWhatsAppUrl } from '@/lib/publicContact';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

// ── Contact Modal ─────────────────────────────────────────────────────────────

function ContactModal({
  visible, onClose, agent, colors, insets,
}: {
  visible: boolean; onClose: () => void; agent: AgentProfile;
  colors: ReturnType<typeof useColors>; insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  const [message, setMessage] = useState('');
  const [inquiryType, setInquiryType] = useState('Property Information');
  const [sending, setSending] = useState(false);
  const [sent, setSent]       = useState(false);

  const types = ['Buying', 'Renting', 'Property Information', 'Schedule Visit', 'Make an Offer'];

  const handleSend = async () => {
    if (!message.trim()) {
      Alert.alert('Message Required', 'Please enter a message.');
      return;
    }
    setSending(true);
    try {
      await addInquiry({
        propertyId:    0,
        propertyTitle: `Business Associate Inquiry — ${agent.displayName}`,
        propertyType:  inquiryType,
        propertyCity:  agent.areas[0] ?? 'Okara',
        propertyPrice: 0,
        agentName:     agent.displayName,
        message:       `Inquiry Type: ${inquiryType}\n\n${message.trim()}`,
      });
      setSent(true);
    } catch {
      Alert.alert('Error', 'Could not send inquiry. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleClose = () => { setSent(false); setMessage(''); onClose(); };

  if (!visible) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <View style={[cm.overlay, { backgroundColor: popupScrimColor(colors) }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <PopupGlassSurface colors={colors} style={[cm.sheet, { paddingBottom: insets.bottom + 16 }]} radius={26} motion="sheet">
          <View style={[cm.handle, { backgroundColor: colors.border }]} />
          {sent ? (
            <View style={cm.successWrap}>
              <NavyGradientSurface style={[cm.successIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                <Feather name="check-circle" size={36} color={colors.marketplaceBlue} />
              </NavyGradientSurface>
              <Text style={[cm.successTitle, { color: colors.foreground }]}>Inquiry Sent!</Text>
              <Text style={[cm.successDesc, { color: colors.mutedForeground }]}>
                {agent.displayName} will respond to your inquiry shortly. Check Profile → My Inquiries for status updates.
              </Text>
              <NavyGradientPressable onPress={handleClose} style={[cm.doneBtn, glassControlStyle(colors, 'success')]}>
                <Text style={[cm.doneBtnText, { color: colors.successForeground }]}>Done</Text>
              </NavyGradientPressable>
            </View>
          ) : (
            <>
              <View style={cm.header}>
                <Text style={[cm.title, { color: colors.foreground }]}>Contact Business Associate</Text>
                <Pressable onPress={handleClose} style={[cm.closeBtn, glassControlStyle(colors, 'secondary')]}>
                  <Feather name="x" size={16} color={colors.mutedForeground} />
                </Pressable>
              </View>
              <Text style={[cm.label, { color: colors.mutedForeground }]}>INQUIRY TYPE</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
                {types.map((t) => (
                  <Pressable key={t} onPress={() => setInquiryType(t)}
                    style={[cm.typeChip, glassControlStyle(colors, inquiryType === t ? 'selected' : 'secondary')]}>
                    <Text style={[cm.typeChipText, { color: inquiryType === t ? colors.selectionForeground : colors.mutedForeground }]}>{t}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={[cm.label, { color: colors.mutedForeground }]}>MESSAGE</Text>
              <TextInput value={message} onChangeText={setMessage} multiline numberOfLines={4}
                placeholder="Tell the Business Associate what you're looking for…"
                placeholderTextColor={colors.mutedForeground}
                style={[cm.input, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]} />
              <View style={cm.actions}>
                <Pressable onPress={() => Linking.openURL(publicWhatsAppUrl(`Hello, I found your profile on OG Landmark.`))
                } style={[cm.altBtn, glassControlStyle(colors, 'secondary')]}>
                  <Feather name="message-circle" size={15} color={colors.marketplaceNavy} />
                  <Text style={[cm.altBtnText, { color: colors.marketplaceNavy }]}>WhatsApp</Text>
                </Pressable>
                <NavyGradientPressable onPress={handleSend} disabled={sending}
                  style={[cm.sendBtn, { ...glassControlStyle(colors, 'gold'), opacity: sending ? 0.7 : 1 }]}>
                  <Text style={[cm.sendBtnText, { color: colors.primaryActionForeground }]}>{sending ? 'Sending…' : 'Send Inquiry'}</Text>
                  <Feather name="send" size={14} color={colors.primaryActionForeground} />
                </NavyGradientPressable>
              </View>
            </>
          )}
        </PopupGlassSurface>
      </View>
    </Modal>
  );
}

const cm = StyleSheet.create({
  overlay:    { flex: 1, justifyContent: 'flex-end' },
  sheet:      { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingHorizontal: 18 },
  handle:     { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  title:      { fontFamily: 'Inter_700Bold', fontSize: 20 },
  closeBtn:   { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  label:      { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1, marginBottom: 8 },
  typeChip:   { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  typeChipText:{ fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  input:      { borderWidth: 1, borderRadius: 14, padding: 13, fontFamily: 'Inter_400Regular', fontSize: 13, minHeight: 100, textAlignVertical: 'top', marginBottom: 16 },
  actions:    { flexDirection: 'row', gap: 10, marginBottom: 4 },
  altBtn:     { flex: 0.7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 14, paddingVertical: 9 },
  altBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  sendBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, paddingVertical: 9 },
  sendBtnText:{ fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  successWrap:  { alignItems: 'center', paddingVertical: 28, gap: 12, paddingHorizontal: 8 },
  successIcon:  { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  successTitle: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  successDesc:  { fontFamily: 'Inter_400Regular', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  doneBtn:      { borderRadius: 14, paddingHorizontal: 40, paddingVertical: 9, marginTop: 8 },
  doneBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});

// ── Agent profile type (unified for sample + real agents) ────────────────────

type AgentProfile = {
  id: string;
  displayName: string;
  initials: string;
  profileImage?: SampleAgent['profileImage'];
  coverPhoto?: string;
  profilePhone?: string;
  email?: string;
  city?: string;
  agency: string;
  verified: boolean;
  years: number;
  listings: number;
  areas: string[];
  color: string;
  phone: string;
  specialties: string[];
  about: string;
  isSample: boolean;
};

function toProfile(a: SampleAgent, isSample = false): AgentProfile {
  return { ...a, displayName: a.displayName, isSample };
}

function ProfileSectionHeading({ title, colors }: { title: string; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.sectionHeading}>
      <View style={[styles.sectionAccent, { backgroundColor: colors.marketplaceGold }]} />
      <Text style={[styles.sectionTitle, { color: colors.marketplaceNavy }]}>{title}</Text>
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function AgentProfileScreen() {
  const { hiddenDemoPropertyIds } = useDemoPropertyVisibility();
  const colors  = useColors();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { user } = useAuth();
  const { id }  = useLocalSearchParams<{ id: string }>();
  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);

  const [contactOpen,   setContactOpen]   = useState(false);
  const [visitOpen,     setVisitOpen]     = useState(false);
  const [agentListings, setAgentListings] = useState<UserListing[]>([]);
  const [activeTab,     setActiveTab]     = useState<'For Sale' | 'For Rent' | 'Featured'>('For Sale');
  const [managedAgent, setManagedAgent] = useState<SampleAgent | null>(null);
  const [agentLoading, setAgentLoading] = useState(true);
  const [failedPhotoSourceKey, setFailedPhotoSourceKey] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    let loading = false;
    setAgentLoading(true);
    const refreshAgent = async () => {
      if (!active || loading) return;
      loading = true;
      try {
        const records = await getAgents();
        if (!active) return;
        const record = records.find((item) => String(item.id) === String(id));
        setManagedAgent(record ? apiAgentToSample(record) : null);
      } catch {
        // Keep the last successful profile visible if a background refresh fails.
      } finally {
        loading = false;
        if (active) setAgentLoading(false);
      }
    };
    void refreshAgent();
    const interval = setInterval(() => void refreshAgent(), 15_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [id]));

  // Resolve from the admin-managed directory first, then support the logged-in
  // agent's private profile route as before.
  const agent: AgentProfile | null = managedAgent
    ? toProfile(managedAgent)
    : user?.role === 'agent'
    ? {
        id: user.id,
        displayName: user.name ?? 'Business Associate',
        initials: (user.name ?? 'A').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
         coverPhoto: user.coverPhoto ?? undefined,
        agency: user.agencyName ?? 'Agency',
        verified: user.verificationStatus === 'verified',
        years: Number(user.yearsExperience ?? 0),
        listings: 0,
        areas: user.areasServed ?? [],
        color: colors.marketplaceNavy,
        phone: user.phone ?? '',
        specialties: user.specializations ?? [],
        about: '',
        isSample: false,
      }
    : null;

  useEffect(() => {
    (async () => {
      if (!agent) return;
      // Load listings posted by this agent (matched by name or userId)
      const all = await getMyListings(user?.id ?? id ?? '');
      setAgentListings(all.filter(isAdminApprovedProperty));
    })();
  }, [id]);

  if (agentLoading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.marketplaceCanvas, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={[styles.notFoundText, { color: colors.marketplaceMuted }]}>Loading Business Associate profile…</Text>
      </View>
    );
  }

  if (!agent) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.marketplaceCanvas, alignItems: 'center', justifyContent: 'center' }]}>
        <Feather name="user-x" size={36} color={colors.marketplaceMuted} style={{ marginBottom: 14 }} />
        <Text style={[styles.notFoundText, { color: colors.marketplaceMuted }]}>Business Associate profile not found.</Text>
        <NavyGradientPressable onPress={() => router.back()} style={[styles.backBtn, glassControlStyle(colors, 'utility')]}>
          <Text style={[styles.backBtnText, { color: colors.actionForeground }]}>Go Back</Text>
        </NavyGradientPressable>
      </View>
    );
  }

  const saleListings   = agentListings.filter((l) => l.status === 'For Sale');
  const rentListings   = agentListings.filter((l) => l.status === 'For Rent');
  const matchedProps   = filterVisibleDemoProperties(
    properties.filter((p) => p.agent === agent.displayName || p.agent === agent.agency),
    hiddenDemoPropertyIds,
  );
  const profileSectionStyle = {
    backgroundColor: colors.marketplaceSurface,
    shadowColor: colors.marketplaceNavy,
    shadowOpacity: 0.035,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  };

  return (
    <>
    <ScrollView style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      showsVerticalScrollIndicator={false}>

      {/* ── HEADER ────────────────────────────────────────────────────── */}
      <NavyGradientSurface style={[styles.header, { backgroundColor: colors.marketplaceNavy }]}>
        {agent.coverPhoto ? (
          <Image source={{ uri: agent.coverPhoto }} style={styles.coverImage} resizeMode="cover" />
        ) : null}
        <LinearGradient
          colors={[colors.marketplacePhotoOverlay, colors.marketplaceHeroBottom]}
          locations={[0.08, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={[styles.heroTopBar, { top: topInset + 10 }]}>
          <NavyGradientPressable testID="agent-profile-back" onPress={() => router.back()} style={({ pressed }) => [styles.heroIconButton, { opacity: pressed ? 0.65 : 1 }]} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
            <Feather name="arrow-left" size={19} color={colors.marketplaceSurface} />
          </NavyGradientPressable>
          <BrandMark inverse compact showName={false} markSize={26} />
          <NavyGradientPressable
            testID="agent-profile-share"
            onPress={() => Share.share({ message: `${agent.displayName} — ${agent.agency}\nVerified Business Associate on OG Landmark`, title: agent.displayName })}
            style={({ pressed }) => [styles.heroIconButton, { opacity: pressed ? 0.65 : 1 }]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Share ${agent.displayName}'s profile`}
          >
            <Feather name="share-2" size={17} color={colors.marketplaceSurface} />
          </NavyGradientPressable>
        </View>
        <View style={styles.heroCopy}>
          <View style={styles.heroKicker}>
            <View style={[styles.heroKickerDot, { backgroundColor: colors.marketplaceGold }]} />
            <Text style={[styles.heroKickerText, { color: colors.marketplaceSurface }]}>OG LANDMARK · BUSINESS ASSOCIATE PROFILE</Text>
          </View>
          <Text style={[styles.heroSubcopy, { color: colors.marketplaceSurface }]}>Local property expertise, connected.</Text>
        </View>
      </NavyGradientSurface>

      <View style={[styles.profileCard, profileSectionStyle]}>
        <View style={[styles.avatarWrap, { borderColor: colors.marketplaceSurface }]}>
          <View style={[styles.avatar, { backgroundColor: agent.color, borderColor: colors.marketplaceGold }]}>
            {agent.profileImage && failedPhotoSourceKey !== JSON.stringify(agent.profileImage) ? (
              <Image
                key={JSON.stringify(agent.profileImage)}
                source={agent.profileImage}
                style={styles.avatarImage}
                onError={() => setFailedPhotoSourceKey(JSON.stringify(agent.profileImage))}
              />
            ) : (
              <Text style={[styles.avatarInitials, { color: colors.marketplaceSurface }]}>{agent.initials}</Text>
            )}
          </View>
          {agent.verified ? (
            <View style={[styles.verifiedDot, { backgroundColor: colors.marketplaceGold, borderColor: colors.marketplaceSurface }]}>
              <Feather name="check" size={12} color={colors.marketplaceNavy} />
            </View>
          ) : null}
        </View>
        <View style={styles.identityBadges}>
          {agent.verified ? (
            <View style={[styles.verifiedBadge, { backgroundColor: colors.marketplaceLightBlue }]}>
              <Feather name="shield" size={13} color={colors.marketplaceBlue} />
              <Text style={[styles.verifiedText, { color: colors.marketplaceNavy }]}>Verified Business Associate</Text>
            </View>
          ) : null}
          {agent.isSample ? (
            <View style={[styles.sampleBadge, { backgroundColor: colors.marketplaceSegment }]}>
              <Text style={[styles.sampleText, { color: colors.marketplaceMuted }]}>SAMPLE DATA</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.agentName, { color: colors.marketplaceNavy }]}>{agent.displayName}</Text>
        <Text style={[styles.agentAgency, { color: colors.marketplaceMuted }]}>{agent.agency}</Text>
        {agent.city ? (
          <View style={styles.identityLocation}>
            <Feather name="map-pin" size={13} color={colors.marketplaceBlue} />
            <Text style={[styles.identityLocationText, { color: colors.marketplaceMuted }]}>{agent.city}</Text>
          </View>
        ) : null}
      </View>

      {(agent.profilePhone || agent.email) ? (
        <View style={[styles.detailsCard, profileSectionStyle]}>
          <ProfileSectionHeading title="Profile details" colors={colors} />
          {agent.profilePhone ? (
            <View style={styles.detailRow}>
              <View style={[styles.detailIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                <Feather name="phone" size={15} color={colors.marketplaceBlue} />
              </View>
              <View style={styles.detailCopy}>
                <Text style={[styles.detailLabel, { color: colors.marketplaceMuted }]}>PHONE</Text>
                <Text style={[styles.detailValue, { color: colors.marketplaceNavy }]}>{agent.profilePhone}</Text>
              </View>
            </View>
          ) : null}
          {agent.email ? (
            <View style={styles.detailRow}>
              <View style={[styles.detailIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                <Feather name="mail" size={15} color={colors.marketplaceBlue} />
              </View>
              <View style={styles.detailCopy}>
                <Text style={[styles.detailLabel, { color: colors.marketplaceMuted }]}>EMAIL</Text>
                <Text style={[styles.detailValue, { color: colors.marketplaceNavy }]}>{agent.email}</Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* ── ACTION BUTTONS ─────────────────────────────────────────────── */}
      <View style={[styles.actionsCard, profileSectionStyle]}>
        {[
          { icon: 'phone', label: 'Call', color: colors.marketplaceBlue, onPress: () => Linking.openURL(`tel:${PUBLIC_CONTACT_PHONE_E164}`) },
          { icon: 'message-circle', label: 'WhatsApp', color: colors.marketplaceWhatsApp, onPress: () => Linking.openURL(publicWhatsAppUrl(`Hello, I found your profile on OG Landmark.`)) },
          { icon: 'calendar', label: 'Schedule', color: colors.marketplaceGold, onPress: () => setVisitOpen(true) },
          { icon: 'send', label: 'Enquire', color: colors.marketplaceNavy, onPress: () => setContactOpen(true) },
        ].map((a) => (
          <Pressable
            key={a.label}
            testID={`agent-profile-action-${a.label.toLowerCase()}`}
            onPress={a.onPress}
            accessibilityRole="button"
            accessibilityLabel={`${a.label} ${agent.displayName}`}
            style={({ pressed }) => [styles.actionBtn, { opacity: pressed ? 0.74 : 1 }]}
          >
            <View style={[styles.actionIcon, { backgroundColor: a.color + '18' }]}>
              <Feather name={a.icon as any} size={18} color={a.color} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.marketplaceMuted }]}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* ── PERFORMANCE STATS ─────────────────────────────────────────── */}
      <View style={[styles.statsCard, profileSectionStyle]}>
        {[
          { value: String(agent.years),   label: 'Years\nExperience' },
          { value: String(agent.listings), label: 'Active\nListings' },
          { value: agent.areas.length > 0 ? String(agent.areas.length) : '—', label: 'Areas\nServed' },
          { value: '< 1hr', label: 'Response\nTime' },
        ].map((s, i, arr) => (
          <View key={s.label} style={[styles.statItem, i < arr.length - 1 ? { borderRightWidth: 1, borderRightColor: colors.marketplaceBorder } : {}]}>
            <Text style={[styles.statVal, { color: i === 3 ? colors.marketplaceBlue : colors.marketplaceNavy }]}>{s.value}</Text>
            <Text style={[styles.statLabel, { color: colors.marketplaceMuted }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* ── ABOUT ─────────────────────────────────────────────────────── */}
      {agent.about ? (
        <View style={[styles.section, profileSectionStyle]}>
          <ProfileSectionHeading title="About" colors={colors} />
          <Text style={[styles.aboutText, { color: colors.marketplaceMuted }]}>{agent.about}</Text>
        </View>
      ) : null}

      {/* ── SPECIALTIES ───────────────────────────────────────────────── */}
      {agent.specialties.length > 0 && (
        <View style={[styles.section, profileSectionStyle]}>
          <ProfileSectionHeading title="Specialties" colors={colors} />
          <View style={styles.tagRow}>
            {agent.specialties.map((s) => (
              <View key={s} style={[styles.tag, { backgroundColor: colors.marketplaceLightBlue }]}>
                <Feather name="tag" size={10} color={colors.marketplaceBlue} />
                <Text style={[styles.tagText, { color: colors.marketplaceNavy }]}>{s}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ── AREAS SERVED ──────────────────────────────────────────────── */}
      {agent.areas.length > 0 && (
        <View style={[styles.areaCard, profileSectionStyle]}>
          <View style={styles.areaHeader}>
            <View style={[styles.areaIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
              <Feather name="map-pin" size={14} color={colors.marketplaceBlue} />
            </View>
            <Text style={[styles.areaTitle, { color: colors.marketplaceNavy }]}>Areas Served</Text>
          </View>
          <View style={styles.tagRow}>
            {agent.areas.map((a) => (
              <View key={a} style={[styles.areaChip, { backgroundColor: colors.marketplaceInput }]}>
                <Text style={[styles.areaChipText, { color: colors.marketplaceNavy }]}>{a}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ── VERIFICATION INFO ─────────────────────────────────────────── */}
      {agent.verified && (
        <NavyGradientSurface style={[styles.verCard, { backgroundColor: colors.marketplaceNavy }]}>
          <View style={styles.verHeader}>
            <View style={[styles.verIcon, { backgroundColor: `${colors.marketplaceGold}24` }]}>
              <Feather name="shield" size={16} color={colors.marketplaceGold} />
            </View>
            <Text style={[styles.verTitle, { color: colors.marketplaceSurface }]}>Why is this Business Associate verified?</Text>
          </View>
          {['Identity verified', 'Contact information verified', 'Agency information reviewed', 'Professional credentials reviewed', 'Listings quality checked'].map((c) => (
            <View key={c} style={styles.verItem}>
              <Feather name="check-circle" size={13} color={colors.marketplaceGold} />
              <Text style={[styles.verItemText, { color: colors.marketplaceSurface }]}>{c}</Text>
            </View>
          ))}
        </NavyGradientSurface>
      )}

      {/* ── CLIENT REVIEWS ────────────────────────────────────────────── */}
      <View style={[styles.section, profileSectionStyle]}>
        <ProfileSectionHeading title="Client Reviews" colors={colors} />
        {[
          { name: 'Tariq Mehmood', rating: 5, date: 'Mar 2025', text: 'Excellent service. Helped me find the right property in Okara within my budget. Very professional and responsive.' },
          { name: 'Amna Siddiqui', rating: 5, date: 'Jan 2025', text: 'Very knowledgeable about local property prices. Handled all the paperwork smoothly. Highly recommended.' },
          { name: 'Zulfiqar Bhatti', rating: 4, date: 'Nov 2024', text: 'Good experience overall. Arranged multiple viewings and was patient with our requirements.' },
        ].map((rev, i) => (
          <View key={i} style={[styles.reviewCard, { backgroundColor: colors.marketplaceInput }]}>
            <View style={styles.reviewHeader}>
              <View style={[styles.reviewAvatar, { backgroundColor: colors.marketplaceLightBlue }]}>
                <Text style={[styles.reviewInitial, { color: colors.marketplaceBlue }]}>{rev.name[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewName, { color: colors.marketplaceNavy }]}>{rev.name}</Text>
                <Text style={[styles.reviewDate, { color: colors.marketplaceMuted }]}>{rev.date}</Text>
              </View>
              <View style={styles.starRow}>
                {Array.from({ length: 5 }).map((_, s) => (
                  <Feather key={s} name="star" size={10} color={s < rev.rating ? colors.marketplaceGold : colors.marketplaceBorder} />
                ))}
              </View>
            </View>
            <Text style={[styles.reviewText, { color: colors.marketplaceMuted }]}>{rev.text}</Text>
          </View>
        ))}
        <View style={styles.reviewSample}>
          <Feather name="info" size={12} color={colors.marketplaceBlue} />
          <Text style={[styles.reviewSampleText, { color: colors.marketplaceMuted }]}>Sample reviews — live reviews will appear as verified clients submit feedback.</Text>
        </View>
      </View>

      {/* ── LISTINGS ──────────────────────────────────────────────────── */}
      <View style={[styles.section, profileSectionStyle]}>
        <ProfileSectionHeading title="Business Associate Listings" colors={colors} />

        {/* tab bar */}
        <View style={[styles.tabBar, { backgroundColor: colors.marketplaceSegment, borderColor: colors.marketplaceBorder }]}>
          {(['For Sale', 'For Rent', 'Featured'] as const).map((t) => (
            <Pressable
              key={t}
              testID={`agent-listings-tab-${t.toLowerCase().replaceAll(' ', '-')}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === t }}
              accessibilityLabel={`${t} listings`}
              onPress={() => setActiveTab(t)}
              style={({ pressed }) => [styles.tabItem, { opacity: pressed ? 0.84 : 1 }]}
            >
              {activeTab === t ? (
                <NavyGradientSurface
                  style={[
                    styles.tabContent,
                    { backgroundColor: colors.authActionStart },
                  ]}
                >
                  <Feather
                    name={t === 'For Sale' ? 'tag' : t === 'For Rent' ? 'key' : 'star'}
                    size={13}
                    color={colors.primaryActionForeground}
                  />
                  <Text style={[styles.tabText, { color: colors.primaryActionForeground }]} numberOfLines={1}>
                    {t}
                  </Text>
                </NavyGradientSurface>
              ) : (
                <View style={styles.tabContent}>
                  <Feather
                    name={t === 'For Sale' ? 'tag' : t === 'For Rent' ? 'key' : 'star'}
                    size={13}
                    color={colors.marketplaceMuted}
                  />
                  <Text style={[styles.tabText, { color: colors.marketplaceMuted }]} numberOfLines={1}>
                    {t}
                  </Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>

        {/* listings from static properties matched by agent name */}
        {matchedProps.length > 0 ? (
          matchedProps
            .filter((p) => {
              if (activeTab === 'For Sale')  return p.status === 'For Sale';
              if (activeTab === 'For Rent')  return p.status === 'For Rent';
              return p.featured;
            })
            .map((p) => <PropertyCard key={p.id} property={p} />)
        ) : (
          <View style={[styles.emptyListings, { backgroundColor: colors.marketplaceInput }]}>
            <Feather name="home" size={28} color={colors.marketplaceMuted} style={{ marginBottom: 10 }} />
            <Text style={[styles.emptyTitle, { color: colors.marketplaceNavy }]}>No listings yet</Text>
            <Text style={[styles.emptyDesc, { color: colors.marketplaceMuted }]}>
              This Business Associate's active listings will appear here once available.
            </Text>
          </View>
        )}
      </View>

      {/* ── CONTACT CTA ───────────────────────────────────────────────── */}
        <View style={[styles.footerCTA, { backgroundColor: colors.marketplaceSurface }]}>
        <Pressable testID="agent-profile-call-cta" onPress={() => Linking.openURL(`tel:${PUBLIC_CONTACT_PHONE_E164}`)}
          style={({ pressed }) => [{ ...styles.callBtn, ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.8 : 1 }]}>
          <Feather name="phone" size={16} color={colors.action} />
          <Text style={[styles.callBtnText, { color: colors.action }]}>Call Business Associate</Text>
        </Pressable>
        <NavyGradientPressable testID="agent-profile-inquiry-cta" onPress={() => setContactOpen(true)}
          style={({ pressed }) => [{ ...styles.enquireBtn, ...glassControlStyle(colors, 'gold'), opacity: pressed ? 0.85 : 1 }]}>
          <Text style={[styles.enquireBtnText, { color: colors.primaryActionForeground }]}>Send Inquiry</Text>
          <Feather name="arrow-up-right" size={16} color={colors.primaryActionForeground} />
        </NavyGradientPressable>
      </View>

    </ScrollView>

    <ContactModal
      visible={contactOpen}
      onClose={() => setContactOpen(false)}
      agent={agent}
      colors={colors}
      insets={insets}
    />
    <VisitSchedulerModal
      visible={visitOpen}
      onClose={() => setVisitOpen(false)}
      providerType="agent"
      providerId={agent.id}
      projectTitle={`Viewing with ${agent.displayName}`}
      contactPerson={agent.displayName}
      contactPhone={PUBLIC_CONTACT_PHONE_E164}
      location={agent.areas[0] ?? 'Okara'}
      buyerId={user?.id}
    />
    </>
  );
}

const styles = StyleSheet.create({
  screen:         { flex: 1 },
  notFoundText:   { fontFamily: 'Inter_400Regular', fontSize: 15, marginBottom: 20 },
  backBtn:        { borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  backBtnText:    { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  // Branded hero
  header:         { height: 286, paddingHorizontal: 18, paddingBottom: 28, justifyContent: 'flex-end', overflow: 'hidden', borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  coverImage:     { ...StyleSheet.absoluteFill },
  heroTopBar:     { position: 'absolute', left: 18, right: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroIconButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  heroCopy:       { gap: 9 },
  heroKicker:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroKickerDot:  { width: 7, height: 7, borderRadius: 4 },
  heroKickerText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.35 },
  heroSubcopy:    { fontFamily: 'Inter_500Medium', fontSize: 14, opacity: 0.9 },
  profileCard:    { position: 'relative', marginHorizontal: 18, marginTop: -36, borderRadius: 24, paddingHorizontal: 18, paddingTop: 56, paddingBottom: 18, shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  avatarWrap:     { position: 'absolute', top: -48, left: 18, width: 96, height: 96, borderRadius: 31, borderWidth: 4, padding: 3 },
  avatar:         { flex: 1, borderRadius: 25, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  avatarImage:    { width: '100%', height: '100%', borderRadius: 22 },
  avatarInitials: { fontFamily: 'Inter_700Bold', fontSize: 32 },
  verifiedDot:    { position: 'absolute', bottom: -3, right: -4, width: 27, height: 27, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  identityBadges: { minHeight: 25, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7, marginBottom: 8 },
  agentName:      { fontFamily: 'Inter_700Bold', fontSize: 25, lineHeight: 30, letterSpacing: -0.5 },
  agentAgency:    { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, marginTop: 2 },
  identityLocation:{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  identityLocationText:{ fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  verifiedBadge:  { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  verifiedText:   { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  sampleBadge:    { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6 },
  sampleText:     { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.8 },
  // Profile details
  detailsCard:    { marginHorizontal: 18, marginTop: 14, borderRadius: 20, padding: 16, gap: 13 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14 },
  sectionAccent:  { width: 4, height: 19, borderRadius: 2 },
  sectionTitle:   { fontFamily: 'Inter_700Bold', fontSize: 17, letterSpacing: -0.25 },
  detailRow:      { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detailIcon:     { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  detailCopy:     { flex: 1, minWidth: 0, gap: 2 },
  detailLabel:    { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1 },
  detailValue:    { fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 18 },
  // Actions
  actionsCard:    { flexDirection: 'row', marginHorizontal: 18, marginTop: 14, paddingHorizontal: 8, paddingVertical: 14, borderRadius: 20, justifyContent: 'space-between' },
  actionBtn:      { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 7 },
  actionIcon:     { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionLabel:    { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  // Stats
  statsCard:      { flexDirection: 'row', marginHorizontal: 18, marginTop: 14, borderRadius: 20, overflow: 'hidden' },
  statItem:       { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 16, paddingHorizontal: 3 },
  statVal:        { fontFamily: 'Inter_700Bold', fontSize: 20 },
  statLabel:      { fontFamily: 'Inter_500Medium', fontSize: 9, textAlign: 'center', marginTop: 4, lineHeight: 13 },
  // Sections
  section:        { marginHorizontal: 18, marginTop: 14, borderRadius: 20, padding: 16 },
  aboutText:      { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20 },
  // Specialties
  tagRow:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag:            { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8 },
  tagText:        { fontFamily: 'Inter_400Regular', fontSize: 12 },
  // Areas
  areaCard:       { marginHorizontal: 18, marginTop: 14, borderRadius: 20, padding: 16 },
  areaHeader:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  areaIcon:       { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  areaTitle:      { fontFamily: 'Inter_700Bold', fontSize: 16 },
  areaChip:       { borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8 },
  areaChipText:   { fontFamily: 'Inter_400Regular', fontSize: 12 },
  // Verification
  verCard:        { marginHorizontal: 18, marginTop: 14, borderRadius: 20, padding: 18, overflow: 'hidden' },
  verIcon:        { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  verHeader:      { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  verTitle:       { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 15, lineHeight: 20 },
  verItem:        { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 10 },
  verItemText:    { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 18 },
  // Listings
  tabBar:         { flexDirection: 'row', gap: 5, borderWidth: 1, borderRadius: 17, padding: 5, marginBottom: 16 },
  tabItem:        { flex: 1, minWidth: 0, minHeight: 44, alignItems: 'stretch', justifyContent: 'center', borderRadius: 12, overflow: 'hidden' },
  tabContent:     { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 12, paddingHorizontal: 5 },
  tabText:        { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  emptyListings:  { borderRadius: 16, padding: 24, alignItems: 'center', marginTop: 4 },
  emptyTitle:     { fontFamily: 'Inter_700Bold', fontSize: 14, marginBottom: 6 },
  emptyDesc:      { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 18 },
  // Reviews
  reviewCard:     { borderRadius: 16, padding: 14, marginBottom: 10 },
  reviewHeader:   { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  reviewAvatar:   { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  reviewInitial:  { fontFamily: 'Inter_700Bold', fontSize: 14 },
  reviewName:     { fontFamily: 'Inter_700Bold', fontSize: 13 },
  reviewDate:     { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 1 },
  starRow:        { flexDirection: 'row', gap: 2, flexShrink: 0 },
  reviewText:     { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  reviewSample:   { flexDirection: 'row', gap: 8, alignItems: 'flex-start', borderTopWidth: 1, paddingTop: 12, marginTop: 4 },
  reviewSampleText:{ fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 15, flex: 1 },
  // Footer
  footerCTA:      { flexDirection: 'row', gap: 10, marginHorizontal: 18, marginTop: 14, padding: 10, borderRadius: 20 },
  callBtn:        { flex: 0.8, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderRadius: 14, paddingHorizontal: 8 },
  callBtnText:    { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  enquireBtn:     { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, paddingHorizontal: 8 },
  enquireBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
