import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, AppState, Image, Linking, Modal, Platform, Pressable,
  ScrollView, StyleSheet, View,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { useFocusEffect, useRouter } from 'expo-router';
// BlurView removed — crashes Android GPU
import { BrandMark } from '@/components/BrandMark';
import { NotificationBell } from '@/components/NotificationBell';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import brandColors from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useSaved } from '@/context/SavedContext';
import { getMyListings } from '@/lib/listingsStore';
import { getLeads } from '@/lib/leadsStore';
import { getProfilePhoto } from '@/lib/profilePhotoStore';
import { getMobileSettings } from '@/lib/api';
import { getInquiries, deleteInquiry, formatInquiryPrice, type Inquiry } from '@/lib/inquiriesStore';
import { getVisitHistory, removeVisit, clearVisitHistory, type VisitRecord } from '@/lib/visitHistoryStore';
import { getSavedSearches, deleteSavedSearch, type SavedSearch } from '@/lib/savedSearchesStore';
import { getSiteVisitsByBuyer, visitStatusColor as siteVisitStatusColor } from '@/lib/siteVisitStore';
import { getAgentVisitsByBuyer, visitStatusColor as agentVisitStatusColor } from '@/lib/agentVisitsStore';
import { deleteMyAccount } from '@/lib/api';
import { clearLocalAccountData } from '@/lib/accountCleanup';
import { useTabBarScrollHandler } from '@/context/TabBarScrollContext';
import {
  getNotificationPermissionState,
  registerPushTokenForUser,
  type NotificationPermissionState,
} from '@/lib/pushNotifications';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

// ── Role helpers ───────────────────────────────────────────────────────────────

const roleLabels = (tr: (k: Parameters<ReturnType<typeof useLanguage>['tr']>[0]) => string): Record<string, string> => ({
  buyer:     tr('buyerAccount'),
  agent:     tr('agentAccount'),
  developer: tr('developerAccount'),
  admin:     'Admin',
});
const roleIcons: Record<string, keyof typeof Feather.glyphMap> = {
  buyer: 'home', agent: 'briefcase', developer: 'layers',
};

// ── Slide-up sheet ─────────────────────────────────────────────────────────────

function SlideSheet({
  visible, onClose, title, subtitle, children, colors, insets,
}: {
  visible: boolean; onClose: () => void; title: string; subtitle?: string;
  children: React.ReactNode; colors: ReturnType<typeof useColors>;
  insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={sh.root}>
        <View style={[StyleSheet.absoluteFill, sh.backdrop]}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: popupScrimColor(colors) }]} />
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </View>
        <PopupGlassSurface colors={colors} style={[sh.sheet, { paddingBottom: insets.bottom + 16 }]} radius={28}>
          <View style={[sh.handle, { backgroundColor: colors.border }]} />
          <View style={sh.sheetHeader}>
            <View>
              <Text style={[sh.sheetTitle, { color: colors.foreground }]}>{title}</Text>
              {subtitle ? <Text style={[sh.sheetSub, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} style={[sh.closeBtn, glassControlStyle(colors, 'secondary')]}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>
          {children}
        </PopupGlassSurface>
      </View>
    </Modal>
  );
}

const sh = StyleSheet.create({
  root:        { flex: 1, justifyContent: 'flex-end' },
  backdrop:    { backgroundColor: 'transparent' },
  sheet:       { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '88%' },
  handle:      { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 0 },
  sheetHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12 },
  sheetTitle:  { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.3 },
  sheetSub:    { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 3 },
  closeBtn:    { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});

// ── Status badge helper ────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: Inquiry['status'] }) {
  const map: Record<Inquiry['status'], { label: string; bg: string; fg: string }> = {
    sent:    { label: 'Inquiry Sent',    bg: brandColors.light.teal + '15', fg: brandColors.light.teal },
    replied: { label: 'Business Associate Responded', bg: '#001F3F18', fg: '#001F3F' },
    closed:  { label: 'Closed',          bg: '#001F3F15', fg: '#001F3F' },
  };
  const cfg = map[status];
  return (
    <View style={[ib.badge, { backgroundColor: cfg.bg }]}>
      <Feather name={status === 'replied' ? 'message-circle' : status === 'sent' ? 'send' : 'check'} size={9} color={cfg.fg} />
      <Text style={[ib.label, { color: cfg.fg }]}>{cfg.label}</Text>
    </View>
  );
}
const ib = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5, alignSelf: 'flex-start' },
  label: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.3 },
});

// ── Inquiries Modal ────────────────────────────────────────────────────────────

