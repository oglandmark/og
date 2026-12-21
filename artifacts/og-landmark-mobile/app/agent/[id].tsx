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
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import brandColors from '@/constants/colors';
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
        propertyTitle: `Agent Inquiry — ${agent.displayName}`,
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
    <Modal visible={visible} transparent animationType="none" onRequestClose={handleClose} statusBarTranslucent>
      <View style={[cm.overlay, { backgroundColor: popupScrimColor(colors) }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <PopupGlassSurface colors={colors} style={[cm.sheet, { paddingBottom: insets.bottom + 16 }]} radius={26}>
          <View style={[cm.handle, { backgroundColor: colors.border }]} />
          {sent ? (
            <View style={cm.successWrap}>
              <NavyGradientSurface style={[cm.successIcon, { backgroundColor: colors.tealSoft }]}>
                <Feather name="check-circle" size={36} color={colors.teal} />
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
                <Text style={[cm.title, { color: colors.foreground }]}>Contact Agent</Text>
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
                placeholder="Tell the agent what you're looking for…"
                placeholderTextColor={colors.mutedForeground}
                style={[cm.input, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]} />
              <View style={cm.actions}>
                <Pressable onPress={() => Linking.openURL(publicWhatsAppUrl(`Hello, I found your profile on OG Landmark.`))
                } style={[cm.altBtn, glassControlStyle(colors, 'secondary')]}>
                  <Feather name="message-circle" size={15} color="#001F3F" />
                  <Text style={[cm.altBtnText, { color: '#001F3F' }]}>WhatsApp</Text>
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
        displayName: user.name ?? 'Agent',
        initials: (user.name ?? 'A').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
         coverPhoto: user.coverPhoto ?? undefined,
        agency: user.agencyName ?? 'Agency',
        verified: user.verificationStatus === 'verified',
        years: Number(user.yearsExperience ?? 0),
        listings: 0,
        areas: user.areasServed ?? [],
        color: '#001F3F',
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
      <View style={[styles.screen, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={[styles.notFoundText, { color: colors.mutedForeground }]}>Loading agent profile…</Text>
      </View>
    );
  }

  if (!agent) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <Feather name="user-x" size={36} color={colors.mutedForeground} style={{ marginBottom: 14 }} />
        <Text style={[styles.notFoundText, { color: colors.mutedForeground }]}>Agent profile not found.</Text>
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

  return (
    <>
    <ScrollView style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      showsVerticalScrollIndicator={false}>

      {/* ── HEADER ────────────────────────────────────────────────────── */}
      <NavyGradientSurface style={[styles.header, { backgroundColor: colors.actionDeep }]}>
        {agent.coverPhoto ? (
          <Image source={{ uri: agent.coverPhoto }} style={styles.coverImage} resizeMode="cover" />
        ) : null}
        <View style={styles.coverOverlay} />
        {/* back */}
        <NavyGradientPressable onPress={() => router.back()} style={[styles.backCircle, { ...glassControlStyle(colors, 'utility'), top: topInset + 10 }]}>
          <Feather name="arrow-left" size={20} color="#FFFDF7" />
        </NavyGradientPressable>

        {/* share */}
        <NavyGradientPressable onPress={() => Share.share({ message: `${agent.displayName} — ${agent.agency}\nVerified Agent on OG Landmark`, title: agent.displayName })}
          style={[styles.shareCircle, { ...glassControlStyle(colors, 'utility'), top: topInset + 10 }]}>
          <Feather name="share-2" size={18} color="#FFFDF7" />
        </NavyGradientPressable>

        {/* avatar */}
        <View style={styles.avatarWrap}>
          <View style={[styles.avatar, { backgroundColor: agent.color }]}>
            {agent.profileImage && failedPhotoSourceKey !== JSON.stringify(agent.profileImage) ? (
              <Image
                key={JSON.stringify(agent.profileImage)}
                source={agent.profileImage}
                style={styles.avatarImage}
                onError={() => setFailedPhotoSourceKey(JSON.stringify(agent.profileImage))}
              />
            ) : (
              <Text style={styles.avatarInitials}>{agent.initials}</Text>
            )}
          </View>
          {agent.verified && (
            <NavyGradientSurface style={styles.verifiedDot}>
              <Feather name="check" size={11} color="#FFFDF7" />
            </NavyGradientSurface>
          )}
        </View>

        <Text style={styles.agentName}>{agent.displayName}</Text>
        <Text style={styles.agentAgency}>{agent.agency}</Text>

        {agent.verified && (
          <View style={styles.verifiedBadge}>
            <Feather name="check-circle" size={12} color={colors.action} />
            <Text style={styles.verifiedText}>Verified Agent</Text>
          </View>
        )}
        {agent.isSample && (
          <View style={styles.sampleBadge}>
            <Text style={styles.sampleText}>SAMPLE DATA</Text>
          </View>
        )}
      </NavyGradientSurface>

      {(agent.city || agent.profilePhone || agent.email) ? (
        <View style={[styles.section, { paddingTop: 14 }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Profile details</Text>
          {agent.city ? <Text style={[styles.aboutText, { color: colors.mutedForeground }]}>{agent.city}</Text> : null}
          {agent.profilePhone ? <Text style={[styles.aboutText, { color: colors.mutedForeground }]}>{agent.profilePhone}</Text> : null}
          {agent.email ? <Text style={[styles.aboutText, { color: colors.mutedForeground }]}>{agent.email}</Text> : null}
        </View>
      ) : null}

      {/* ── ACTION BUTTONS ─────────────────────────────────────────────── */}
      <View style={[styles.actionsRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {[
          { icon: 'phone',    label: 'Call',     color: colors.teal, onPress: () => Linking.openURL(`tel:${PUBLIC_CONTACT_PHONE_E164}`) },
          { icon: 'message-circle', label: 'WhatsApp', color: '#001F3F', onPress: () => Linking.openURL(publicWhatsAppUrl(`Hello, I found your profile on OG Landmark.`)) },
          { icon: 'calendar', label: 'Schedule', color: colors.action, onPress: () => setVisitOpen(true) },
          { icon: 'send',     label: 'Enquire',  color: '#001F3F', onPress: () => setContactOpen(true) },
        ].map((a) => (
          <Pressable key={a.label} onPress={a.onPress} style={({ pressed }) => [{ ...styles.actionBtn, ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.8 : 1 }]}>
            <View style={[styles.actionIcon, { backgroundColor: a.color + '18', borderColor: a.color + '44' }]}>
              <Feather name={a.icon as any} size={18} color={a.color} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.mutedForeground }]}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* ── PERFORMANCE STATS ─────────────────────────────────────────── */}
      <View style={[styles.statsCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
        {[
          { value: String(agent.years),   label: 'Years\nExperience' },
          { value: String(agent.listings), label: 'Active\nListings' },
          { value: agent.areas.length > 0 ? String(agent.areas.length) : '—', label: 'Areas\nServed' },
          { value: '< 1hr', label: 'Response\nTime' },
        ].map((s, i, arr) => (
          <View key={s.label} style={[styles.statItem, i < arr.length - 1 ? { borderRightWidth: 1, borderRightColor: colors.border } : {}]}>
            <Text style={[styles.statVal, { color: i === 3 ? colors.teal : colors.foreground }]}>{s.value}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* ── ABOUT ─────────────────────────────────────────────────────── */}
      {agent.about ? (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>About</Text>
          <Text style={[styles.aboutText, { color: colors.mutedForeground }]}>{agent.about}</Text>
        </View>
      ) : null}

      {/* ── SPECIALTIES ───────────────────────────────────────────────── */}
      {agent.specialties.length > 0 && (
        <View style={[styles.section, { paddingTop: agent.about ? 0 : 18 }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Specialties</Text>
          <View style={styles.tagRow}>
            {agent.specialties.map((s) => (
              <View key={s} style={[styles.tag, { backgroundColor: colors.accent, borderColor: colors.border }]}>
                <Feather name="tag" size={10} color={colors.primary} />
                <Text style={[styles.tagText, { color: colors.accentForeground }]}>{s}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ── AREAS SERVED ──────────────────────────────────────────────── */}
      {agent.areas.length > 0 && (
        <View style={[styles.areaCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <View style={styles.areaHeader}>
            <Feather name="map-pin" size={14} color={colors.primary} />
            <Text style={[styles.areaTitle, { color: colors.foreground }]}>Areas Served</Text>
          </View>
          <View style={styles.tagRow}>
            {agent.areas.map((a) => (
              <View key={a} style={[styles.areaChip, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.areaChipText, { color: colors.foreground }]}>{a}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ── VERIFICATION INFO ─────────────────────────────────────────── */}
      {agent.verified && (
        <NavyGradientSurface style={[styles.verCard, { backgroundColor: colors.tealSoft, borderColor: colors.teal + '20' }]}>
          <View style={styles.verHeader}>
            <Feather name="shield" size={16} color={colors.teal} />
            <Text style={[styles.verTitle, { color: colors.teal }]}>Why is this agent verified?</Text>
          </View>
          {['Identity verified', 'Contact information verified', 'Agency information reviewed', 'Professional credentials reviewed', 'Listings quality checked'].map((c) => (
            <View key={c} style={styles.verItem}>
              <Feather name="check-circle" size={12} color={colors.teal} />
              <Text style={[styles.verItemText, { color: colors.foreground }]}>{c}</Text>
            </View>
          ))}
        </NavyGradientSurface>
      )}

      {/* ── CLIENT REVIEWS ────────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Client Reviews</Text>
        {[
          { name: 'Tariq Mehmood', rating: 5, date: 'Mar 2025', text: 'Excellent service. Helped me find the right property in Okara within my budget. Very professional and responsive.' },
          { name: 'Amna Siddiqui', rating: 5, date: 'Jan 2025', text: 'Very knowledgeable about local property prices. Handled all the paperwork smoothly. Highly recommended.' },
          { name: 'Zulfiqar Bhatti', rating: 4, date: 'Nov 2024', text: 'Good experience overall. Arranged multiple viewings and was patient with our requirements.' },
        ].map((rev, i) => (
          <View key={i} style={[styles.reviewCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <View style={styles.reviewHeader}>
              <NavyGradientSurface style={[styles.reviewAvatar, { backgroundColor: colors.action + '18' }]}>
                <Text style={[styles.reviewInitial, { color: colors.action }]}>{rev.name[0]}</Text>
              </NavyGradientSurface>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewName, { color: colors.foreground }]}>{rev.name}</Text>
                <Text style={[styles.reviewDate, { color: colors.mutedForeground }]}>{rev.date}</Text>
              </View>
              <View style={styles.starRow}>
                {Array.from({ length: 5 }).map((_, s) => (
                  <Feather key={s} name="star" size={10} color={s < rev.rating ? colors.action : colors.border} />
                ))}
              </View>
            </View>
            <Text style={[styles.reviewText, { color: colors.mutedForeground }]}>{rev.text}</Text>
          </View>
        ))}
        <View style={[styles.reviewSample, { borderColor: colors.border }]}>
          <Feather name="info" size={11} color={colors.mutedForeground} />
          <Text style={[styles.reviewSampleText, { color: colors.mutedForeground }]}>Sample reviews — live reviews will appear as verified clients submit feedback.</Text>
        </View>
      </View>

      {/* ── LISTINGS ──────────────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Agent Listings</Text>

        {/* tab bar */}
        <View style={[styles.tabBar, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          {(['For Sale', 'For Rent', 'Featured'] as const).map((t) => (
            <Pressable key={t} onPress={() => setActiveTab(t)}
              style={[styles.tabItem, glassControlStyle(colors, activeTab === t ? 'selected' : 'secondary')]}>
              <Text style={[styles.tabText, { color: activeTab === t ? colors.selectionForeground : colors.mutedForeground }]}>{t}</Text>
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
          <View style={[styles.emptyListings, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <Feather name="home" size={28} color={colors.mutedForeground} style={{ marginBottom: 10 }} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No listings yet</Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
              This agent's active listings will appear here once available.
            </Text>
          </View>
        )}
      </View>

      {/* ── CONTACT CTA ───────────────────────────────────────────────── */}
      <View style={styles.footerCTA}>
        <Pressable onPress={() => Linking.openURL(`tel:${PUBLIC_CONTACT_PHONE_E164}`)}
          style={({ pressed }) => [{ ...styles.callBtn, ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.8 : 1 }]}>
          <Feather name="phone" size={16} color={colors.action} />
          <Text style={[styles.callBtnText, { color: colors.action }]}>Call Agent</Text>
        </Pressable>
        <NavyGradientPressable onPress={() => setContactOpen(true)}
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
  backBtnText:    { fontFamily: 'Inter_600SemiBold', fontSize: 13, color: '#FFFDF7' },
  // Header
  header:         { paddingHorizontal: 18, paddingBottom: 28, paddingTop: 50, alignItems: 'center' },
  coverImage:     { ...StyleSheet.absoluteFill },
  coverOverlay:   { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 31, 63, 0.54)' },
  backCircle:     { position: 'absolute', left: 18, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 253, 247, 0.15)', alignItems: 'center', justifyContent: 'center' },
  shareCircle:    { position: 'absolute', right: 18, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 253, 247, 0.15)', alignItems: 'center', justifyContent: 'center' },
  avatarWrap:     { position: 'relative', marginBottom: 12, marginTop: 8 },
  avatar:         { width: 88, height: 88, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(255, 253, 247, 0.3)' },
  avatarImage:    { width: '100%', height: '100%', borderRadius: 25 },
  avatarInitials: { fontFamily: 'Inter_700Bold', fontSize: 32, color: '#FFFDF7' },
  verifiedDot:    { position: 'absolute', bottom: -2, right: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: brandColors.light.teal, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFDF7' },
  agentName:      { fontFamily: 'Inter_700Bold', fontSize: 22, color: '#FFFDF7', textAlign: 'center', letterSpacing: -0.3 },
  agentAgency:    { fontFamily: 'Inter_400Regular', fontSize: 13, color: 'rgba(255, 253, 247, 0.75)', marginTop: 4 },
  verifiedBadge:  { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, backgroundColor: '#FFFDF7', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  verifiedText:   { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: '#001F3F' },
  sampleBadge:    { marginTop: 8, backgroundColor: '#FFFDF7', borderRadius: 5, paddingHorizontal: 10, paddingVertical: 4 },
  sampleText:     { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1, color: '#001F3F' },
  // Actions
  actionsRow:     { flexDirection: 'row', borderBottomWidth: 1, paddingVertical: 14 },
  actionBtn:      { flex: 1, alignItems: 'center', gap: 6 },
  actionIcon:     { width: 46, height: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  actionLabel:    { fontFamily: 'Inter_400Regular', fontSize: 11 },
  // Stats
  statsCard:      { flexDirection: 'row', margin: 18, borderRadius: 16, overflow: 'hidden' },
  statItem:       { flex: 1, alignItems: 'center', paddingVertical: 16 },
  statVal:        { fontFamily: 'Inter_700Bold', fontSize: 22 },
  statLabel:      { fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'center', marginTop: 3, lineHeight: 14 },
  // Sections
  section:        { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 4 },
  sectionTitle:   { fontFamily: 'Inter_700Bold', fontSize: 17, marginBottom: 12, letterSpacing: -0.2 },
  aboutText:      { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20 },
  // Specialties
  tagRow:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag:            { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  tagText:        { fontFamily: 'Inter_400Regular', fontSize: 12 },
  accentForeground:{ color: '#001F3F' },
  // Areas
  areaCard:       { marginHorizontal: 18, marginTop: 14, borderRadius: 14, padding: 14 },
  areaHeader:     { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10 },
  areaTitle:      { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  areaChip:       { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  areaChipText:   { fontFamily: 'Inter_400Regular', fontSize: 12 },
  // Verification
  verCard:        { marginHorizontal: 18, marginTop: 14, borderRadius: 14, padding: 16 },
  verHeader:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  verTitle:       { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  verItem:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  verItemText:    { fontFamily: 'Inter_400Regular', fontSize: 12 },
  // Listings
  tabBar:         { flexDirection: 'row', borderWidth: 1, borderRadius: 12, padding: 4, marginBottom: 14 },
  tabItem:        { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabText:        { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  emptyListings:  { borderRadius: 14, padding: 28, alignItems: 'center', marginTop: 4 },
  emptyTitle:     { fontFamily: 'Inter_600SemiBold', fontSize: 14, marginBottom: 6 },
  emptyDesc:      { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 17 },
  // Reviews
  reviewCard:     { borderRadius: 14, padding: 13, marginBottom: 10 },
  reviewHeader:   { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  reviewAvatar:   { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  reviewInitial:  { fontFamily: 'Inter_700Bold', fontSize: 14 },
  reviewName:     { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  reviewDate:     { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 1 },
  starRow:        { flexDirection: 'row', gap: 2 },
  reviewText:     { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  reviewSample:   { flexDirection: 'row', gap: 6, alignItems: 'center', borderTopWidth: 1, paddingTop: 10, marginTop: 4 },
  reviewSampleText:{ fontFamily: 'Inter_400Regular', fontSize: 10, flex: 1 },
  // Footer
  footerCTA:      { flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 18 },
  callBtn:        { flex: 0.7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderRadius: 14, paddingVertical: 9 },
  callBtnText:    { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  enquireBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, paddingVertical: 9 },
  enquireBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