function InquiriesModal({
  visible, onClose, inquiries, onDelete, colors, insets,
}: {
  visible: boolean; onClose: () => void; inquiries: Inquiry[];
  onDelete: (id: string) => void;
  colors: ReturnType<typeof useColors>; insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const router = useRouter();

  return (
    <SlideSheet visible={visible} onClose={onClose} title="My Inquiries"
      subtitle={`${inquiries.length} inquiry${inquiries.length !== 1 ? 'ies' : 'y'} total`}
      colors={colors} insets={insets}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
        {inquiries.length === 0 ? (
          <View style={im.empty}>
            <View style={[im.emptyIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="message-circle" size={26} color={colors.mutedForeground} />
            </View>
            <Text style={[im.emptyTitle, { color: colors.foreground }]}>No inquiries yet</Text>
            <Text style={[im.emptyDesc, { color: colors.mutedForeground }]}>
              When you tap "Arrange a viewing" on a property, your inquiry will appear here.
            </Text>
            <NavyGradientPressable onPress={() => { onClose(); router.push('/explore'); }}
              style={[im.exploreBtn, glassControlStyle(colors, 'action')]}>
              <Text style={[im.exploreBtnText, { color: colors.actionForeground }]}>Browse Properties</Text>
              <Feather name="arrow-right" size={14} color={colors.actionForeground} />
            </NavyGradientPressable>
          </View>
        ) : inquiries.map((inq) => {
          const isExpanded = expanded === inq.id;
          const date = new Date(inq.sentAt).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
          return (
            <Pressable key={inq.id} onPress={() => setExpanded(isExpanded ? null : inq.id)}
              style={[im.card, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              {/* Header row */}
              <View style={im.cardTop}>
                <NavyGradientSurface style={[im.propIcon, { backgroundColor: colors.action + '18' }]}>
                  <Feather name={inq.propertyType === 'Plot' ? 'map-pin' : inq.propertyType === 'Agriculture Land' ? 'map' : 'home'} size={16} color={colors.action} />
                </NavyGradientSurface>
                <View style={im.cardInfo}>
                  <Text style={[im.propTitle, { color: colors.foreground }]} numberOfLines={1}>{inq.propertyTitle}</Text>
                  <Text style={[im.propMeta, { color: colors.mutedForeground }]}>
                    {inq.propertyCity} · {formatInquiryPrice(inq.propertyPrice)}
                  </Text>
                </View>
                <Feather name={isExpanded ? 'chevron-up' : 'chevron-down'} size={15} color={colors.mutedForeground} />
              </View>

              {/* Badges row */}
              <View style={im.badgeRow}>
                <StatusBadge status={inq.status} />
                <Text style={[im.dateText, { color: colors.mutedForeground }]}>{date}</Text>
              </View>

              {/* Expanded content */}
              {isExpanded && (
                <View style={[im.expandedContent, { borderTopColor: colors.border }]}>
                  {/* Your message */}
                  <Text style={[im.msgLabel, { color: colors.mutedForeground }]}>YOUR INQUIRY</Text>
                  <NavyGradientSurface style={[im.msgBubble, { backgroundColor: colors.action + '12', borderColor: colors.action + '22' }]}>
                    <Text style={[im.msgText, { color: colors.foreground }]}>{inq.message}</Text>
                  </NavyGradientSurface>

                  {/* Business Associate reply */}
                  {inq.reply && (
                    <>
                      <Text style={[im.msgLabel, { color: '#001F3F' }, { marginTop: 10 }]}>BUSINESS ASSOCIATE REPLY</Text>
                      <NavyGradientSurface style={[im.msgBubble, { backgroundColor: '#001F3F12', borderColor: '#001F3F22' }]}>
                        <Text style={[im.msgText, { color: colors.foreground }]}>{inq.reply}</Text>
                        <Text style={[im.replyAgent, { color: colors.mutedForeground }]}>— {inq.agentName}</Text>
                      </NavyGradientSurface>
                    </>
                  )}

                  {/* Actions */}
                  <View style={im.actionRow}>
                    <NavyGradientPressable onPress={() => Linking.openURL('tel:+923272569000')}
                      style={[im.actionBtn, glassControlStyle(colors, 'action')]}>
                      <Feather name="phone" size={13} color={colors.actionForeground} />
                      <Text style={[im.actionBtnText, { color: colors.actionForeground }]}>Call Business Associate</Text>
                    </NavyGradientPressable>
                    <NavyGradientPressable onPress={() => Alert.alert('Delete Inquiry', 'Remove this inquiry from your list?', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => { onDelete(inq.id); setExpanded(null); } },
                    ])} style={[im.actionBtn, im.actionBtnDelete, glassControlStyle(colors, 'destructive')]}>
                      <Feather name="trash-2" size={13} color={colors.destructiveForeground} />
                      <Text style={[im.actionBtnText, { color: colors.destructiveForeground }]}>Delete</Text>
                    </NavyGradientPressable>
                  </View>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </SlideSheet>
  );
}

const im = StyleSheet.create({
  empty:          { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyIcon:      { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle:     { fontFamily: 'Inter_700Bold', fontSize: 16 },
  emptyDesc:      { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 18, paddingHorizontal: 20 },
  exploreBtn:     { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  exploreBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  card:           { borderRadius: 16, padding: 14, gap: 8 },
  cardTop:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  propIcon:       { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardInfo:       { flex: 1 },
  propTitle:      { fontFamily: 'Inter_600SemiBold', fontSize: 13, marginBottom: 2 },
  propMeta:       { fontFamily: 'Inter_400Regular', fontSize: 10 },
  badgeRow:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateText:       { fontFamily: 'Inter_400Regular', fontSize: 10 },
  expandedContent:{ borderTopWidth: 1, paddingTop: 12, gap: 6 },
  msgLabel:       { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1 },
  msgBubble:      { borderWidth: 1, borderRadius: 10, padding: 10 },
  msgText:        { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  replyAgent:     { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 6 },
  actionRow:      { flexDirection: 'row', gap: 8, marginTop: 4 },
  actionBtn:      { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10, paddingVertical: 10 },
  actionBtnDelete:{ borderWidth: 1 },
  actionBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});

// ── Visit History Modal ────────────────────────────────────────────────────────

function VisitHistoryModal({
  visible, onClose, history, onRemove, onClearAll, colors, insets,
}: {
  visible: boolean; onClose: () => void; history: VisitRecord[];
  onRemove: (id: number) => void; onClearAll: () => void;
  colors: ReturnType<typeof useColors>; insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  const router = useRouter();
  const typeIcon = (type: string): keyof typeof Feather.glyphMap =>
    type === 'Plot' ? 'map-pin' : type.includes('gric') ? 'map' : type === 'Shop' || type === 'Office' ? 'briefcase' : 'home';

  function relativeTime(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins < 1)   return 'just now';
    if (mins < 60)  return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7)   return `${days}d ago`;
    return new Date(iso).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' });
  }

  return (
    <SlideSheet visible={visible} onClose={onClose} title="Viewed Properties"
      subtitle={history.length > 0 ? `${history.length} properties viewed` : undefined}
      colors={colors} insets={insets}>
      {history.length > 0 && (
        <Pressable onPress={() => Alert.alert('Clear History', 'Remove all viewed properties?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Clear All', style: 'destructive', onPress: () => { onClearAll(); } },
        ])} style={[vh.clearBtn, glassControlStyle(colors, 'secondary')]}>
          <Text style={[vh.clearBtnText, { color: colors.mutedForeground }]}>Clear all history</Text>
        </Pressable>
      )}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
        {history.length === 0 ? (
          <View style={vh.empty}>
            <View style={[vh.emptyIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="eye" size={26} color={colors.mutedForeground} />
            </View>
            <Text style={[vh.emptyTitle, { color: colors.foreground }]}>No properties viewed yet</Text>
            <Text style={[vh.emptyDesc, { color: colors.mutedForeground }]}>
              Properties you open will appear here so you can easily find them again.
            </Text>
            <NavyGradientPressable onPress={() => { onClose(); router.push('/explore'); }}
              style={[vh.exploreBtn, glassControlStyle(colors, 'action')]}>
              <Text style={[vh.exploreBtnText, { color: colors.actionForeground }]}>Start Browsing</Text>
              <Feather name="arrow-right" size={14} color={colors.actionForeground} />
            </NavyGradientPressable>
          </View>
        ) : history.map((v) => (
          <Pressable key={v.propertyId}
            onPress={() => { onClose(); router.push(`/property/${v.propertyId}`); }}
            style={({ pressed }) => [vh.card, { backgroundColor: colors.secondary, borderColor: colors.border, opacity: pressed ? 0.88 : 1 }]}>
            {/* Icon */}
            <NavyGradientSurface style={[vh.iconWrap, { backgroundColor: colors.action + '18' }]}>
              <Feather name={typeIcon(v.propertyType)} size={17} color={colors.action} />
            </NavyGradientSurface>
            {/* Info */}
            <View style={vh.info}>
              <Text style={[vh.propTitle, { color: colors.foreground }]} numberOfLines={1}>{v.propertyTitle}</Text>
              <View style={vh.metaRow}>
                <Text style={[vh.metaText, { color: colors.mutedForeground }]}>
                  {v.propertyCity} · {formatInquiryPrice(v.propertyPrice)}
                </Text>
              </View>
              <View style={vh.statusRow}>
                <View style={[vh.typeBadge, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <Text style={[vh.typeText, { color: colors.mutedForeground }]}>{v.propertyType}</Text>
                </View>
                <Text style={[vh.timeText, { color: colors.mutedForeground }]}>{relativeTime(v.viewedAt)}</Text>
              </View>
            </View>
            {/* Remove */}
            <NavyGradientPressable onPress={(e) => { e.stopPropagation(); onRemove(v.propertyId); }}
              hitSlop={10} style={[vh.removeBtn, glassControlStyle(colors, 'destructive')]}>
              <Feather name="x" size={13} color={colors.destructiveForeground} />
            </NavyGradientPressable>
          </Pressable>
        ))}
      </ScrollView>
    </SlideSheet>
  );
}

const vh = StyleSheet.create({
  clearBtn:       { alignSelf: 'flex-end', paddingHorizontal: 20, paddingBottom: 8 },
  clearBtnText:   { fontFamily: 'Inter_400Regular', fontSize: 11, textDecorationLine: 'underline' },
  empty:          { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyIcon:      { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle:     { fontFamily: 'Inter_700Bold', fontSize: 16 },
  emptyDesc:      { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 18, paddingHorizontal: 20 },
  exploreBtn:     { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  exploreBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  card:           { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 12 },
  iconWrap:       { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  info:           { flex: 1, gap: 3 },
  propTitle:      { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  metaRow:        { flexDirection: 'row', alignItems: 'center' },
  metaText:       { fontFamily: 'Inter_400Regular', fontSize: 11 },
  statusRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  typeBadge:      { borderWidth: 1, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  typeText:       { fontFamily: 'Inter_500Medium', fontSize: 9 },
  timeText:       { fontFamily: 'Inter_400Regular', fontSize: 10 },
  removeBtn:      { padding: 6 },
});

// ── Saved Searches Modal ───────────────────────────────────────────────────────

function SavedSearchesModal({
  visible, onClose, searches, onDelete, colors, insets,
}: {
  visible: boolean; onClose: () => void; searches: SavedSearch[];
  onDelete: (id: string) => void;
  colors: ReturnType<typeof useColors>; insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  const router = useRouter();

  return (
    <SlideSheet visible={visible} onClose={onClose} title="Saved Searches"
      subtitle={searches.length > 0 ? `${searches.length} search${searches.length !== 1 ? 'es' : ''} saved` : undefined}
      colors={colors} insets={insets}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
        {searches.length === 0 ? (
          <View style={ss.empty}>
            <View style={[ss.emptyIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="bookmark" size={26} color={colors.mutedForeground} />
            </View>
            <Text style={[ss.emptyTitle, { color: colors.foreground }]}>No saved searches</Text>
            <Text style={[ss.emptyDesc, { color: colors.mutedForeground }]}>
              Search for properties and tap "Save this search" to keep it here for quick access later.
            </Text>
            {/* How to save tip */}
            <NavyGradientSurface style={[ss.tipCard, { backgroundColor: colors.action + '0e', borderColor: colors.action + '22' }]}>
              <Feather name="info" size={14} color={colors.action} />
              <Text style={[ss.tipText, { color: colors.action }]}>
                Search in the Explore tab → filter → tap the bookmark icon to save
              </Text>
            </NavyGradientSurface>
            <NavyGradientPressable onPress={() => { onClose(); router.push('/explore'); }}
              style={[ss.exploreBtn, glassControlStyle(colors, 'action')]}>
              <Text style={[ss.exploreBtnText, { color: colors.actionForeground }]}>Open Search</Text>
              <Feather name="search" size={14} color={colors.actionForeground} />
            </NavyGradientPressable>
          </View>
        ) : searches.map((s) => {
          const date = new Date(s.savedAt).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' });
          const filterCount = Object.values(s.filters).filter(Boolean).length;
          return (
            <View key={s.id} style={[ss.card, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <View style={ss.cardLeft}>
                <NavyGradientSurface style={[ss.searchIcon, { backgroundColor: colors.action + '18' }]}>
                  <Feather name="search" size={14} color={colors.action} />
                </NavyGradientSurface>
                <View style={ss.cardInfo}>
                  <Text style={[ss.label, { color: colors.foreground }]} numberOfLines={1}>{s.label}</Text>
                  <Text style={[ss.meta, { color: colors.mutedForeground }]}>
                    {filterCount > 0 ? `${filterCount} filter${filterCount !== 1 ? 's' : ''} · ` : ''}{date}
                  </Text>
                </View>
              </View>
              <View style={ss.actions}>
                <NavyGradientPressable onPress={() => {
                  onClose();
                  router.push({ pathname: '/explore', params: { search: s.query, ...s.filters } });
                }} style={[ss.searchAgainBtn, glassControlStyle(colors, 'action')]}>
                  <Text style={[ss.searchAgainText, { color: colors.actionForeground }]}>Search</Text>
                </NavyGradientPressable>
                <NavyGradientPressable onPress={() => Alert.alert('Delete Search', `Remove "${s.label}"?`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => onDelete(s.id) },
                ])} hitSlop={8} style={[ss.deleteBtn, glassControlStyle(colors, 'destructive')]}>
                  <Feather name="trash-2" size={13} color={colors.destructiveForeground} />
                </NavyGradientPressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SlideSheet>
  );
}

const ss = StyleSheet.create({
  empty:          { alignItems: 'center', paddingVertical: 32, gap: 10 },
  emptyIcon:      { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle:     { fontFamily: 'Inter_700Bold', fontSize: 16 },
  emptyDesc:      { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 18, paddingHorizontal: 16 },
  tipCard:        { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, padding: 12, marginTop: 4 },
  tipText:        { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, flex: 1 },
  exploreBtn:     { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  exploreBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  card:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 14, padding: 13 },
  cardLeft:       { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchIcon:     { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  cardInfo:       { flex: 1 },
  label:          { fontFamily: 'Inter_600SemiBold', fontSize: 13, marginBottom: 2 },
  meta:           { fontFamily: 'Inter_400Regular', fontSize: 10 },
  actions:        { flexDirection: 'row', gap: 7, alignItems: 'center' },
  searchAgainBtn: { borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8 },
  searchAgainText:{ fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  deleteBtn:      { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});

// ── My Visits ─────────────────────────────────────────────────────────────────

type MyVisitEntry = {
  id: string;
  kind: 'developer' | 'agent';
  title: string;
  location: string;
  contactName: string;
  contactPhone: string;
  date: string;       // ISO YYYY-MM-DD
  time: string;
  visitorCount: number;
  status: string;
  rescheduleDate?: string;
  rescheduleTime?: string;
  createdAt: string;
};

function visitStatusCfg(status: string): { label: string; bg: string; fg: string; icon: keyof typeof Feather.glyphMap } {
  switch (status) {
    case 'Confirmed':   return { label: 'Confirmed',   bg: brandColors.light.teal + '15', fg: brandColors.light.teal, icon: 'check-circle' };
    case 'Rescheduled': return { label: 'Rescheduled', bg: '#001F3F20', fg: '#001F3F', icon: 'refresh-cw' };
    case 'Completed':   return { label: 'Completed',   bg: '#001F3F15', fg: '#001F3F', icon: 'check' };
    case 'Cancelled':   return { label: 'Cancelled',   bg: '#001F3F15', fg: '#001F3F', icon: 'x-circle' };
    default:            return { label: 'Requested',   bg: brandColors.light.gold + '15', fg: brandColors.light.action, icon: 'clock' };
  }
}

function formatVisitDateLocal(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T00:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((d.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return d.toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric', month: 'short' });
}

function MyVisitsModal({
  visible, onClose, visits, colors, insets,
}: {
  visible: boolean; onClose: () => void; visits: MyVisitEntry[];
  colors: ReturnType<typeof useColors>; insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <SlideSheet visible={visible} onClose={onClose} title="My Visits"
      subtitle={visits.length > 0 ? `${visits.length} visit request${visits.length !== 1 ? 's' : ''}` : undefined}
      colors={colors} insets={insets}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
        {visits.length === 0 ? (
          <View style={mv.empty}>
            <View style={[mv.emptyIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="calendar" size={26} color={colors.mutedForeground} />
            </View>
            <Text style={[mv.emptyTitle, { color: colors.foreground }]}>No visits scheduled</Text>
            <Text style={[mv.emptyDesc, { color: colors.mutedForeground }]}>
              Tap "Schedule Visit" on any project or Business Associate page to book a property viewing.
            </Text>
            <NavyGradientPressable onPress={() => { onClose(); router.push('/explore'); }}
              style={[mv.exploreBtn, glassControlStyle(colors, 'action')]}>
              <Text style={[mv.exploreBtnText, { color: colors.actionForeground }]}>Browse Properties</Text>
              <Feather name="arrow-right" size={14} color={colors.actionForeground} />
            </NavyGradientPressable>
          </View>
        ) : visits.map((v) => {
          const cfg = visitStatusCfg(v.status);
          const isExpanded = expanded === v.id;
          const isConfirmed = v.status === 'Confirmed' || v.status === 'Rescheduled';
          const effectiveDate = v.status === 'Rescheduled' && v.rescheduleDate ? v.rescheduleDate : v.date;
          const effectiveTime = v.status === 'Rescheduled' && v.rescheduleTime ? v.rescheduleTime : v.time;

          return (
            <Pressable key={v.id} onPress={() => setExpanded(isExpanded ? null : v.id)}
              style={[mv.card, { backgroundColor: colors.secondary, borderColor: isConfirmed ? cfg.fg + '44' : colors.border }]}>
              {/* Header */}
              <View style={mv.cardTop}>
                <View style={[mv.iconWrap, { backgroundColor: cfg.bg }]}>
                  <Feather name={cfg.icon} size={18} color={cfg.fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[mv.titleText, { color: colors.foreground }]} numberOfLines={1}>{v.title}</Text>
                  <Text style={[mv.locationText, { color: colors.mutedForeground }]}>{v.location}</Text>
                </View>
                <Feather name={isExpanded ? 'chevron-up' : 'chevron-down'} size={15} color={colors.mutedForeground} />
              </View>

              {/* Status + date row */}
              <View style={mv.badgeRow}>
                <View style={[mv.statusBadge, { backgroundColor: cfg.bg }]}>
                  <Text style={[mv.statusText, { color: cfg.fg }]}>{cfg.label}</Text>
                </View>
                <View style={mv.datePill}>
                  <Feather name="calendar" size={10} color={colors.mutedForeground} />
                  <Text style={[mv.datePillText, { color: colors.mutedForeground }]}>{formatVisitDateLocal(effectiveDate)}</Text>
                  <Feather name="clock" size={10} color={colors.mutedForeground} />
                  <Text style={[mv.datePillText, { color: colors.mutedForeground }]}>{effectiveTime}</Text>
                </View>
              </View>

              {/* Expanded detail */}
              {isExpanded && (
                <View style={[mv.expanded, { borderTopColor: colors.border }]}>
                  <View style={mv.detailRow}>
                    <Feather name="users" size={12} color={colors.mutedForeground} />
                    <Text style={[mv.detailText, { color: colors.foreground }]}>{v.visitorCount} visitor{v.visitorCount !== 1 ? 's' : ''}</Text>
                  </View>
                  {isConfirmed && v.contactName ? (
                    <>
                      <View style={[mv.confirmedBanner, { backgroundColor: cfg.fg + '10', borderColor: cfg.fg + '30' }]}>
                        <Feather name="check-circle" size={14} color={cfg.fg} />
                        <Text style={[mv.confirmedText, { color: cfg.fg }]}>Visit {v.status} — contact details below</Text>
                      </View>
                      <View style={mv.detailRow}>
                        <Feather name="user-check" size={12} color={colors.mutedForeground} />
                        <Text style={[mv.detailText, { color: colors.foreground }]}>{v.contactName}</Text>
                      </View>
                      {v.contactPhone ? (
                        <Pressable style={[mv.detailRow, glassControlStyle(colors, 'secondary')]} onPress={() => Linking.openURL(`tel:${v.contactPhone}`)}>
                          <Feather name="phone" size={12} color={colors.action} />
                          <Text style={[mv.detailText, { color: colors.action }]}>{v.contactPhone}</Text>
                        </Pressable>
                      ) : null}
                    </>
                  ) : null}
                  {v.status === 'Cancelled' && (
                    <Text style={[mv.detailText, { color: colors.mutedForeground, fontStyle: 'italic' }]}>
                      This visit request was cancelled.
                    </Text>
                  )}
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </SlideSheet>
  );
}

const mv = StyleSheet.create({
  empty:          { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyIcon:      { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle:     { fontFamily: 'Inter_700Bold', fontSize: 16 },
  emptyDesc:      { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 18, paddingHorizontal: 20 },
  exploreBtn:     { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  exploreBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  card:           { borderRadius: 16, padding: 14, gap: 8 },
  cardTop:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap:       { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  titleText:      { fontFamily: 'Inter_600SemiBold', fontSize: 13, marginBottom: 2 },
  locationText:   { fontFamily: 'Inter_400Regular', fontSize: 10 },
  badgeRow:       { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusBadge:    { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  statusText:     { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.3 },
  datePill:       { flexDirection: 'row', alignItems: 'center', gap: 4 },
  datePillText:   { fontFamily: 'Inter_400Regular', fontSize: 10 },
  expanded:       { borderTopWidth: 1, paddingTop: 10, gap: 7 },
  confirmedBanner:{ flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 10, padding: 10 },
  confirmedText:  { fontFamily: 'Inter_600SemiBold', fontSize: 11, flex: 1 },
  detailRow:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText:     { fontFamily: 'Inter_400Regular', fontSize: 12 },
});

// ── Stat ────────────────────────────────────────────────────────────────────────

function Stat({
  v, l, icon, highlighted, onPress, colors,
}: {
  v: string; l: string; icon: keyof typeof Feather.glyphMap;
  highlighted?: boolean; onPress?: () => void; colors: ReturnType<typeof useColors>;
}) {
  const iconBg = highlighted ? colors.marketplaceGold : colors.marketplaceLightBlue;
  const content = (
    <>
      <View style={[styles.statIconWrap, { backgroundColor: iconBg }]}>
        <Feather name={icon} size={17} color={colors.marketplaceNavy} />
      </View>
      <Text style={[styles.statValue, { color: colors.marketplaceNavy }]}>{v}</Text>
      <Text style={[styles.statLabel, { color: colors.marketplaceMuted }]}>{l}</Text>
    </>
  );
  if (!onPress) return <View style={styles.stat}>{content}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.stat, { opacity: pressed ? 0.76 : 1 }]}>
      {content}
    </Pressable>
  );
}

// ── Activity Tile (logged-in quick access) ─────────────────────────────────────

function ActivityTile({
  icon, label, value, caption, onPress, colors,
}: {
  icon: keyof typeof Feather.glyphMap; label: string;
  value: string; caption?: string;
  onPress: () => void;
  colors: ReturnType<typeof useColors>; accentColor?: string;
}) {
  return (
    <Pressable onPress={onPress}
      style={({ pressed }) => [
        at.tile,
        {
          backgroundColor: colors.marketplaceSurface,
          borderColor: colors.marketplaceBorder,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <Feather name="chevron-right" size={13} color={colors.marketplaceMuted} style={at.arrow} />
      <LinearGradient
        colors={[colors.marketplaceBlue, colors.marketplaceNavy]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={at.iconWrap}
      >
        <Feather name={icon} size={20} color={colors.marketplaceSurface} />
      </LinearGradient>
      <Text style={[at.value, { color: colors.marketplaceNavy }]}>{value}</Text>
      {caption ? <Text style={[at.caption, { color: colors.marketplaceBlue }]}>{caption}</Text> : null}
      <Text style={[at.label, { color: colors.marketplaceMuted }]}>{label}</Text>
    </Pressable>
  );
}
const at = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 96,
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 10,
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: brandColors.light.marketplaceNavy,
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: brandColors.light.marketplaceNavy,
    shadowOpacity: 0.16,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  value:    { fontFamily: 'Inter_700Bold', fontSize: 22, letterSpacing: -0.4, lineHeight: 26 },
  caption:  { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.8, marginTop: 2 },
  label:    { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 16, marginTop: 3 },
  arrow:    { position: 'absolute', top: 12, right: 11 },
});

// ── Row link (shortcut / setting row) ─────────────────────────────────────────

function RowLink({
  icon, label, sublabel, badge, onPress, colors, iconColor, destructive, testID, isLast,
}: {
  icon: keyof typeof Feather.glyphMap; label: string; sublabel?: string;
  badge?: string; onPress?: () => void;
  colors: ReturnType<typeof useColors>;
  iconColor?: string; destructive?: boolean; testID?: string; isLast?: boolean;
}) {
  const col = destructive ? colors.authGoogleBrand : iconColor ?? colors.marketplaceNavy;
  return (
    <Pressable onPress={onPress} testID={testID}
      style={({ pressed }) => [
        rl.row,
        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.marketplaceBorder },
        { opacity: pressed ? 0.78 : 1 },
      ]}>
      <View style={[rl.iconBox, { backgroundColor: colors.marketplaceLightBlue }]}>
        <Feather name={icon} size={18} color={col} />
      </View>
      <View style={rl.copy}>
        <Text style={[rl.label, { color: destructive ? col : colors.marketplaceNavy }]}>{label}</Text>
        {sublabel ? <Text style={[rl.sub, { color: colors.marketplaceMuted }]}>{sublabel}</Text> : null}
      </View>
      {badge ? (
        <View style={[rl.badge, { backgroundColor: colors.marketplaceGold }]}>
          <Text style={[rl.badgeText, { color: colors.marketplaceNavy }]}>{badge}</Text>
        </View>
      ) : null}
      {!destructive && <Feather name="chevron-right" size={16} color={colors.marketplaceMuted} />}
    </Pressable>
  );
}
const rl = StyleSheet.create({
  row:       { flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16, paddingVertical: 14, minHeight: 68 },
  iconBox:   { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  copy:      { flex: 1 },
  label:     { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 19 },
  sub:       { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17, marginTop: 2 },
  badge:     { minWidth: 28, height: 28, borderRadius: 9, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
});

function NotificationSettingsPanel({
  colors,
  permission,
  busy,
  message,
  onAction,
  onManage,
}: {
  colors: ReturnType<typeof useColors>;
  permission: NotificationPermissionState | null;
  busy: boolean;
  message: string | null;
  onAction: () => void;
  onManage: () => void;
}) {
  const isBlocked = permission?.status === 'denied' && !permission.canAskAgain;
  const isUnsupported = permission?.status === 'unsupported';
  const statusLabel = permission === null
    ? 'Checking permission…'
    : permission.status === 'granted'
      ? 'Enabled'
      : isUnsupported
        ? 'Unavailable in this build'
        : isBlocked
          ? 'Blocked'
          : 'Not enabled';

  const actionLabel = isBlocked
    ? Platform.OS === 'android' ? 'Open Android Settings' : 'Open Device Settings'
    : 'Enable Notifications';

  return (
    <View style={[notificationPanel.container, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
      <View style={notificationPanel.statusRow}>
        <View style={{ flex: 1 }}>
          <Text style={[notificationPanel.title, { color: colors.foreground }]}>Notification access</Text>
          <Text style={[notificationPanel.description, { color: colors.mutedForeground }]}>
            Get listing updates, visit requests, messages and OG Landmark announcements.
          </Text>
        </View>
        <NavyGradientSurface style={[notificationPanel.statusPill, { backgroundColor: permission?.granted ? colors.action + '18' : colors.muted }]}>
          <Text style={[notificationPanel.statusText, { color: permission?.granted ? colors.action : colors.mutedForeground }]}>
            {statusLabel}
          </Text>
        </NavyGradientSurface>
      </View>

      {message ? (
        <Text testID="profile-notification-status" style={[notificationPanel.message, { color: message.startsWith('Notifications enabled') ? colors.action : colors.destructive }]}>
          {message}
        </Text>
      ) : null}

      {!isUnsupported && permission?.status !== 'granted' ? (
        <NavyGradientPressable
          testID="profile-enable-notifications"
          onPress={onAction}
          disabled={busy}
          style={({ pressed }) => [
            notificationPanel.action,
            { ...glassControlStyle(colors, 'action'), opacity: busy ? 0.55 : pressed ? 0.82 : 1 },
          ]}
        >
          <Feather name={isBlocked ? 'settings' : 'bell'} size={14} color={colors.actionForeground} />
          <Text style={[notificationPanel.actionText, { color: colors.actionForeground }]}>
            {busy ? 'Updating…' : actionLabel}
          </Text>
        </NavyGradientPressable>
      ) : null}
      <Pressable testID="profile-manage-notification-preferences" onPress={onManage} style={[notificationPanel.manageAction, glassControlStyle(colors, 'secondary')]}>
        <Feather name="sliders" size={13} color={colors.action} />
        <Text style={[notificationPanel.manageText, { color: colors.action }]}>Manage alert preferences</Text>
      </Pressable>
    </View>
  );
}

const notificationPanel = StyleSheet.create({
  container:    { borderRadius: 14, padding: 14, gap: 12, marginTop: -2 },
  statusRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title:        { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  description:  { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 3 },
  statusPill:   { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  statusText:   { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  message:      { fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 16 },
  action:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10, paddingVertical: 11 },
  actionText:   { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  manageAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10, borderWidth: 1, paddingVertical: 10 },
  manageText:   { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
});

// ── Profile Completion Card ────────────────────────────────────────────────────

function ProfileCompletionCard({
  user, photoUri, colors, router,
}: {
  user: any; photoUri: string | null;
  colors: ReturnType<typeof useColors>; router: ReturnType<typeof useRouter>;
}) {
  const steps = [
    { label: 'Add profile photo', done: !!photoUri },
    { label: 'Verify phone number', done: !!(user?.phone) },
    { label: 'Add email address', done: !!(user?.email) },
    { label: 'Complete personal info', done: !!(user?.name && user.name.trim().length > 2) },
  ];
  const done  = steps.filter((s) => s.done).length;
  const pct   = Math.round((done / steps.length) * 100);
  if (pct === 100) return null;

  return (
    <AnimatedReveal delay={110}>
      <View style={[pc.card, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
        {/* Header */}
        <View style={pc.header}>
          <LinearGradient
            colors={[colors.marketplaceBlue, colors.marketplaceNavy]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={pc.headerIcon}
          >
            <Feather name="user-check" size={19} color={colors.marketplaceSurface} />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={[pc.title, { color: colors.marketplaceNavy }]}>Complete your profile</Text>
            <Text style={[pc.sub, { color: colors.marketplaceMuted }]}>{done} of {steps.length} steps done</Text>
          </View>
          <Text style={[pc.percent, { color: colors.marketplaceBlue }]}>{pct}%</Text>
        </View>
        {/* Progress bar */}
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: pct }}
          testID="profile-completion-progress"
          style={[pc.track, { backgroundColor: colors.marketplaceSegment }]}
        >
          <LinearGradient
            colors={[colors.marketplaceBlue, colors.marketplaceGold]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[pc.fill, { width: `${pct}%` as any }]}
          />
        </View>
        {/* Steps */}
        <View style={pc.steps}>
          {steps.map((s) =>
            !s.done ? (
              <Pressable
                key={s.label}
                accessibilityRole="button"
                accessibilityLabel={`Add ${s.label.toLowerCase()}`}
                testID={`profile-completion-add-${s.label.toLowerCase().replaceAll(' ', '-')}`}
                onPress={() => router.push('/settings/account' as any)}
                style={({ pressed }) => [
                  pc.pendingStep,
                  {
                    backgroundColor: colors.muted,
                    borderColor: `${colors.marketplaceGold}88`,
                    opacity: pressed ? 0.84 : 1,
                  },
                ]}
              >
                <View style={[pc.pendingDot, { borderColor: colors.marketplaceGold }]} />
                <Text style={[pc.pendingText, { color: colors.marketplaceNavy }]}>{s.label}</Text>
                <View style={[pc.addPill, { backgroundColor: colors.marketplaceGold }]}>
                  <Text style={[pc.addText, { color: colors.marketplaceNavy }]}>Add</Text>
                </View>
              </Pressable>
            ) : (
              <View key={s.label} style={pc.step}>
                <View style={[pc.doneDot, { backgroundColor: colors.marketplaceNavy }]}>
                  <Feather name="check" size={12} color={colors.marketplaceSurface} />
                </View>
                <Text style={[pc.stepText, { color: colors.marketplaceMuted, textDecorationLine: 'line-through' }]}>
                  {s.label}
                </Text>
              </View>
            ),
          )}
        </View>
      </View>
    </AnimatedReveal>
  );
}
const pc = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    marginBottom: 4,
    shadowColor: brandColors.light.marketplaceNavy,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  header:      { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIcon:  { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title:       { fontFamily: 'Inter_700Bold', fontSize: 16, lineHeight: 20 },
  sub:         { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 },
  percent:     { fontFamily: 'Inter_700Bold', fontSize: 18, letterSpacing: -0.3 },
  track:       { height: 7, borderRadius: 4, overflow: 'hidden' },
  fill:        { height: 7, borderRadius: 4 },
  steps:       { gap: 10 },
  pendingStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pendingDot:  { width: 22, height: 22, borderRadius: 11, borderWidth: 1.8 },
  pendingText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 14 },
  addPill:     { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8 },
  addText:     { fontFamily: 'Inter_700Bold', fontSize: 12 },
  step:        { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingVertical: 2 },
  doneDot:     { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  stepText:    { fontFamily: 'Inter_400Regular', fontSize: 13 },
});

// ── Section header ─────────────────────────────────────────────────────────────

function SectionHeader({ title, colors }: { title: string; colors: ReturnType<typeof useColors> }) {
  return <Text style={[styles.sectionTitle, { color: colors.marketplaceNavy }]}>{title}</Text>;
}

type ProfileInfo = { eyebrow: string; title: string; body: string };
const PROFILE_INFO: Record<string, ProfileInfo> = {
  'OG Landmark News': {
    eyebrow: 'FROM THE LANDMARK DESK',
    title: 'OG Landmark News',
    body: 'Keep up with property market updates, new opportunities and the stories shaping real estate across Pakistan.',
  },
  'OG Landmark Blogs': {
    eyebrow: 'THE LANDMARK JOURNAL',
    title: 'OG Landmark Blogs',
    body: 'Thoughtful guides for buyers, sellers and investors — from choosing the right area to making confident property decisions.',
  },
  'Contact Us': {
    eyebrow: 'LET’S TALK PROPERTY',
    title: 'Contact OG Landmark',
    body: 'Our team is ready to help with a listing, a viewing or your next property question. Reach out and we will be happy to guide you.',
  },
};

function ProfileInfoSheet({
  info, onClose, colors, insets,
}: {
  info: ProfileInfo | null; onClose: () => void;
  colors: ReturnType<typeof useColors>; insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  return (
    <SlideSheet visible={Boolean(info)} onClose={onClose} title={info?.title ?? ''} subtitle={info?.eyebrow} colors={colors} insets={insets}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <Text style={{ color: colors.foreground, fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 22 }}>{info?.body}</Text>
      </View>
    </SlideSheet>
  );
}

// ── Guest screen ───────────────────────────────────────────────────────────────

function GuestScreen({
  colors, router, topInset, tabBarHeight, scrollRef,
  focused,
}: {
  colors: ReturnType<typeof useColors>; router: ReturnType<typeof useRouter>;
  topInset: number; tabBarHeight: number; scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  focused: boolean;
}) {
  const onScroll = useTabBarScrollHandler();
  const insets = useSafeAreaInsets();
  const { lang, setLang } = useLanguage();
  const [info, setInfo] = useState<ProfileInfo | null>(null);
  const LOCKED_ITEMS: { icon: keyof typeof Feather.glyphMap; label: string; sub: string }[] = [
    { icon: 'heart', label: 'Favorites', sub: 'Your shortlisted properties' },
    { icon: 'search', label: 'Saved Searches', sub: 'Quick-access search filters' },
    { icon: 'bell', label: 'Search Alerts', sub: 'Get notified on new matches' },
    { icon: 'calendar', label: 'Scheduled Visits', sub: 'Track your booked viewings' },
    { icon: 'message-circle', label: 'My Inquiries', sub: 'Your property inquiries' },
    { icon: 'eye', label: 'Recently Viewed', sub: 'Properties you have opened' },
  ];
  const SETTINGS_ITEMS: { icon: keyof typeof Feather.glyphMap; label: string; sub: string; route: string }[] = [
    { icon: 'globe', label: 'Language', sub: 'English / اردو', route: '/settings/language' },
    { icon: 'help-circle', label: 'Help & Support', sub: 'FAQs, contact us', route: '/settings/help' },
    { icon: 'info', label: 'About OG Landmark', sub: 'Version 1.0', route: '/settings/legal?section=about' },
    { icon: 'shield', label: 'Privacy & Security', sub: 'How we protect your account', route: '/settings/legal?section=security' },
    { icon: 'lock', label: 'Privacy Policy', sub: 'How we handle your information', route: '/settings/privacy' },
    { icon: 'file-text', label: 'Terms & Conditions', sub: 'Terms for using OG Landmark', route: '/settings/legal?section=legal' },
  ];

  return (
    <ScrollView
      ref={scrollRef}
      style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{ paddingTop: topInset + 8, paddingBottom: tabBarHeight + 24, paddingHorizontal: 16 }}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
    >
      {/* Header */}
      <AnimatedReveal>
        <View style={gst.brandHeader}>
          <BrandMark animateOnWeb focused={focused} />
          <Pressable testID="guest-settings" accessibilityLabel="Settings" onPress={() => router.push('/settings' as any)}
            style={({ pressed }) => [gst.settingsButton, { backgroundColor: colors.marketplaceSurface, opacity: pressed ? 0.75 : 1 }]}>
            <Feather name="sliders" size={19} color={colors.marketplaceNavy} />
          </Pressable>
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={70}>
        <View style={[gst.welcomeCard, { borderColor: colors.marketplaceBorder }]}>
          <LinearGradient
            colors={[colors.authHeroTop, colors.authHeroUpper, colors.authHeroLower, colors.authHeroBottom]}
            locations={[0, 0.3, 0.72, 1]}
            start={{ x: 0.05, y: 0 }}
            end={{ x: 0.95, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={gst.heroGlowOuter} />
          <View pointerEvents="none" style={gst.heroGlowInner} />
          <View style={gst.welcomeAvatar}>
            <Feather name="user" size={31} color={colors.marketplaceSurface} />
          </View>
          <Text style={[gst.welcomeName, { color: colors.marketplaceSurface }]}>Welcome, Guest</Text>
          <Text style={[gst.welcomeCopy, { color: colors.marketplaceSurface }]}>
            Sign in to unlock your profile, saved searches, visits and instant alerts.
          </Text>
          <View style={gst.heroChips}>
            {([
              { icon: 'heart', label: 'Favorites' },
              { icon: 'bell', label: 'Alerts' },
              { icon: 'calendar', label: 'Visits' },
            ] as const).map((item) => (
              <View key={item.label} style={gst.heroChip}>
                <Feather name={item.icon} size={13} color={colors.marketplaceGold} />
                <Text style={gst.heroChipText}>{item.label}</Text>
              </View>
            ))}
          </View>
          <NavyGradientPressable testID="guest-sign-in" onPress={() => router.push('/(auth)/login' as any)}
            style={({ pressed }) => [gst.loginBtn, { backgroundColor: colors.marketplaceSurface, opacity: pressed ? 0.86 : 1 }]}>
            <Text style={[gst.loginBtnText, { color: colors.marketplaceNavy }]}>Sign In</Text>
            <Feather name="arrow-right" size={17} color={colors.marketplaceNavy} />
          </NavyGradientPressable>
          <NavyGradientPressable testID="guest-create-account" onPress={() => router.push('/(auth)/signup' as any)}
            accessibilityRole="button" accessibilityLabel="Create Account"
            style={({ pressed }) => [gst.registerBtn, { backgroundColor: colors.marketplaceGold, opacity: pressed ? 0.82 : 1 }]}>
            <Text style={[gst.registerBtnText, { color: colors.marketplaceGoldForeground }]}>Create Account</Text>
          </NavyGradientPressable>
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={110}>
        <Text style={[gst.settingsTitle, { color: colors.marketplaceNavy, marginTop: 4 }]}>Explore OG Landmark</Text>
        <View style={gst.exploreGrid}>
          {[
            { icon: 'home' as const, label: 'Home', route: '/(tabs)', tone: 'blue' },
            { icon: 'plus-circle' as const, label: 'Add Property', route: '/(auth)/login', tone: 'gold' },
            { icon: 'search' as const, label: 'Search Properties', route: '/explore', displayLabel: 'Search', tone: 'blue' },
            { icon: 'trending-up' as const, label: 'OG Landmark News', displayLabel: 'News', info: PROFILE_INFO['OG Landmark News'], tone: 'blue' },
            { icon: 'edit-3' as const, label: 'OG Landmark Blogs', displayLabel: 'Blogs', info: PROFILE_INFO['OG Landmark Blogs'], tone: 'blue' },
            { icon: 'phone' as const, label: 'Contact Us', info: PROFILE_INFO['Contact Us'], tone: 'gold' },
          ].map((item) => (
            <Pressable key={item.label} accessibilityRole="button" testID={`guest-menu-${item.label.toLowerCase().replaceAll(' ', '-')}`}
              accessibilityLabel={item.label}
              onPress={() => item.info ? setInfo(item.info) : router.push((item.route ?? '/explore') as any)}
              style={({ pressed }) => [gst.exploreTile, { backgroundColor: colors.marketplaceSurface, opacity: pressed ? 0.82 : 1 }]}>
              <View style={[gst.exploreIcon, item.tone === 'gold'
                ? { backgroundColor: colors.marketplaceGold }
                : { backgroundColor: colors.marketplaceBlue }]}>
                <Feather name={item.icon} size={20} color={item.tone === 'gold' ? colors.marketplaceGoldForeground : colors.marketplaceSurface} />
              </View>
              <Text style={[gst.exploreLabel, { color: colors.marketplaceNavy }]}>{item.displayLabel ?? item.label}</Text>
            </Pressable>
          ))}
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={140}>
        <View style={gst.activityHeading} accessibilityLabel="Your Activity">
          <Text style={[gst.activityTitle, { color: colors.marketplaceNavy }]}>Your activity</Text>
          <View style={gst.unlockBadge}>
            <Feather name="lock" size={12} color={colors.marketplaceGoldForeground} />
            <Text style={gst.unlockText}>Sign in to unlock</Text>
          </View>
        </View>
        <View style={[gst.activityList, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
          {LOCKED_ITEMS.map((item, index) => (
            <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={`${item.label}, sign in required`}
              testID={`guest-shortcut-${item.label.toLowerCase().replaceAll(' ', '-')}`}
              onPress={() => router.push('/(auth)/login' as any)}
              style={({ pressed }) => [gst.activityRow, index < LOCKED_ITEMS.length - 1 && { borderBottomColor: colors.marketplaceBorder, borderBottomWidth: StyleSheet.hairlineWidth }, { opacity: pressed ? 0.78 : 1 }]}>
              <View style={[gst.activityIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                <Feather name={item.icon} size={21} color={colors.marketplaceBlue} />
              </View>
              <View style={gst.activityCopy}>
                <Text style={[gst.activityLabel, { color: colors.marketplaceNavy }]}>{item.label}</Text>
                <Text style={[gst.activitySub, { color: colors.marketplaceMuted }]}>{item.sub}</Text>
              </View>
              <View style={[gst.signInPill, { backgroundColor: colors.marketplaceInput, borderColor: colors.marketplaceBorder }]}>
                <Feather name="lock" size={12} color={colors.marketplaceBlue} />
                <Text style={[gst.signInPillText, { color: colors.marketplaceNavy }]}>Sign In</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={180}>
        <View style={gst.sellerCard}>
          <LinearGradient
            colors={[colors.authHeroTop, colors.authHeroUpper, colors.authHeroLower, colors.authHeroBottom]}
            locations={[0, 0.34, 0.72, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={gst.sellerGlow} />
          <Text style={gst.sellerTitle}>Have a property to sell or rent?</Text>
          <Text style={gst.sellerCopy}>Post an ad in minutes and reach verified buyers.</Text>
          <NavyGradientPressable
            onPress={() => router.push('/(auth)/login' as any)}
            accessibilityRole="button"
            accessibilityLabel="Add Property"
            style={({ pressed }) => [gst.sellerButton, { backgroundColor: colors.marketplaceSurface, opacity: pressed ? 0.84 : 1 }]}
          >
            <Feather name="plus" size={16} color={colors.marketplaceNavy} />
            <Text style={gst.sellerButtonText}>Add Property</Text>
          </NavyGradientPressable>
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={220}>
        <Text style={[gst.settingsTitle, { color: colors.marketplaceNavy }]}>Settings</Text>
        <View style={[gst.activityList, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
          {SETTINGS_ITEMS.map((item) => (
            item.label === 'Language' ? (
              <View key={item.label} style={[gst.languageRow, { borderBottomColor: colors.marketplaceBorder }]}>
                <Pressable
                  testID={`guest-setting-${item.label.toLowerCase().replaceAll(' ', '-')}`}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => router.push(item.route as any)}
                  style={({ pressed }) => [gst.languageMain, { opacity: pressed ? 0.76 : 1 }]}
                >
                  <View style={[gst.activityIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                    <Feather name={item.icon} size={20} color={colors.marketplaceBlue} />
                  </View>
                  <View style={gst.activityCopy}>
                    <Text style={[gst.activityLabel, { color: colors.marketplaceNavy }]}>{item.label}</Text>
                    <Text style={[gst.activitySub, { color: colors.marketplaceMuted }]}>{item.sub}</Text>
                  </View>
                </Pressable>
                <View style={[gst.languageControl, { backgroundColor: colors.marketplaceSegment }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="English"
                    accessibilityState={{ selected: lang === 'en' }}
                    onPress={() => { void setLang('en'); }}
                    style={[gst.languageOption, lang === 'en' && { backgroundColor: colors.marketplaceNavy }]}
                  >
                    <Text style={[gst.languageText, { color: lang === 'en' ? colors.marketplaceSurface : colors.marketplaceMuted }]}>English</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Urdu"
                    accessibilityState={{ selected: lang === 'ur' }}
                    onPress={() => { void setLang('ur'); }}
                    style={[gst.languageOption, lang === 'ur' && { backgroundColor: colors.marketplaceNavy }]}
                  >
                    <Text style={[gst.languageText, { color: lang === 'ur' ? colors.marketplaceSurface : colors.marketplaceMuted }]}>اردو</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                key={item.label}
                testID={`guest-setting-${item.label.toLowerCase().replaceAll(' ', '-')}`}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => router.push(item.route as any)}
                style={({ pressed }) => [gst.activityRow, { borderBottomColor: colors.marketplaceBorder, opacity: pressed ? 0.78 : 1 }]}
              >
                <View style={[gst.activityIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                  <Feather name={item.icon} size={20} color={colors.marketplaceBlue} />
                </View>
                <View style={gst.activityCopy}>
                  <Text style={[gst.activityLabel, { color: colors.marketplaceNavy }]}>{item.label}</Text>
                  <Text style={[gst.activitySub, { color: colors.marketplaceMuted }]}>{item.sub}</Text>
                </View>
                <Feather name="chevron-right" size={17} color={colors.marketplaceMuted} />
              </Pressable>
            )
          ))}
        </View>
      </AnimatedReveal>

      <Text style={[gst.footer, { color: colors.marketplaceMuted }]}>OG Landmark v1.0 · Guest Mode</Text>
      <ProfileInfoSheet info={info} onClose={() => setInfo(null)} colors={colors} insets={insets} />
    </ScrollView>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const colors  = useColors();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const { user, role, isLoggedIn, logout } = useAuth();
  const { tr, lang, setLang }  = useLanguage();
  const { savedIds } = useSaved();
  const onScroll = useTabBarScrollHandler();
  const guestScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [profileFocused, setProfileFocused] = useState(false);

  useFocusEffect(useCallback(() => {
    setProfileFocused(true);
    return () => setProfileFocused(false);
  }, []));
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [profileContent, setProfileContent] = useState<any>(null);
  const [profileInfo, setProfileInfo] = useState<ProfileInfo | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionState | null>(null);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);
  useEffect(() => {
    getMobileSettings().then((settings) => setProfileContent(settings.content?.screens?.profile)).catch(() => undefined);
  }, []);

  const refreshNotificationPermission = useCallback(async () => {
    try {
      setNotificationPermission(await getNotificationPermissionState());
    } catch {
      setNotificationPermission(null);
      setNotificationMessage('Could not check notification access right now.');
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    void refreshNotificationPermission();
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refreshNotificationPermission();
    });
    return () => appStateSubscription.remove();
  }, [isLoggedIn, refreshNotificationPermission]);

  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);

  // ── Generic state ──────────────────────────────────────────────────────────
  const [listingsCount,   setListingsCount]   = useState(0);
  const [agentLeadsCount, setAgentLeadsCount] = useState(0);
  const [photoUri,        setPhotoUri]        = useState<string | null>(null);

  // ── Buyer-specific state ───────────────────────────────────────────────────
  const [inquiries,       setInquiries]       = useState<Inquiry[]>([]);
  const [visitHistory,    setVisitHistory]    = useState<VisitRecord[]>([]);
  const [savedSearches,   setSavedSearches]   = useState<SavedSearch[]>([]);
  const [myVisits,        setMyVisits]        = useState<MyVisitEntry[]>([]);

  // Modal open states
  const [inquiriesOpen,   setInquiriesOpen]   = useState(false);
  const [historyOpen,     setHistoryOpen]     = useState(false);
  const [searchesOpen,    setSearchesOpen]    = useState(false);
  const [visitsOpen,      setVisitsOpen]      = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!isLoggedIn) {
        const scrollResetFrame = requestAnimationFrame(() => {
          guestScrollRef.current?.scrollTo({ y: 0, animated: false });
        });
        setPhotoUri(null);
        setListingsCount(0);
        setAgentLeadsCount(0);
        setInquiries([]);
        setSavedSearches([]);
        setMyVisits([]);
        return () => cancelAnimationFrame(scrollResetFrame);
      }

      void refreshNotificationPermission();
      void getProfilePhoto()
        .then(setPhotoUri)
        .catch(() => setPhotoUri(null));

      if (role === 'agent' || role === 'user' || role === 'buyer') {
        void getMyListings()
          .then((myL) => setListingsCount(myL.length))
          .catch(() => setListingsCount(0));
      }

      if (role === 'agent') {
        void getLeads()
          .then((leads) => setAgentLeadsCount(leads.length))
          .catch(() => setAgentLeadsCount(0));
      }

      if (role === 'user' || role === 'buyer' || role === null) {
        void getInquiries().then(setInquiries).catch(() => setInquiries([]));
        void getVisitHistory().then(setVisitHistory).catch(() => setVisitHistory([]));
        void getSavedSearches().then(setSavedSearches).catch(() => setSavedSearches([]));
        if (user?.id) {
          void Promise.all([
            getSiteVisitsByBuyer(user.id),
            getAgentVisitsByBuyer(user.id),
          ]).then(([siteVisits, agentVisits]) => {
            const combined: MyVisitEntry[] = [
              ...siteVisits.map((v) => ({
                id:           v.id,
                kind:         'developer' as const,
                title:        v.projectName,
                location:     v.projectLocation ?? 'Okara District',
                contactName:  v.contactName ?? '',
                contactPhone: v.contactPhone ?? '',
                date:         v.date,
                time:         v.time,
                visitorCount: v.visitorCount,
                status:       v.status,
                rescheduleDate: v.rescheduleDate,
                rescheduleTime: v.rescheduleTime,
                createdAt:    v.createdAt,
              })),
              ...agentVisits.map((v) => ({
                id:           v.id,
                kind:         'agent' as const,
                title:        v.propertyTitle,
                location:     v.propertyCity,
                contactName:  v.contactName ?? '',
                contactPhone: v.contactPhone ?? '',
                date:         v.date,
                time:         v.time,
                visitorCount: v.visitorCount ?? 1,
                status:       v.status,
                createdAt:    v.createdAt,
              })),
            ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            setMyVisits(combined);
          }).catch(() => setMyVisits([]));
        } else {
          setMyVisits([]);
        }
      }
    }, [isLoggedIn, refreshNotificationPermission, role, user?.id]),
  );

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleDeleteInquiry = async (id: string) => {
    await deleteInquiry(id);
    setInquiries((prev) => prev.filter((i) => i.id !== id));
  };
  const handleRemoveVisit = async (propertyId: number) => {
    await removeVisit(propertyId);
    setVisitHistory((prev) => prev.filter((v) => v.propertyId !== propertyId));
  };
  const handleClearHistory = async () => {
    await clearVisitHistory();
    setVisitHistory([]);
  };
  const handleDeleteSearch = async (id: string) => {
    await deleteSavedSearch(id);
    setSavedSearches((prev) => prev.filter((s) => s.id !== id));
  };

  // Profile actions are private. Guests must sign in before opening activity,
  // saved content, settings, or any other account-only destination.
  const requireSignIn = (action: () => void) => {
    if (!isLoggedIn) {
      router.push('/(auth)/login');
      return;
    }
    action();
  };

  const confirmDeleteAccount = async () => {
    if (!user?.id || deletingAccount) return;
    setDeletingAccount(true);
    try {
      await deleteMyAccount(user.id);
      await clearLocalAccountData();
      await logout();
      router.replace('/(auth)/login');
    } catch (err: unknown) {
      Alert.alert(
        'Could not delete account',
        err instanceof Error ? err.message : 'Please check your connection and try again.',
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleDeleteAccount = () => {
    if (!user?.id || deletingAccount) return;
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account and removes its saved data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: () => { void confirmDeleteAccount(); },
        },
      ],
    );
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  const notificationSummary = notificationPermission === null
    ? 'Checking notification access…'
    : notificationPermission.status === 'granted'
      ? 'Enabled for listings, visits, messages and announcements'
      : notificationPermission.status === 'unsupported'
        ? 'Unavailable in this build'
        : notificationPermission.status === 'denied' && !notificationPermission.canAskAgain
          ? Platform.OS === 'android' ? 'Blocked · Open Android Settings' : 'Blocked · Update device settings'
          : 'Off · Tap to enable';

  const handleNotificationAction = async () => {
    if (notificationBusy || !user?.id) return;
    setNotificationMessage(null);

    if (notificationPermission?.status === 'denied' && !notificationPermission.canAskAgain) {
      if (Platform.OS === 'web') {
        setNotificationMessage('Notifications are blocked in this browser. Update your browser settings.');
        return;
      }
      try {
        await Linking.openSettings();
      } catch {
        setNotificationMessage('Could not open device settings. Please enable notifications there.');
      }
      return;
    }

    setNotificationBusy(true);
    try {
      const result = await registerPushTokenForUser(String(user.id));
      if (result.status === 'registered') {
        setNotificationMessage('Notifications enabled for listings, visits, messages and announcements.');
      } else if (result.status === 'denied') {
        setNotificationMessage(
          result.canAskAgain
            ? 'Notifications are still off. Tap Enable Notifications to try again.'
            : 'Notifications are blocked. Open device settings to enable them.',
        );
      } else if (result.status === 'unsupported') {
        setNotificationMessage('Push notifications are unavailable in this build.');
      } else {
        setNotificationMessage('Could not register notifications for this account.');
      }
      await refreshNotificationPermission();
    } catch {
      setNotificationMessage('Could not enable notifications right now. Please try again.');
      await refreshNotificationPermission();
    } finally {
      setNotificationBusy(false);
    }
  };

  // ── Guest: show dedicated screen with no activity counts ─────────────────
  if (!isLoggedIn) {
    return <GuestScreen colors={colors} router={router} topInset={topInset} tabBarHeight={tabBarHeight} scrollRef={guestScrollRef} focused={profileFocused} />;
  }

  // ── Profile card values (logged-in only) ─────────────────────────────────
  const initials    = user?.name ? user.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase() : 'OG';
  const displayName = user?.companyName ?? user?.agencyName ?? user?.name ?? '';
  const userEmail   = user?.email ?? '';
  const userPhone   = user?.phone ?? '';
  const memberSince = user?.joinedAt
    ? new Date(user.joinedAt).toLocaleDateString('en-PK', { month: 'long', year: 'numeric' })
    : '';
  const isVerified  = user?.verificationStatus === 'verified';
  const isPending   = user?.verificationStatus === 'pending';

  // ── Common settings for all roles ────────────────────────────────────────
  const commonSettings = [
    { icon: 'user'         as const, label: 'Personal Information', sub: 'Name, address and profile photo', route: '/settings/account' },
    { icon: 'smartphone'   as const, label: 'Phone & Email',        sub: userPhone || userEmail || 'Update contact details', route: '/settings/account' },
    { icon: 'bell'         as const, label: 'Notifications',        sub: notificationPermission === null ? 'Check notification access' : notificationSummary, route: null },
    { icon: 'shield'       as const, label: 'Privacy & Security',   sub: 'How we protect your account', route: '/settings/legal?section=security' },
    { icon: 'help-circle'  as const, label: 'Help & Support',       sub: 'FAQs and contact us', route: '/settings/help' },
    { icon: 'lock'         as const, label: 'Privacy Policy',       sub: 'How we handle your information', route: '/settings/privacy' },
    { icon: 'file-text'    as const, label: 'Terms & Conditions',   sub: 'Terms for using OG Landmark', route: '/settings/legal?section=legal' },
    { icon: 'info'         as const, label: 'About OG Landmark',    sub: 'Our platform and principles', route: '/settings/legal?section=about' },
  ];

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{ paddingTop: topInset + 8, paddingBottom: tabBarHeight + 24, paddingHorizontal: 16 }}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
    >
      <LinearGradient
        colors={[colors.marketplaceGlow, colors.marketplaceCanvas]}
        style={styles.topAtmosphere}
        pointerEvents="none"
      />

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <AnimatedReveal>
        <View style={styles.header}>
          <View style={styles.headerBrand}>
            <BrandMark animateOnWeb focused={profileFocused} />
            <Text style={[styles.profileSubtitle, { color: colors.marketplaceMuted }]}>
              {profileContent?.subtitle || 'Your property account, in one place'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <View style={[styles.iconButton, { backgroundColor: colors.marketplaceSurface }]}>
              <NotificationBell compact />
            </View>
            <Pressable testID="profile-settings" accessibilityLabel="Settings" onPress={() => router.push('/settings' as any)}
              style={({ pressed }) => [styles.iconButton, { backgroundColor: colors.marketplaceSurface, opacity: pressed ? 0.76 : 1 }]}>
              <Feather name="sliders" size={18} color={colors.marketplaceNavy} />
            </Pressable>
          </View>
        </View>
      </AnimatedReveal>

      {/* ── Profile card ───────────────────────────────────────────────── */}
      <AnimatedReveal delay={50}>
        <LinearGradient
          colors={[colors.marketplaceBlue, colors.splashGradientMid, colors.splashGradientBottom]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.profileCard, { borderColor: `${colors.marketplaceGold}66` }]}
        >
          <View style={styles.cardGlowOuter} pointerEvents="none" />
          <View style={styles.cardGlowInner} pointerEvents="none" />
          <View style={styles.profileIdentity}>
            <View style={styles.avatarWrap}>
              <View style={styles.avatar}>
                {photoUri
                  ? <Image source={{ uri: photoUri }} style={styles.avatarPhoto} />
                  : <Text style={styles.avatarText}>{initials}</Text>}
              </View>
              <Pressable
                testID="profile-avatar-edit"
                accessibilityRole="button"
                accessibilityLabel="Edit profile photo"
                onPress={() => router.push('/settings/account' as any)}
                style={({ pressed }) => [styles.avatarCamera, { backgroundColor: colors.marketplaceGold, opacity: pressed ? 0.76 : 1 }]}
                hitSlop={6}
              >
                <Feather name="camera" size={11} color={colors.marketplaceNavy} />
              </Pressable>
            </View>
            <View style={styles.profileCopy}>
              <Text style={styles.pcGreeting}>{tr('profileHi')}</Text>
              <Text style={styles.pcName} numberOfLines={2}>{displayName}</Text>
              <View style={styles.pcMeta}>
                <View style={styles.rolePill}>
                  <Feather name={role ? (roleIcons[role] ?? 'user') : 'user'} size={11} color={colors.marketplaceSurface} />
                  <Text style={styles.rolePillText}>{role ? (roleLabels(tr)[role] ?? 'User') : 'User'}</Text>
                </View>
                {isVerified && (
                  <View style={[styles.rolePill, styles.verifiedPill]}>
                    <Feather name="check-circle" size={11} color={colors.marketplaceNavy} />
                    <Text style={[styles.rolePillText, styles.verifiedPillText]}>Verified</Text>
                  </View>
                )}
                {isPending && (
                  <View style={[styles.rolePill, styles.verifiedPill]}>
                    <Feather name="clock" size={11} color={colors.marketplaceNavy} />
                    <Text style={[styles.rolePillText, styles.verifiedPillText]}>Pending</Text>
                  </View>
                )}
              </View>
            </View>
            <Pressable testID="profile-edit-account" accessibilityRole="button" accessibilityLabel="Edit profile"
              onPress={() => router.push('/settings/account' as any)}
              style={({ pressed }) => [styles.editBtn, { backgroundColor: colors.marketplaceGold, opacity: pressed ? 0.78 : 1 }]}>
              <Feather name="edit-2" size={15} color={colors.marketplaceNavy} />
              <Text style={[styles.editBtnText, { color: colors.marketplaceNavy }]}>Edit</Text>
            </Pressable>
          </View>
          {(userEmail || userPhone || memberSince) ? (
            <View style={styles.profileDetails}>
              {userEmail ? (
                <View style={styles.profileDetail}>
                  <Feather name="mail" size={14} color={colors.marketplaceGold} />
                  <Text style={styles.profileDetailText} numberOfLines={1}>{userEmail}</Text>
                </View>
              ) : null}
              {userPhone ? (
                <View style={styles.profileDetail}>
                  <Feather name="phone" size={14} color={colors.marketplaceGold} />
                  <Text style={styles.profileDetailText} numberOfLines={1}>{userPhone}</Text>
                </View>
              ) : null}
              {memberSince ? (
                <View style={styles.memberSince}>
                  <Feather name="calendar" size={14} color={colors.marketplaceGold} />
                  <Text style={styles.pcSince}>Member since {memberSince}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </LinearGradient>
      </AnimatedReveal>

      {/* ── Profile completion ─────────────────────────────────────────── */}
      <ProfileCompletionCard user={user} photoUri={photoUri} colors={colors} router={router} />
      <AnimatedReveal delay={80}>
        <NotificationSettingsPanel
          colors={colors}
          permission={notificationPermission}
          busy={notificationBusy}
          message={notificationMessage}
          onAction={() => { void handleNotificationAction(); }}
          onManage={() => router.push('/settings/notifications' as any)}
        />
      </AnimatedReveal>

      {/* ── BUYER ──────────────────────────────────────────────────────── */}
      {(role === 'user' || role === 'buyer') && (
        <>
          {/* Activity stats strip */}
          <AnimatedReveal delay={120}>
            <SectionHeader title="Your activity" colors={colors} />
            <View style={[styles.statsStrip, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
              <Stat v={String(savedIds.length)}     l="Saved"     icon="heart"          highlighted onPress={() => router.push('/(tabs)/saved')} colors={colors} />
              <View style={[styles.statDiv, { backgroundColor: colors.marketplaceBorder }]} />
              <Stat v={String(inquiries.length)}    l="Inquiries" icon="message-square" onPress={() => setInquiriesOpen(true)} colors={colors} />
              <View style={[styles.statDiv, { backgroundColor: colors.marketplaceBorder }]} />
              <Stat v={String(myVisits.length)}     l="Visits"    icon="calendar"       onPress={() => setVisitsOpen(true)} colors={colors} />
              <View style={[styles.statDiv, { backgroundColor: colors.marketplaceBorder }]} />
              <Stat v={String(visitHistory.length)} l="Viewed"    icon="eye"            onPress={() => setHistoryOpen(true)} colors={colors} />
            </View>
          </AnimatedReveal>

          {/* Quick access tiles */}
          <AnimatedReveal delay={160}>
            <SectionHeader title="Quick access" colors={colors} />
            <View style={styles.tilesRow}>
              <ActivityTile icon="message-square" label="Inquiries"
                value={String(inquiries.length)}
                caption={inquiries.filter((i) => i.status === 'replied').length > 0
                  ? `${inquiries.filter((i) => i.status === 'replied').length} REPLIED` : undefined}
                onPress={() => setInquiriesOpen(true)} colors={colors} />
              <ActivityTile icon="calendar" label="Visits"
                value={String(myVisits.length)}
                caption={myVisits.filter((v) => v.status === 'Confirmed').length > 0
                  ? `${myVisits.filter((v) => v.status === 'Confirmed').length} CONFIRMED` : undefined}
                onPress={() => setVisitsOpen(true)} colors={colors} />
              <ActivityTile icon="bookmark" label={'Saved\nsearches'}
                value={String(savedSearches.length)}
                onPress={() => setSearchesOpen(true)} colors={colors} />
            </View>
          </AnimatedReveal>

          {/* Shortcuts */}
          <AnimatedReveal delay={200}>
            <View style={styles.menuGroup}>
              <RowLink icon="home" label="My listed properties"
                sublabel={listingsCount > 0 ? `${listingsCount} propert${listingsCount !== 1 ? 'ies' : 'y'} listed` : 'View properties you have listed'}
                badge={listingsCount > 0 ? String(listingsCount) : undefined}
                onPress={() => router.push('/my-properties' as any)} colors={colors} />
              <RowLink icon="heart" label="Favorites"
                sublabel={savedIds.length > 0 ? `${savedIds.length} propert${savedIds.length !== 1 ? 'ies' : 'y'} shortlisted` : 'Your favourites'}
                badge={savedIds.length > 0 ? String(savedIds.length) : undefined}
                onPress={() => router.push('/(tabs)/saved')} colors={colors} />
              {profileContent?.showRecentlyViewed !== false && <RowLink icon="eye" label="Recently viewed"
                sublabel={visitHistory.length > 0 ? `${visitHistory.length} properties opened` : 'Properties you have opened'}
                onPress={() => setHistoryOpen(true)} colors={colors} />}
              <RowLink icon="search" label="Saved searches"
                sublabel={savedSearches.length > 0 ? `${savedSearches.length} searches saved` : 'Quick-access search filters'}
                onPress={() => setSearchesOpen(true)} colors={colors} />
              <RowLink icon="tool" label="Tools & calculators"
                sublabel="Area calc · Price estimator · ROI"
                onPress={() => router.push('/tools' as any)} colors={colors} isLast />
            </View>
          </AnimatedReveal>
        </>
      )}

      {/* ── BUSINESS ASSOCIATE ─────────────────────────────────────────── */}
      {role === 'agent' && (
        <>
          <AnimatedReveal delay={120}>
            <SectionHeader title="Business Associate Activity" colors={colors} />
            <View style={[styles.statsStrip, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
              <Stat v={String(listingsCount)}    l="Listings"  icon="home"           highlighted onPress={() => router.push('/my-properties' as any)} colors={colors} />
              <View style={[styles.statDiv, { backgroundColor: colors.marketplaceBorder }]} />
              <Stat v={String(agentLeadsCount)}  l="Leads"     icon="users"          onPress={() => router.push('/(tabs)/leads' as any)} colors={colors} />
              <View style={[styles.statDiv, { backgroundColor: colors.marketplaceBorder }]} />
              <Stat v={String(inquiries.length)} l="Inquiries" icon="message-square" onPress={() => setInquiriesOpen(true)} colors={colors} />
              <View style={[styles.statDiv, { backgroundColor: colors.marketplaceBorder }]} />
              <Stat v={String(myVisits.length)}  l="Visits"    icon="calendar"       onPress={() => setVisitsOpen(true)} colors={colors} />
            </View>
          </AnimatedReveal>

          <AnimatedReveal delay={160}>
            <SectionHeader title="Quick access" colors={colors} />
            <View style={styles.tilesRow}>
              <ActivityTile icon="home" label="Listings" value={String(listingsCount)} onPress={() => router.push('/my-properties' as any)} colors={colors} />
              <ActivityTile icon="users" label="Leads" value={String(agentLeadsCount)} onPress={() => router.push('/(tabs)/leads' as any)} colors={colors} />
              <ActivityTile icon="message-square" label="Inquiries" value={String(inquiries.length)} onPress={() => setInquiriesOpen(true)} colors={colors} />
            </View>
            <View style={styles.menuGroup}>
              <RowLink icon="home" label="My Listings"
                sublabel={`${listingsCount} active listing${listingsCount !== 1 ? 's' : ''}`}
                badge={listingsCount > 0 ? String(listingsCount) : undefined}
                onPress={() => router.push('/my-properties' as any)} colors={colors} />
              <RowLink icon="users" label="Leads"
                sublabel={`${agentLeadsCount} lead${agentLeadsCount !== 1 ? 's' : ''}`}
                badge={agentLeadsCount > 0 ? String(agentLeadsCount) : undefined}
                onPress={() => router.push('/(tabs)/leads' as any)} colors={colors} />
              <RowLink icon="message-square" label="Inquiries"
                sublabel={`${inquiries.length} inquiry${inquiries.length !== 1 ? 'ies' : 'y'}`}
                badge={inquiries.length > 0 ? String(inquiries.length) : undefined}
                onPress={() => setInquiriesOpen(true)} colors={colors} />
              <RowLink icon="calendar" label="Scheduled Visits"
                sublabel={`${myVisits.length} visit${myVisits.length !== 1 ? 's' : ''} booked`}
                badge={myVisits.length > 0 ? String(myVisits.length) : undefined}
                onPress={() => setVisitsOpen(true)} colors={colors} />
              <RowLink icon="tool" label="Tools & calculators"
                sublabel="Area calc · Price estimator · ROI"
                onPress={() => router.push('/tools' as any)} colors={colors} isLast />
            </View>
          </AnimatedReveal>
        </>
      )}

      {/* ── DEVELOPER ──────────────────────────────────────────────────── */}
      {role === 'developer' && (
        <>
          <AnimatedReveal delay={120}>
            <SectionHeader title="Developer Activity" colors={colors} />
            <View style={[styles.statsStrip, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
              <Stat v={String(listingsCount)}   l="Projects" icon="layers" highlighted colors={colors} />
              <View style={[styles.statDiv, { backgroundColor: colors.marketplaceBorder }]} />
              <Stat v={String(agentLeadsCount)} l="Leads"    icon="users"  colors={colors} />
              <View style={[styles.statDiv, { backgroundColor: colors.marketplaceBorder }]} />
              <Stat v="—"                       l="Units"    icon="grid"   colors={colors} />
            </View>
          </AnimatedReveal>

          <AnimatedReveal delay={160}>
            <SectionHeader title="Quick access" colors={colors} />
            <View style={styles.tilesRow}>
              <ActivityTile icon="layers" label="Projects" value={String(listingsCount)} onPress={() => router.push('/(tabs)/projects' as any)} colors={colors} />
              <ActivityTile icon="users" label="Leads" value={String(agentLeadsCount)} onPress={() => router.push('/(tabs)/leads' as any)} colors={colors} />
              <ActivityTile icon="bar-chart-2" label="Analytics" value="View" onPress={() => router.push('/settings/analytics' as any)} colors={colors} />
            </View>
            <View style={styles.menuGroup}>
              <RowLink icon="layers" label="My Projects"
                sublabel="Manage your developments"
                badge={listingsCount > 0 ? String(listingsCount) : undefined}
                onPress={() => router.push('/(tabs)/projects' as any)} colors={colors} />
              <RowLink icon="users" label="Leads & Enquiries"
                sublabel={`${agentLeadsCount} lead${agentLeadsCount !== 1 ? 's' : ''}`}
                badge={agentLeadsCount > 0 ? String(agentLeadsCount) : undefined}
                onPress={() => router.push('/(tabs)/leads' as any)} colors={colors} />
              <RowLink icon="bar-chart-2" label="Project Analytics"
                sublabel="Views, inquiries, performance"
                onPress={() => router.push('/settings/analytics' as any)} colors={colors} />
              <RowLink icon="tool" label="Tools & calculators"
                sublabel="Area calc · Price estimator · ROI"
                onPress={() => router.push('/tools' as any)} colors={colors} isLast />
            </View>
          </AnimatedReveal>
        </>
      )}

      <AnimatedReveal delay={240}>
        <SectionHeader title="Explore OG Landmark" colors={colors} />
        <View style={styles.menuGroup}>
          <RowLink icon="home" label="Home" sublabel="Return to property discovery"
            onPress={() => router.push('/(tabs)' as any)} colors={colors} testID="profile-menu-home" />
          <RowLink icon="plus-circle" label="Add Property" sublabel="Create a property listing"
            onPress={() => router.push('/(tabs)/post-ad' as any)} colors={colors} testID="profile-menu-add-property" />
          <RowLink icon="search" label="Search Properties" sublabel="Browse homes, plots and more"
            onPress={() => router.push('/explore' as any)} colors={colors} testID="profile-menu-search-properties" />
          {role !== 'buyer' && role !== 'user' && <>
            <RowLink icon="heart" label="Favorites" sublabel="Your shortlisted properties"
              onPress={() => router.push('/(tabs)/saved')} colors={colors} testID="profile-menu-favorites" />
            <RowLink icon="bookmark" label="Saved Searches" sublabel="Quick-access search filters"
              onPress={() => setSearchesOpen(true)} colors={colors} testID="profile-menu-saved-searches" />
          </>}
          <RowLink icon="trending-up" label="OG Landmark News" sublabel="Property market updates"
            onPress={() => setProfileInfo(PROFILE_INFO['OG Landmark News'])} colors={colors} testID="profile-menu-news" />
          <RowLink icon="edit-3" label="OG Landmark Blogs" sublabel="Ideas for better property decisions"
            onPress={() => setProfileInfo(PROFILE_INFO['OG Landmark Blogs'])} colors={colors} testID="profile-menu-blogs" />
          <RowLink icon="info" label="About Us" sublabel="Our company, purpose and principles"
            onPress={() => router.push('/settings/legal?section=about' as any)} colors={colors} testID="profile-menu-about" />
          <RowLink icon="phone" label="Contact Us" sublabel="We are here to help"
            onPress={() => setProfileInfo(PROFILE_INFO['Contact Us'])} colors={colors} testID="profile-menu-contact" />
          <RowLink icon="lock" label="Privacy Policy" sublabel="How we handle your information"
            onPress={() => router.push('/settings/privacy' as any)} colors={colors} testID="profile-menu-privacy-policy" />
          <RowLink icon="file-text" label="Terms & Conditions" sublabel="Terms for using OG Landmark"
            onPress={() => router.push('/settings/legal?section=legal' as any)} colors={colors} testID="profile-menu-terms" />
          <View style={[styles.languageRow, role === 'admin' && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.marketplaceBorder }]}>
            <Pressable
              testID="profile-menu-language"
              accessibilityRole="button"
              accessibilityLabel="Language settings"
              onPress={() => router.push('/settings/language' as any)}
              style={({ pressed }) => [styles.languageMain, { opacity: pressed ? 0.78 : 1 }]}
            >
              <View style={[rl.iconBox, { backgroundColor: colors.marketplaceLightBlue }]}>
                <Feather name="globe" size={18} color={colors.marketplaceNavy} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[rl.label, { color: colors.marketplaceNavy }]}>Language</Text>
                <Text style={[rl.sub, { color: colors.marketplaceMuted }]}>English / اردو</Text>
              </View>
            </Pressable>
            <View style={[styles.languageControl, { backgroundColor: colors.marketplaceSegment }]}>
              <Pressable
                testID="profile-language-en"
                accessibilityRole="button"
                accessibilityLabel="English"
                accessibilityState={{ selected: lang === 'en' }}
                onPress={() => { void setLang('en'); }}
                style={[styles.languageOption, lang === 'en' && { backgroundColor: colors.marketplaceNavy }]}
              >
                <Text style={[styles.languageOptionText, { color: lang === 'en' ? colors.marketplaceSurface : colors.marketplaceMuted }]}>English</Text>
              </Pressable>
              <Pressable
                testID="profile-language-ur"
                accessibilityRole="button"
                accessibilityLabel="Urdu"
                accessibilityState={{ selected: lang === 'ur' }}
                onPress={() => { void setLang('ur'); }}
                style={[styles.languageOption, lang === 'ur' && { backgroundColor: colors.marketplaceNavy }]}
              >
                <Text style={[styles.languageOptionText, { color: lang === 'ur' ? colors.marketplaceSurface : colors.marketplaceMuted }]}>اردو</Text>
              </Pressable>
            </View>
          </View>
          {role === 'admin' && <>
            <RowLink icon="shield" label="Admin Dashboard" sublabel="Stats, approvals & overview"
              onPress={() => router.push('/admin/' as any)} colors={colors} testID="profile-menu-admin-dashboard" />
            <RowLink icon="home" label="Property Management" sublabel="Approve, reject & feature listings"
              onPress={() => router.push('/admin/properties' as any)} colors={colors} testID="profile-menu-property-management" />
            <RowLink icon="users" label="User Management" sublabel="View & manage user accounts"
              onPress={() => router.push('/admin/users' as any)} colors={colors} testID="profile-menu-user-management" />
            <RowLink icon="settings" label="App Settings" sublabel="Feature flags & push notifications"
              onPress={() => router.push('/admin/settings' as any)} colors={colors} testID="profile-menu-app-settings" isLast />
          </>}
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={280}>
        <Pressable
          testID="profile-logout"
          accessibilityRole="button"
          accessibilityLabel="Log out"
          onPress={() => { void handleLogout(); }}
          style={({ pressed }) => [
            styles.logoutButton,
            {
              backgroundColor: colors.marketplaceSurface,
              borderColor: `${colors.authGoogleBrand}44`,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <Feather name="log-out" size={17} color={colors.authGoogleBrand} />
          <Text style={[styles.logoutText, { color: colors.authGoogleBrand }]}>Log out</Text>
        </Pressable>
        <Text testID="profile-version" style={[styles.version, { color: colors.marketplaceMuted }]}>OG Landmark v1.0</Text>
      </AnimatedReveal>

      {/* ── Modals ─────────────────────────────────────────────────────── */}
      <InquiriesModal visible={inquiriesOpen} onClose={() => setInquiriesOpen(false)}
        inquiries={inquiries} onDelete={handleDeleteInquiry} colors={colors} insets={insets} />
      <MyVisitsModal visible={visitsOpen} onClose={() => setVisitsOpen(false)}
        visits={myVisits} colors={colors} insets={insets} />
      <VisitHistoryModal visible={historyOpen} onClose={() => setHistoryOpen(false)}
        history={visitHistory} onRemove={handleRemoveVisit} onClearAll={handleClearHistory} colors={colors} insets={insets} />
      <SavedSearchesModal visible={searchesOpen} onClose={() => setSearchesOpen(false)}
        searches={savedSearches} onDelete={handleDeleteSearch} colors={colors} insets={insets} />
      <ProfileInfoSheet info={profileInfo} onClose={() => setProfileInfo(null)} colors={colors} insets={insets} />
    </ScrollView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const gst = StyleSheet.create({
  brandHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  settingsButton: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.1, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  welcomeCard: { borderRadius: 26, borderWidth: 1, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 18, alignItems: 'center', overflow: 'hidden', marginBottom: 22, shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 9 },
  heroGlowOuter: { position: 'absolute', width: 115, height: 115, borderRadius: 58, right: 5, top: 10, backgroundColor: `${brandColors.light.marketplaceGold}1A` },
  heroGlowInner: { position: 'absolute', width: 62, height: 62, borderRadius: 31, right: 31, top: 35, backgroundColor: `${brandColors.light.marketplaceGold}1F` },
  welcomeAvatar: { width: 84, height: 84, borderRadius: 26, borderWidth: 2, borderColor: brandColors.light.marketplaceGold, backgroundColor: '#FFFFFF14', alignItems: 'center', justifyContent: 'center', marginBottom: 12, shadowColor: brandColors.light.marketplaceGold, shadowOpacity: 0.24, shadowRadius: 9, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  welcomeName: { fontFamily: 'Inter_700Bold', fontSize: 27, lineHeight: 34, letterSpacing: -0.55, textAlign: 'center' },
  welcomeCopy: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6, marginBottom: 14, maxWidth: 300, opacity: 0.86 },
  heroChips: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginBottom: 15 },
  heroChip: { height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 11, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', backgroundColor: 'rgba(255,255,255,0.10)' },
  heroChipText: { fontFamily: 'Inter_500Medium', fontSize: 11, color: brandColors.light.marketplaceSurface },
  loginBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, minHeight: 46, width: 270, alignSelf: 'center', paddingHorizontal: 20, justifyContent: 'center', shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  loginBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 16 },
  registerBtn: { borderWidth: 1, borderColor: brandColors.light.marketplaceGold, borderRadius: 14, minHeight: 46, width: 270, alignSelf: 'center', paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', marginTop: 9, shadowColor: brandColors.light.marketplaceGold, shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  registerBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  settingsTitle: { fontFamily: 'Inter_700Bold', fontSize: 19, letterSpacing: -0.3, marginTop: 25, marginBottom: 12, paddingLeft: 11, borderLeftWidth: 4, borderLeftColor: brandColors.light.marketplaceGold, lineHeight: 23 },
  exploreGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: 7 },
  exploreTile: { width: '31.7%', minHeight: 104, borderRadius: 21, alignItems: 'center', justifyContent: 'center', paddingVertical: 11, gap: 8, shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.08, shadowRadius: 9, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  exploreIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.17, shadowRadius: 7, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  exploreLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11, textAlign: 'center', lineHeight: 15 },
  activityHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 10 },
  activityTitle: { fontFamily: 'Inter_700Bold', fontSize: 19, letterSpacing: -0.3, paddingLeft: 11, borderLeftWidth: 4, borderLeftColor: brandColors.light.marketplaceGold, lineHeight: 23 },
  unlockBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 30, borderRadius: 11, borderWidth: 1, borderColor: `${brandColors.light.marketplaceGold}66`, backgroundColor: brandColors.light.muted },
  unlockText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, color: brandColors.light.marketplaceGoldForeground },
  activityList: { borderRadius: 22, borderWidth: 1, overflow: 'hidden', shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.07, shadowRadius: 11, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  activityRow: { minHeight: 78, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  activityIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  activityCopy: { flex: 1 },
  activityLabel: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 18 },
  activitySub: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17, marginTop: 2 },
  signInPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 13, paddingHorizontal: 10, paddingVertical: 8 },
  signInPillText: { fontFamily: 'Inter_400Regular', fontSize: 11 },
  sellerCard: { borderRadius: 22, borderWidth: 1, borderColor: brandColors.light.marketplaceGold, overflow: 'hidden', padding: 18, marginTop: 20, shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.18, shadowRadius: 13, shadowOffset: { width: 0, height: 7 }, elevation: 6 },
  sellerGlow: { position: 'absolute', width: 105, height: 105, borderRadius: 53, right: 12, top: 4, backgroundColor: `${brandColors.light.marketplaceGold}1F` },
  sellerTitle: { maxWidth: 270, color: brandColors.light.marketplaceSurface, fontFamily: 'Inter_700Bold', fontSize: 17, lineHeight: 22 },
  sellerCopy: { maxWidth: 290, color: brandColors.light.authHeroSubtitle, fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 4, marginBottom: 12 },
  sellerButton: { alignSelf: 'flex-start', minHeight: 40, borderRadius: 13, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sellerButtonText: { color: brandColors.light.marketplaceNavy, fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  languageRow: { minHeight: 78, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  languageMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  languageControl: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 2 },
  languageOption: { minHeight: 38, minWidth: 55, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  languageOptionText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  languageText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  footer: { fontFamily: 'Inter_400Regular', fontSize: 11, textAlign: 'center', marginTop: 25, marginBottom: 8 },
});

const styles = StyleSheet.create({
  screen:        { flex: 1 },
  topAtmosphere: { position: 'absolute', top: 0, left: 0, right: 0, height: 220 },
  header:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerBrand:   { flex: 1, paddingRight: 10 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  profileSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 4 },
  iconButton:    { width: 46, height: 46, borderRadius: 15, borderWidth: 1, borderColor: brandColors.light.marketplaceBorder, alignItems: 'center', justifyContent: 'center', shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.08, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  // Profile card
  profileCard:   { borderRadius: 26, borderWidth: 1, padding: 18, marginBottom: 14, overflow: 'hidden', shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 9 }, elevation: 8 },
  cardGlowOuter: { position: 'absolute', width: 130, height: 130, borderRadius: 65, right: -10, top: -6, backgroundColor: `${brandColors.light.marketplaceGold}1F` },
  cardGlowInner: { position: 'absolute', width: 72, height: 72, borderRadius: 36, right: 18, top: 22, backgroundColor: `${brandColors.light.marketplaceGold}24` },
  profileIdentity: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatarWrap:    { width: 74, height: 74, flexShrink: 0, position: 'relative' },
  avatar:        { width: 74, height: 74, flexShrink: 0, borderRadius: 22, borderWidth: 2, borderColor: brandColors.light.marketplaceGold, backgroundColor: '#FFFFFF14', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarCamera:  { position: 'absolute', width: 25, height: 25, right: -4, bottom: -4, borderRadius: 9, borderWidth: 2, borderColor: brandColors.light.marketplaceNavy, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  avatarPhoto:   { width: 70, height: 70, borderRadius: 20 },
  avatarText:    { fontFamily: 'Inter_700Bold', fontSize: 26, color: '#FFFDF7' },
  profileCopy:   { flex: 1 },
  pcGreeting:    { fontFamily: 'Inter_400Regular', fontSize: 12, color: 'rgba(255, 253, 247, 0.72)', marginBottom: 2 },
  pcName:        { fontFamily: 'Inter_700Bold', fontSize: 22, lineHeight: 26, color: '#FFFDF7', letterSpacing: -0.4, marginBottom: 8 },
  pcMeta:        { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  rolePill:      { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: 'rgba(255, 253, 247, 0.14)' },
  rolePillText:  { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: '#FFFDF7' },
  verifiedPill:  { backgroundColor: brandColors.light.marketplaceGold },
  verifiedPillText: { color: brandColors.light.marketplaceNavy },
  editBtn:       { width: 54, height: 54, borderRadius: 16, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, shadowColor: brandColors.light.marketplaceGold, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  editBtnText:   { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  profileDetails: { borderTopWidth: 1, borderTopColor: 'rgba(255,253,247,0.16)', marginTop: 16, paddingTop: 13, gap: 9 },
  profileDetail: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 19 },
  profileDetailText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 13, color: '#FFFDF7' },
  memberSince:   { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 1 },
  pcSince:       { fontFamily: 'Inter_400Regular', fontSize: 12, color: 'rgba(255, 253, 247, 0.72)' },
  // Stats strip
  statsStrip:    { borderRadius: 24, borderWidth: 1, flexDirection: 'row', marginBottom: 4, overflow: 'hidden', shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.07, shadowRadius: 11, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  stat:          { flex: 1, minHeight: 104, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  statIconWrap:  { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statValue:     { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.4, lineHeight: 24 },
  statLabel:     { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  statDiv:       { width: 1, marginVertical: 16 },
  // Tiles
  tilesRow:      { flexDirection: 'row', gap: 10, marginBottom: 14 },
  // Section title
  sectionTitle:  { fontFamily: 'Inter_700Bold', fontSize: 18, letterSpacing: -0.3, marginTop: 24, marginBottom: 12, paddingLeft: 11, borderLeftWidth: 4, borderLeftColor: brandColors.light.marketplaceGold, lineHeight: 22 },
  // Menu group
  menuGroup:     { gap: 0, marginBottom: 6, borderRadius: 24, overflow: 'hidden', backgroundColor: brandColors.light.marketplaceSurface, borderWidth: 1, borderColor: brandColors.light.marketplaceBorder, shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.07, shadowRadius: 11, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  languageRow:   { minHeight: 74, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  languageMain:  { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 13 },
  languageControl: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 2 },
  languageOption: { minHeight: 38, minWidth: 56, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  languageOptionText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  logoutButton:  { minHeight: 54, borderRadius: 18, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 18, shadowColor: brandColors.light.marketplaceNavy, shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  logoutText:    { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  // Version
  version:       { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', marginTop: 18, marginBottom: 8 },
});
