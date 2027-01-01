import React, { useEffect, useRef, useState } from 'react';
import {
  Alert, AppState, Image, Linking, Modal, Platform, Pressable,
  ScrollView, StyleSheet, View, useWindowDimensions,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { StaticMap } from '@/components/MapViewComponent';
import { openDirections } from '@/lib/locationService';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { formatAreaDisplay, formatPrice, properties, propertyImages, apiPropertyToProperty } from '@/lib/properties';
import { getCompletePropertyAddress } from '@/lib/exploreCardPresentation';
import {
  getPropertyDescriptionForDisplay,
  getValidPropertyCoordinates,
} from '@/lib/propertyDetailPresentation';
import { isDemoPropertyHidden } from '@/lib/demoPropertyVisibility';
import { useDemoPropertyVisibility } from '@/context/DemoPropertyVisibilityContext';
import { getProperty, incrementView, submitInquiry, bookAppointment, type ApiProperty } from '@/lib/api';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import brandColors from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useSaved } from '@/context/SavedContext';
import { AnimatedReveal } from '@/components/AnimatedReveal';
// BlurView removed — crashes Android
import { PropertyGalleryModal } from '@/components/PropertyGalleryModal';
import { shareProperty } from '@/lib/share';
import { WhatsAppIconOnly } from '@/components/WhatsAppIcon';
import { recordVisit } from '@/lib/visitHistoryStore';
import { addInquiry } from '@/lib/inquiriesStore';
import { toApiAppointmentTime } from '@/lib/appointmentTime';
import { PropertyMediaStrip } from '@/components/PropertyMediaStrip';
import {
  PUBLIC_CONTACT_PHONE,
  PUBLIC_CONTACT_PHONE_E164,
  publicWhatsAppUrl,
} from '@/lib/publicContact';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

// ── Safe initials helper — never crashes on empty/null agent name ─────────────
function safeInitials(name: string | null | undefined, maxLen = 2): string {
  if (!name || !name.trim()) return '?';
  return name
    .trim()
    .split(/\s+/)
    .map((word) => (word.length > 0 ? word[0]!.toUpperCase() : ''))
    .filter(Boolean)
    .join('')
    .slice(0, maxLen) || '?';
}

// ── Helpers for date/time slots ───────────────────────────────────────────────

const DAY_NAMES  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const TIME_SLOTS = ['9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'];

function upcomingDates(count = 7): { label: string; iso: string }[] {
  const result: { label: string; iso: string }[] = [];
  const today = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = d.toISOString().split('T')[0]!;
    const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTH_ABBR[d.getMonth()]}`;
    result.push({ label, iso });
  }
  return result;
}

function formatVisitDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-PK', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

// ── Inquiry Modal (shown when buyer taps "Send Inquiry") ─────────────────────

function InquiryModal({
  visible, onClose, property, sellerId, agentId, colors, insets,
}: {
  visible: boolean;
  onClose: () => void;
  property: (typeof properties)[number];
  sellerId?: number;
  agentId?: number;
  colors: ReturnType<typeof useColors>;
  insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  const { user } = useAuth();

  const [message,    setMessage]    = useState('I am interested in this property. Please share more details and arrange a viewing at your earliest convenience.');
  const [clientName, setClientName] = useState(user?.name ?? '');
  const [phone,      setPhone]      = useState(user?.phone ?? '');
  const [bookVisit,  setBookVisit]  = useState(false);
  const [visitType,  setVisitType]  = useState<'Site Visit' | 'Video Call'>('Site Visit');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [sending,    setSending]    = useState(false);
  const [sent,       setSent]       = useState(false);
  const [sentAppt,   setSentAppt]   = useState(false);
  const dates = upcomingDates(7);

  // Pre-fill contact from auth whenever user changes
  React.useEffect(() => {
    if (user) { setClientName(user.name); setPhone(user.phone ?? ''); }
  }, [user?.name, user?.phone]);

  const handleSend = async () => {
    if (!clientName.trim()) {
      Alert.alert('Name Required', 'Please enter your name.');
      return;
    }
    if (!phone.trim()) {
      Alert.alert('Phone Required', 'Please enter a contact number.');
      return;
    }
    if (!message.trim()) {
      Alert.alert('Message Required', 'Please enter a message.');
      return;
    }
    if (bookVisit && (!selectedDate || !selectedTime)) {
      Alert.alert('Select Date & Time', 'Please pick a date and time for your site visit.');
      return;
    }

    setSending(true);
    let apptBooked = false;
    try {
      // Submit inquiry to backend
      await submitInquiry({
        propertyId:    property.id,
        propertyTitle: property.title,
        clientName:    clientName.trim(),
        email:         user?.email,
        phone:         phone.trim(),
        message:       message.trim(),
        sellerId,
        agentId,
        buyerId:       user ? Number(user.id) : undefined,
      });

      // Also save locally for offline Profile → My Inquiries view
      await addInquiry({
        propertyId:    property.id,
        propertyTitle: property.title,
        propertyType:  property.type,
        propertyCity:  property.city,
        propertyPrice: property.price,
        agentName:     property.agent,
        message:       message.trim(),
      }).catch(() => undefined);

      // Submit appointment if booking requested
      if (bookVisit && selectedDate && selectedTime) {
        await bookAppointment({
          propertyId:      property.id,
          propertyTitle:   property.title,
          propertyAddress: property.address,
          buyerId:         user ? Number(user.id) : undefined,
          buyerName:       clientName.trim(),
          sellerId,
          agentId,
          date:            selectedDate,
          time:            toApiAppointmentTime(selectedTime),
          type:            visitType,
        });
        apptBooked = true;
      }

      setSentAppt(apptBooked);
      setSent(true);
    } catch (error) {
      Alert.alert(
        'Could not submit',
        error instanceof Error && error.message
          ? error.message
          : 'Please try again or call the Business Associate directly.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleClose = () => {
    setSent(false);
    setSentAppt(false);
    setMessage('I am interested in this property. Please share more details and arrange a viewing at your earliest convenience.');
    setBookVisit(false);
    setSelectedDate(null);
    setSelectedTime(null);
    onClose();
  };

  if (!visible) return null;

  const agentPhone = PUBLIC_CONTACT_PHONE_E164;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <View style={[iq.overlay, { backgroundColor: popupScrimColor(colors) }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <PopupGlassSurface colors={colors} style={[iq.sheet, { paddingBottom: insets.bottom + 16 }]} radius={26} motion="sheet">
          <View style={[iq.handle, { backgroundColor: colors.border }]} />

          {sent ? (
            /* ── Success State ── */
            <View style={iq.successWrap}>
              <NavyGradientSurface style={[iq.successIcon, { backgroundColor: colors.tealSoft }]}>
                <Feather name="check-circle" size={36} color={colors.teal} />
              </NavyGradientSurface>
              <Text style={[iq.successTitle, { color: colors.foreground }]}>
                {sentAppt ? 'Viewing Booked!' : 'Inquiry Sent!'}
              </Text>
              <Text style={[iq.successDesc, { color: colors.mutedForeground }]}>
                {sentAppt
                  ? `Your ${visitType.toLowerCase()} request has been sent to ${property.agent}. They will confirm the appointment shortly.`
                  : `Your inquiry has been sent to ${property.agent}. You can view the status in your Profile → My Inquiries.`}
              </Text>
              <View style={iq.successBtns}>
                {agentPhone ? (
                  <Pressable onPress={() => Linking.openURL(`tel:${agentPhone}`)}
                    style={[iq.successBtn, glassControlStyle(colors, 'secondary')]}>
                    <Feather name="phone" size={15} color={colors.foreground} />
                    <Text style={[iq.successBtnText, { color: colors.foreground }]}>Call</Text>
                  </Pressable>
                ) : null}
                <NavyGradientPressable onPress={handleClose}
                  style={[iq.successBtn, glassControlStyle(colors, 'gold')]}>
                  <Text style={[iq.successBtnText, { color: colors.primaryActionForeground }]}>Done</Text>
                  <Feather name="check" size={15} color={colors.primaryActionForeground} />
                </NavyGradientPressable>
              </View>
            </View>
          ) : (
            /* ── Compose State ── */
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Header */}
              <View style={iq.header}>
                <View style={{ flex: 1 }}>
                  <Text style={[iq.title, { color: colors.foreground }]}>Send Inquiry</Text>
                  <Text style={[iq.sub, { color: colors.mutedForeground }]} numberOfLines={1}>
                    {property.title} · {property.city}
                  </Text>
                </View>
                <Pressable onPress={handleClose} style={[iq.closeBtn, glassControlStyle(colors, 'secondary')]}>
                  <Feather name="x" size={16} color={colors.mutedForeground} />
                </Pressable>
              </View>

              {/* Agent row */}
              <View style={[iq.agentRow, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <NavyGradientSurface style={[iq.agentAvatar, { backgroundColor: colors.action + '22' }]}>
                  <Text style={[iq.agentInitials, { color: colors.action }]}>
                    {safeInitials(property.agent)}
                  </Text>
                </NavyGradientSurface>
                <View style={{ flex: 1 }}>
                  <Text style={[iq.agentName, { color: colors.foreground }]}>{property.agent}</Text>
                  <Text style={[iq.agentTitle, { color: colors.mutedForeground }]}>{property.agentTitle}</Text>
                </View>
              </View>

              {/* Contact fields */}
              <Text style={[iq.fieldLabel, { color: colors.mutedForeground }]}>YOUR NAME</Text>
              <TextInput
                value={clientName}
                onChangeText={setClientName}
                placeholder="Full name"
                style={[iq.inputSingle, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]}
                placeholderTextColor={colors.mutedForeground}
              />
              <Text style={[iq.fieldLabel, { color: colors.mutedForeground }]}>PHONE NUMBER</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="03XX-XXXXXXX"
                keyboardType="phone-pad"
                style={[iq.inputSingle, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]}
                placeholderTextColor={colors.mutedForeground}
              />

              {/* Message */}
              <Text style={[iq.fieldLabel, { color: colors.mutedForeground }]}>YOUR MESSAGE</Text>
              <TextInput
                value={message}
                onChangeText={setMessage}
                multiline
                numberOfLines={3}
                style={[iq.input, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]}
                placeholderTextColor={colors.mutedForeground}
              />

              {/* Book a site visit toggle */}
              <Pressable
                onPress={() => setBookVisit((v) => !v)}
                style={[iq.visitToggle, glassControlStyle(colors, bookVisit ? 'selected' : 'secondary')]}>
                <NavyGradientSurface style={[iq.toggleCheck, { backgroundColor: bookVisit ? colors.action : 'transparent', borderColor: bookVisit ? colors.action : colors.border }]}>
                  {bookVisit && <Feather name="check" size={10} color={colors.actionForeground} />}
                </NavyGradientSurface>
                <Feather name="calendar" size={14} color={bookVisit ? colors.action : colors.mutedForeground} />
                <Text style={[iq.visitToggleText, { color: bookVisit ? colors.action : colors.foreground }]}>
                  Also book a site visit
                </Text>
              </Pressable>

              {bookVisit && (
                <>
                  {/* Visit type */}
                  <View style={iq.typeRow}>
                    {(['Site Visit', 'Video Call'] as const).map((t) => (
                      <Pressable key={t} onPress={() => setVisitType(t)}
                        style={[iq.typeChip, glassControlStyle(colors, visitType === t ? 'selected' : 'secondary'), { borderWidth: visitType === t ? 1.5 : 1 }]}>
                        <Feather name={t === 'Site Visit' ? 'map-pin' : 'video'} size={11} color={visitType === t ? colors.action : colors.mutedForeground} />
                        <Text style={[iq.typeChipText, { color: visitType === t ? colors.selectionForeground : colors.mutedForeground, fontWeight: visitType === t ? '600' : '400' }]}>{t}</Text>
                      </Pressable>
                    ))}
                  </View>

                  {/* Date chips */}
                  <Text style={[iq.fieldLabel, { color: colors.mutedForeground }]}>SELECT DATE</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }} contentContainerStyle={{ gap: 8 }}>
                    {dates.map((d) => (
                      <Pressable key={d.iso} onPress={() => setSelectedDate(d.iso)}
                        style={[iq.dateChip, glassControlStyle(colors, selectedDate === d.iso ? 'selected' : 'secondary'), { borderWidth: selectedDate === d.iso ? 1.5 : 1 }]}>
                        <Text style={[iq.dateChipText, { color: selectedDate === d.iso ? colors.selectionForeground : colors.foreground, fontWeight: selectedDate === d.iso ? '600' : '400' }]}>{d.label}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  {/* Time slots */}
                  <Text style={[iq.fieldLabel, { color: colors.mutedForeground }]}>SELECT TIME</Text>
                  <View style={iq.timeGrid}>
                    {TIME_SLOTS.map((t) => (
                      <Pressable key={t} onPress={() => setSelectedTime(t)}
                        style={[iq.timeChip, glassControlStyle(colors, selectedTime === t ? 'selected' : 'secondary'), { borderWidth: selectedTime === t ? 1.5 : 1 }]}>
                        <Text style={[iq.timeChipText, { color: selectedTime === t ? colors.selectionForeground : colors.foreground, fontWeight: selectedTime === t ? '600' : '400' }]}>{t}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {/* Actions */}
              <View style={iq.actions}>
                {agentPhone ? (
                  <Pressable onPress={() => Linking.openURL(publicWhatsAppUrl(`I am interested in ${property.title}`))}
                    style={[iq.altBtn, glassControlStyle(colors, 'secondary')]}>
                    <Feather name="message-circle" size={15} color="#001F3F" />
                    <Text style={[iq.altBtnText, { color: '#001F3F' }]}>WhatsApp</Text>
                  </Pressable>
                ) : null}
                <NavyGradientPressable onPress={handleSend} disabled={sending}
                  style={[iq.sendBtn, { ...glassControlStyle(colors, 'gold'), opacity: sending ? 0.72 : 1 }]}>
                  <Text style={[iq.sendBtnText, { color: colors.primaryActionForeground }]}>
                    {sending ? 'Sending…' : bookVisit ? 'Send & Book Visit' : 'Send Inquiry'}
                  </Text>
                  <Feather name={bookVisit ? 'calendar' : 'send'} size={15} color={colors.primaryActionForeground} />
                </NavyGradientPressable>
              </View>
            </ScrollView>
          )}
        </PopupGlassSurface>
      </View>
    </Modal>
  );
}

function AppointmentModal({
  visible, onClose, property, sellerId, agentId, colors, insets,
}: {
  visible: boolean;
  onClose: () => void;
  property: (typeof properties)[number];
  sellerId?: number;
  agentId?: number;
  colors: ReturnType<typeof useColors>;
  insets: ReturnType<typeof useSafeAreaInsets>;
}) {
  const { user } = useAuth();
  const DAYS = upcomingDates(7);

  const [selectedDate, setSelectedDate] = useState(DAYS[0]!.iso);
  const [selectedTime, setSelectedTime] = useState(TIME_SLOTS[0]!);
  const [visitType,    setVisitType]    = useState<'Site Visit' | 'Video Call'>('Site Visit');
  const [booking,      setBooking]      = useState(false);
  const [booked,       setBooked]       = useState(false);

  const handleBook = async () => {
    setBooking(true);
    try {
      await bookAppointment({
        propertyId:      property.id,
        propertyTitle:   property.title,
        propertyAddress: property.address,
        buyerName:       user?.name ?? 'Guest',
        date:            selectedDate,
        time:            toApiAppointmentTime(selectedTime),
        type:            visitType,
        sellerId,
        agentId,
        buyerId:         user?.id ? Number(user.id) : undefined,
      });
      setBooked(true);
    } catch (error) {
      Alert.alert(
        'Could not book visit',
        error instanceof Error && error.message
          ? error.message
          : 'Please try again or call the Business Associate directly.',
      );
    } finally {
      setBooking(false);
    }
  };

  const handleClose = () => {
    setBooked(false);
    setSelectedDate(DAYS[0]!.iso);
    setSelectedTime(TIME_SLOTS[0]!);
    setVisitType('Site Visit');
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <View style={[iq.overlay, { backgroundColor: popupScrimColor(colors) }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <PopupGlassSurface colors={colors} style={[iq.sheet, { paddingBottom: insets.bottom + 16 }]} radius={26} motion="sheet">
          <View style={[iq.handle, { backgroundColor: colors.border }]} />

          {booked ? (
            <View style={iq.successWrap}>
              <NavyGradientSurface style={[iq.successIcon, { backgroundColor: colors.tealSoft }]}>
                <Feather name="calendar" size={36} color={colors.teal} />
              </NavyGradientSurface>
              <Text style={[iq.successTitle, { color: colors.foreground }]}>Visit Booked!</Text>
              <Text style={[iq.successDesc, { color: colors.mutedForeground }]}>
                Your {visitType.toLowerCase()} request for{'\n'}
                 <Text style={{ fontFamily: 'Inter_600SemiBold' }}>{formatVisitDate(selectedDate)} at {selectedTime}</Text>
                {'\n'}has been submitted. The Business Associate will confirm shortly.
              </Text>
              <View style={iq.successBtns}>
                <Pressable onPress={() => Linking.openURL(`tel:${PUBLIC_CONTACT_PHONE_E164}`)}
                  style={[iq.successBtn, glassControlStyle(colors, 'secondary')]}>
                  <Feather name="phone" size={15} color={colors.foreground} />
                  <Text style={[iq.successBtnText, { color: colors.foreground }]}>Call Business Associate</Text>
                </Pressable>
                <NavyGradientPressable onPress={handleClose}
                style={[iq.successBtn, glassControlStyle(colors, 'gold')]}>
                  <Text style={[iq.successBtnText, { color: colors.primaryActionForeground }]}>Done</Text>
                  <Feather name="check" size={15} color={colors.primaryActionForeground} />
                </NavyGradientPressable>
              </View>
            </View>
          ) : (
            <>
              <View style={iq.header}>
                <View>
                  <Text style={[iq.title, { color: colors.foreground }]}>Book Site Visit</Text>
                  <Text style={[iq.sub, { color: colors.mutedForeground }]} numberOfLines={1}>
                    {property.title} · {property.city}
                  </Text>
                </View>
                <Pressable onPress={handleClose} style={[iq.closeBtn, glassControlStyle(colors, 'secondary')]}>
                  <Feather name="x" size={16} color={colors.mutedForeground} />
                </Pressable>
              </View>

              {/* Visit type toggle */}
              <Text style={[iq.fieldLabel, { color: colors.mutedForeground }]}>VISIT TYPE</Text>
              <View style={[ap.typeRow, { marginBottom: 16 }]}>
                {(['Site Visit', 'Video Call'] as const).map((t) => (
                  <Pressable key={t} onPress={() => setVisitType(t)}
                    style={[ap.typeBtn, glassControlStyle(colors, visitType === t ? 'selected' : 'secondary'), { borderWidth: visitType === t ? 1.5 : 1 }]}>
                    <Feather
                      name={t === 'Site Visit' ? 'map-pin' : 'video'}
                      size={14}
                       color={visitType === t ? colors.selectionForeground : colors.mutedForeground}
                    />
                    <Text style={[ap.typeBtnText, {
                       color: visitType === t ? colors.selectionForeground : colors.foreground,
                       fontWeight: visitType === t ? '600' : '400',
                    }]}>{t}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Date selection */}
              <Text style={[iq.fieldLabel, { color: colors.mutedForeground }]}>SELECT DATE</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}
                contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
                {DAYS.map((d) => (
                  <Pressable key={d.iso} onPress={() => setSelectedDate(d.iso)}
                    style={[ap.datePill, glassControlStyle(colors, selectedDate === d.iso ? 'selected' : 'secondary'), { borderWidth: selectedDate === d.iso ? 1.5 : 1 }]}>
                    <Text style={[ap.datePillText, {
                       color: selectedDate === d.iso ? colors.selectionForeground : colors.foreground,
                       fontWeight: selectedDate === d.iso ? '600' : '400',
                    }]}>{d.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Time slots */}
              <Text style={[iq.fieldLabel, { color: colors.mutedForeground }]}>SELECT TIME</Text>
              <View style={[ap.timeGrid, { marginBottom: 18 }]}>
                {TIME_SLOTS.map((t) => (
                  <Pressable key={t} onPress={() => setSelectedTime(t)}
                    style={[ap.timeSlot, glassControlStyle(colors, selectedTime === t ? 'selected' : 'secondary'), { borderWidth: selectedTime === t ? 1.5 : 1 }]}>
                    <Text style={[ap.timeSlotText, {
                       color: selectedTime === t ? colors.selectionForeground : colors.foreground,
                       fontWeight: selectedTime === t ? '600' : '400',
                    }]}>{t}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Submit */}
              <NavyGradientPressable
                onPress={handleBook}
                disabled={booking}
                accessibilityRole="button"
                accessibilityLabel={booking ? 'Booking site visit' : 'Confirm site visit'}
                style={({ pressed }) => [
                  iq.sendBtn,
                  {
                    ...glassControlStyle(colors, 'gold'),
                    opacity: booking ? 0.72 : pressed ? 0.88 : 1,
                    shadowColor: colors.actionDeep,
                    shadowOpacity: 0.2,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 4,
                  },
                ]}
              >
                <Feather name="calendar" size={16} color={colors.primaryActionForeground} />
                <Text style={[iq.sendBtnText, { color: colors.primaryActionForeground }]}>
                  {booking ? 'Booking…' : 'Confirm Site Visit'}
                </Text>
                {!booking ? <Feather name="arrow-right" size={16} color={colors.primaryActionForeground} /> : null}
              </NavyGradientPressable>
            </>
          )}
        </PopupGlassSurface>
      </View>
    </Modal>
  );
}
const iq = StyleSheet.create({
  overlay:         { flex: 1, justifyContent: 'flex-end' },
  sheet:           { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingHorizontal: 18, maxHeight: '90%' },
  handle:          { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  header:          { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16, gap: 10 },
  title:           { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.3 },
  sub:             { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 3 },
  closeBtn:        { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  agentRow:        { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 16 },
  agentAvatar:     { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  agentInitials:   { fontFamily: 'Inter_700Bold', fontSize: 14 },
  agentName:       { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  agentTitle:      { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 1 },
  verifiedBadge:   { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 5 },
  verifiedText:    { fontFamily: 'Inter_700Bold', fontSize: 9, color: '#001F3F' },
  fieldLabel:      { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1, marginBottom: 8 },
  inputSingle:     { borderWidth: 1, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, fontFamily: 'Inter_400Regular', fontSize: 13, marginBottom: 14 },
  input:           { borderWidth: 1, borderRadius: 14, padding: 13, fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, minHeight: 80, textAlignVertical: 'top', marginBottom: 14 },
  visitToggle:     { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, marginBottom: 14 },
  toggleCheck:     { width: 18, height: 18, borderRadius: 5, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  visitToggleText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, flex: 1 },
  typeRow:         { flexDirection: 'row', gap: 8, marginBottom: 14 },
  typeChip:        { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 10, paddingVertical: 9 },
  typeChipText:    { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  dateChip:        { borderWidth: 1, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 9 },
  dateChipText:    { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  timeGrid:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  timeChip:        { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  timeChipText:    { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  actions:         { flexDirection: 'row', gap: 10, marginBottom: 4, marginTop: 4 },
  altBtn:          { flex: 0.7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 14, paddingVertical: 11 },
  altBtnText:      { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  sendBtn:         { flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 9 },
  sendBtnText:     { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  // success
  successWrap:     { alignItems: 'center', paddingVertical: 24, gap: 10, paddingHorizontal: 10 },
  successIcon:     { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  successTitle:    { fontFamily: 'Inter_700Bold', fontSize: 22 },
  successDesc:     { fontFamily: 'Inter_400Regular', fontSize: 13, textAlign: 'center', lineHeight: 20, color: '#001F3F' },
  successBtns:     { flexDirection: 'row', gap: 10, marginTop: 8, width: '100%' },
  successBtn:      { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, paddingVertical: 11 },
  successBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});

const ap = StyleSheet.create({
  typeRow:      { flexDirection: 'row', gap: 10 },
  typeBtn:      { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderRadius: 14, paddingVertical: 11 },
  typeBtnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  datePill:     { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  datePillText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  timeGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timeSlot:     { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, minWidth: '22%', alignItems: 'center' },
  timeSlotText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
function PropertyDetailScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isLoggedIn } = useAuth();
  const { hiddenDemoPropertyIds } = useDemoPropertyVisibility();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isSaved, toggleSaved } = useSaved();
  const numId = Number(id);
  // Negative routes are reserved for bundled demos. Positive IDs always belong
  // to the live API, even when their number collides with a bundled demo ID.
  const localProperty = numId < 0
    ? properties.find((item) => item.id === Math.abs(numId))
    : undefined;

  // Start with local mock fallback; replace with API data when loaded
  const [property, setProperty] = useState(
    localProperty
      ? { ...localProperty, ...(numId < 0 ? { id: numId, demoId: localProperty.id } : {}) }
      : properties[0]!,
  );
  const [propertyLoadState, setPropertyLoadState] = useState<'loading' | 'ready' | 'error'>(
    numId > 0 ? 'loading' : 'ready',
  );
  const [sellerId,       setSellerId]       = useState<number | undefined>(undefined);
  const [agentId,        setAgentId]        = useState<number | undefined>(undefined);
  const [activeImage,    setActiveImage]    = useState(0);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [inquiryOpen,    setInquiryOpen]    = useState(false);
  const [bookingOpen,    setBookingOpen]    = useState(false);
  const galleryScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const images = propertyImages(property);
  useEffect(() => {
    galleryScrollRef.current?.scrollTo({ x: activeImage * screenWidth, animated: false });
  }, [activeImage, screenWidth]);
  const topInset = insets.top + (Platform.OS === 'web' ? 67 : 0);
  const demoWasRemoved = numId < 0
    && (property.isDemo === true || isDemoPropertyHidden(property, hiddenDemoPropertyIds));

  // Positive IDs always fetch the live API record; negative IDs are bundled demos.
  useEffect(() => {
    if (!numId || numId < 0) {
      setPropertyLoadState('ready');
      return;
    }
    let cancelled = false;
    let loading = false;
    let firstLoad = true;
    setPropertyLoadState('loading');
    const refreshProperty = async () => {
      if (cancelled || loading) return;
      loading = true;
      try {
        const ap: ApiProperty = await getProperty(numId);
        if (cancelled) return;
        setProperty(apiPropertyToProperty(ap));
        setSellerId(ap.sellerId);
        setAgentId(ap.agentId);
        setPropertyLoadState('ready');
      } catch {
        // Keep the last successful detail on transient refresh failures.
        if (!cancelled && firstLoad) setPropertyLoadState('error');
      } finally {
        firstLoad = false;
        loading = false;
      }
    };
    void refreshProperty();
    incrementView(numId).catch(() => undefined);
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refreshProperty();
    }, 15_000);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refreshProperty();
    });
    return () => {
      cancelled = true;
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [numId]);

  // Record visit whenever this property is opened
  useEffect(() => {
    if (!isLoggedIn || demoWasRemoved) return;
    void recordVisit({
      propertyId:     property.id,
      propertyTitle:  property.title,
      propertyType:   property.type,
      propertyCity:   property.city,
      propertyPrice:  property.price,
      propertyStatus: property.status,
    }).catch(() => undefined);
  }, [isLoggedIn, demoWasRemoved, property.id, property.title, property.type, property.city, property.price, property.status]);

  const agentPhone = PUBLIC_CONTACT_PHONE_E164;
  const waUrl = publicWhatsAppUrl(`I am interested in ${property.title}`);
  const smsUrl = `sms:${PUBLIC_CONTACT_PHONE}`;
  const bottomBarH = insets.bottom + 82;
  const displayDescription = getPropertyDescriptionForDisplay(property.description);
  const propertyCoordinates = getValidPropertyCoordinates(property);
  const listingMetaRows = [
    { label: 'PROPERTY TYPE', value: property.type },
    { label: 'STATUS', value: property.status },
    ...(property.listedDate ? [{ label: 'LISTED', value: shortListedDate(property.listedDate) }] : []),
  ];

  const requireSignIn = (action: 'inquiry' | 'visit') => {
    if (isLoggedIn) return true;
    Alert.alert(
      'Sign in required',
      `Please sign in to ${action === 'visit' ? 'schedule a visit' : 'send an inquiry'} and track the response in your profile.`,
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Sign in', onPress: () => router.push('/(auth)/login') },
      ],
    );
    return false;
  };

  const openInquiry = () => {
    if (requireSignIn('inquiry')) setInquiryOpen(true);
  };

  const openBooking = () => {
    if (requireSignIn('visit')) setBookingOpen(true);
  };

  if (numId > 0 && propertyLoadState === 'loading') {
    return (
      <View style={[styles.stateScreen, { backgroundColor: colors.marketplaceCanvas, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={[styles.loadingHero, { backgroundColor: colors.marketplaceSegment }]} />
        <View style={styles.loadingBody}>
          <View style={[styles.loadingLine, styles.loadingLineWide, { backgroundColor: colors.marketplaceSegment }]} />
          <View style={[styles.loadingLine, styles.loadingLineShort, { backgroundColor: colors.marketplaceSegment }]} />
          <View style={[styles.loadingPanel, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
            <View style={[styles.loadingLine, { backgroundColor: colors.marketplaceSegment }]} />
            <View style={[styles.loadingLine, styles.loadingLineShort, { backgroundColor: colors.marketplaceSegment }]} />
          </View>
        </View>
        <Text accessibilityRole="text" style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium', fontSize: 13, marginTop: 18 }}>
          Loading property details
        </Text>
      </View>
    );
  }

  if (numId > 0 && propertyLoadState === 'error') {
    return (
      <View style={[styles.stateScreen, { backgroundColor: colors.marketplaceCanvas, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Feather name="alert-circle" size={32} color={colors.mutedForeground} />
        <Text style={{ color: colors.foreground, fontFamily: 'Inter_700Bold', fontSize: 18, marginTop: 14, textAlign: 'center' }}>
          This property is unavailable right now.
        </Text>
        <NavyGradientPressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={[styles.returnButton, { ...glassControlStyle(colors, 'action'), marginTop: 18 }]}
        >
          <Text style={{ color: colors.actionForeground, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Go back</Text>
        </NavyGradientPressable>
      </View>
    );
  }

  if (demoWasRemoved) {
    return (
      <View style={[styles.stateScreen, { backgroundColor: colors.marketplaceCanvas, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Feather name="trash-2" size={32} color={colors.mutedForeground} />
        <Text style={{ color: colors.foreground, fontFamily: 'Inter_700Bold', fontSize: 18, marginTop: 14, textAlign: 'center' }}>
          Demo listings are not part of the approved live property catalogue.
        </Text>
        <NavyGradientPressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={[styles.returnButton, { ...glassControlStyle(colors, 'action'), marginTop: 18 }]}
        >
          <Text style={{ color: colors.actionForeground, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Go back</Text>
        </NavyGradientPressable>
      </View>
    );
  }

  return (
    <>
      <ScrollView style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]} contentContainerStyle={{ paddingBottom: bottomBarH + 20 }} showsVerticalScrollIndicator={false}>
      {/* ── Hero Gallery: swipeable images with pagination dots ── */}
      <View style={[styles.imageWrap, { overflow: 'hidden', borderRadius: 26 }]}>
        <ScrollView
          ref={galleryScrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(
              e.nativeEvent.contentOffset.x / e.nativeEvent.layoutMeasurement.width,
            );
            setActiveImage(Math.max(0, Math.min(idx, images.length - 1)));
          }}
          style={StyleSheet.absoluteFill}
        >
          {images.map((img, i) => (
            <Pressable key={i} onPress={() => setGalleryVisible(true)} accessibilityLabel="Open full-screen gallery">
            <Image source={img} style={{ width: screenWidth, height: 352 }} resizeMode="cover" />
            </Pressable>
          ))}
        </ScrollView>

        {/* Shade overlay */}
        <View style={styles.imageShade} pointerEvents="none" />

        {/* Back + Share + Save */}
        <View style={[styles.backRow, { top: topInset + 8 }]}>
          <NavyGradientPressable
            onPress={() => router.back()}
            style={[styles.roundButton, glassControlStyle(colors, 'utility')]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back to property results"
          >
            <Feather name="arrow-left" size={20} color={colors.actionForeground} />
          </NavyGradientPressable>
          <View style={styles.topActions}>
            <NavyGradientPressable
              onPress={() => void shareProperty(property)}
              style={[styles.roundButton, glassControlStyle(colors, 'utility')]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Share ${property.title}`}
              testID={`detail-share-property-${property.id}`}
            >
              <Feather name="share-2" size={18} color="#FFFDF7" />
            </NavyGradientPressable>
            <Pressable
              onPress={() => toggleSaved(property.id)}
              style={[styles.roundButton, glassControlStyle(colors, 'utility')]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`${isSaved(property.id) ? 'Remove from' : 'Add to'} favorites: ${property.title}`}
              testID={`detail-save-property-${property.id}`}
            >
              <Feather name="heart" size={19} color="#FFFDF7" fill={isSaved(property.id) ? '#FFFDF7' : 'transparent'} />
            </Pressable>
          </View>
        </View>

        {/* Bottom: status badge + image count */}
        <View style={styles.imageBottomRow} pointerEvents="none">
          <View style={styles.imageBadgeGroup}>
            <NavyGradientSurface style={[styles.imageStatusBadge, { backgroundColor: colors.marketplaceBlue }]}>
              <Text style={styles.imageLabelText}>{property.status}</Text>
            </NavyGradientSurface>
            {property.isNegotiable && (
              <View style={[styles.imageNegotiableBadge, { backgroundColor: colors.marketplaceGold }]}>
                <Feather name="tag" size={10} color={colors.marketplaceGoldForeground} />
                <Text style={[styles.imageNegotiableText, { color: colors.marketplaceGoldForeground }]}>Negotiable</Text>
              </View>
            )}
          </View>
          {images.length > 1 && (
            <View style={styles.imageCountBadge}>
              <Feather name="image" size={10} color="rgba(255, 253, 247, 0.85)" />
              <Text style={styles.imageCountText}>{activeImage + 1} / {images.length}</Text>
            </View>
          )}
        </View>

        {/* Pagination dots */}
        {images.length > 1 && (
          <View style={styles.paginationRow} pointerEvents="none">
            {images.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.paginationDot,
                  { width: i === activeImage ? 18 : 6, backgroundColor: i === activeImage ? '#FFFDF7' : 'rgba(255, 253, 247, 0.42)' },
                ]}
              />
            ))}
          </View>
        )}
      </View>

      {/* ── Thumbnail strip: image tiles + Video button ── */}
      <PropertyMediaStrip
        property={property}
        activeIndex={activeImage}
        variant="detail"
        onSelect={(i) => {
          setActiveImage(i);
          galleryScrollRef.current?.scrollTo({ x: i * screenWidth, animated: true });
        }}
      />

      <PropertyGalleryModal
        property={property}
        visible={galleryVisible}
        initialIndex={activeImage}
        onClose={() => setGalleryVisible(false)}
      />

      <AnimatedReveal distance={18}>
        <View style={[styles.content, { backgroundColor: colors.marketplaceCanvas }]}>
        <View style={styles.detailTop}>
          <View style={styles.detailTitleWrap}>
            <View style={styles.eyebrow}><View style={[styles.eyebrowMarker, { backgroundColor: colors.marketplaceGold }]} /><Text style={[styles.type, { color: colors.marketplaceMuted }]}>{property.type.toUpperCase()}</Text></View>
            <Text style={[styles.title, { color: colors.marketplaceNavy }]}>{property.title}</Text>
            <View style={styles.location}>
              <Feather name="map-pin" size={14} color={colors.marketplaceBlue} />
              <Text style={[styles.locationText, { color: colors.marketplaceMuted }]}>
                {propertyCoordinates
                  ? `Pinned location · ${propertyCoordinates.latitude.toFixed(5)}, ${propertyCoordinates.longitude.toFixed(5)}`
                  : getCompletePropertyAddress(property)}
              </Text>
            </View>
            <View style={styles.priceRow}>
              <Text style={[styles.price, { color: colors.marketplaceBlue }]}>{formatPrice(property.price, property.status)}</Text>
              {property.isNegotiable && (
                <View style={[styles.priceNegotiablePill, { backgroundColor: colors.marketplaceGold + '35', borderColor: colors.marketplaceGold + '90' }]}>
                  <Text style={[styles.priceNegotiableText, { color: colors.marketplaceGoldForeground }]}>Price negotiable</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        <View style={[styles.features, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy }]}>
          <Feature icon="home" value={property.bedrooms > 0 ? `${property.bedrooms}` : '—'} label="Beds" colors={colors} divider />
          <Feature icon="droplet" value={property.bathrooms > 0 ? `${property.bathrooms}` : '—'} label="Baths" colors={colors} divider />
          <Feature icon="maximize"
            value={(() => { const d = formatAreaDisplay(property.area, property.areaUnit); return d.value; })()}
            label={(() => { const d = formatAreaDisplay(property.area, property.areaUnit); return d.label; })()}
            colors={colors} divider />
          <Feature icon="tag" value={property.type} label="Type" colors={colors} />
        </View>

        {/* Verified badge + listing freshness */}
        <View style={styles.verifiedRow}>
          {property.verified === true && (
            <View style={[styles.verifiedBadge, { backgroundColor: colors.marketplaceGold, borderColor: colors.marketplaceGold }]}>
              <Feather name="shield" size={11} color={colors.marketplaceGoldForeground} />
              <Text style={[styles.verifiedBadgeText, { color: colors.marketplaceGoldForeground }]}>OG VERIFIED</Text>
            </View>
          )}
          {property.listedDate ? (
            <View style={[styles.listedPill, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
              <Feather name="clock" size={9} color={colors.marketplaceBlue} />
              <Text style={[styles.listedPillText, { color: colors.marketplaceNavy }]}>Listed {shortListedDate(property.listedDate)}</Text>
            </View>
          ) : null}
        </View>

        {/* Primary actions: Schedule Visit + Inquire */}
        <View style={styles.actionRow}>
          <NavyGradientPressable
            onPress={openBooking}
            style={({ pressed }) => [styles.cta, styles.primaryCta, { ...glassControlStyle(colors, 'action'), opacity: pressed ? 0.85 : 1 }]}
          >
            <Feather name="calendar" size={16} color="#FFFDF7" />
            <Text style={[styles.ctaText, { color: '#FFFDF7' }]}>Schedule a Visit</Text>
          </NavyGradientPressable>
          <Pressable
            onPress={openInquiry}
             style={({ pressed }) => [styles.cta, styles.secondaryCta, { ...glassControlStyle(colors, 'secondary'), opacity: pressed ? 0.8 : 1 }]}
          >
            <Feather name="message-circle" size={16} color="#001F3F" />
            <Text style={[styles.secondaryCtaText, { color: '#001F3F' }]}>Inquire</Text>
          </Pressable>
        </View>

        {property.verified === true && (
          <>
            <View style={styles.sectionHeading}><View style={[styles.goldMarker, { backgroundColor: colors.marketplaceGold }]} /><Text style={[styles.sectionTitle, { color: colors.marketplaceNavy }]}>Property verification</Text></View>
            <NavyGradientSurface style={[styles.docCard, { backgroundColor: colors.marketplaceBlue, borderColor: colors.marketplaceGold + '99' }]}>
              <View style={styles.docHeader}>
                <Feather name="shield" size={14} color={colors.marketplaceGold} />
                <Text style={[styles.docTitle, { color: colors.actionForeground }]}>OG Verified</Text>
              </View>
              <View style={styles.docVerifiedHeading}>
                <View style={[styles.docVerifiedIcon, { backgroundColor: colors.marketplaceGold }]}>
                  <Feather name="shield" size={18} color={colors.marketplaceGoldForeground} />
                </View>
                <Text style={[styles.docVerifiedHeadingText, { color: colors.actionForeground }]}>Verified by OG Landmark</Text>
              </View>
            </NavyGradientSurface>
          </>
        )}

        <View style={styles.sectionHeading}><View style={[styles.goldMarker, { backgroundColor: colors.marketplaceGold }]} /><Text style={[styles.sectionTitle, { color: colors.marketplaceNavy }]}>About this property</Text></View>
        {(displayDescription || property.ownershipStatus || property.isNegotiable || (property.documents?.length ?? 0) > 0) && (
          <View style={[styles.aboutCard, { backgroundColor: colors.marketplaceSurface }]}>
            {displayDescription ? (
              <View style={styles.aboutDescription}>
                <View style={styles.aboutDescriptionHeader}>
                  <View style={[styles.aboutDescriptionIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
                    <Feather name="file-text" size={14} color={colors.marketplaceNavy} />
                  </View>
                  <Text style={[styles.aboutDescriptionEyebrow, { color: colors.marketplaceNavy }]}>PROPERTY DESCRIPTION</Text>
                </View>
                <Text style={[styles.aboutDescriptionText, { color: colors.mutedForeground }]}>{displayDescription}</Text>
              </View>
            ) : null}
            <View style={styles.aboutBadges}>
              {property.ownershipStatus ? (
                <View style={[styles.aboutPill, { backgroundColor: colors.marketplaceLightBlue }]}>
                  <Feather name="check" size={11} color={colors.marketplaceNavy} />
                  <Text style={[styles.aboutPillText, { color: colors.marketplaceNavy }]}>Ownership: {property.ownershipStatus}</Text>
                </View>
              ) : null}
              {property.isNegotiable ? (
                  <View style={[styles.aboutPill, { backgroundColor: colors.marketplaceGold + '35' }]}>
                    <Feather name="tag" size={11} color={colors.marketplaceGoldForeground} />
                    <Text style={[styles.aboutPillText, { color: colors.marketplaceGoldForeground }]}>Price is negotiable</Text>
                </View>
              ) : null}
            </View>
            {property.documents && property.documents.length > 0 ? (
              <View style={[styles.documentsSection, { borderTopColor: colors.border }]}>
                <Text style={[styles.documentsHeading, { color: colors.mutedForeground }]}>DOCUMENTS</Text>
                <View style={styles.documentsGrid}>
                  {property.documents.map((document, index) => (
                    <View key={`${document}-${index}`} style={[styles.documentChip, { backgroundColor: colors.marketplaceLightBlue }]}>
                      <Feather name="check" size={11} color={colors.marketplaceNavy} />
                      <Text style={[styles.documentChipText, { color: colors.marketplaceNavy }]}>{document}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        )}

        {property.amenities && property.amenities.length > 0 && (
          <>
            <View style={[styles.sectionHeadingRow, styles.sectionHeading]}>
              <View style={styles.sectionHeadingLeft}><View style={[styles.goldMarker, { backgroundColor: colors.marketplaceGold }]} /><Text style={[styles.sectionTitle, styles.sectionTitleInRow, { color: colors.marketplaceNavy }]}>Amenities</Text></View>
            </View>
            <View style={[styles.amenityPanel, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
              <View style={styles.amenityGrid}>
                {property.amenities.map((amenity) => (
                <View key={amenity} style={[styles.amenity, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
                    <Feather name="check" size={13} color={colors.marketplaceGoldForeground} />
                    <Text style={[styles.amenityText, { color: colors.marketplaceNavy }]}>{amenity}</Text>
                  </View>
                ))}
              </View>
            </View>
          </>
        )}

        {/* ── Agricultural Land Details ── */}
        {property.agriDetails && (
          <>
            <View style={[styles.agriHeader, { borderColor: colors.teal + '44' }]}>
              <NavyGradientSurface style={[styles.agriHeaderIcon, { backgroundColor: colors.tealSoft }]}>
                <Feather name="sun" size={20} color={colors.action} />
              </NavyGradientSurface>
              <View>
                <Text style={[styles.agriHeaderEyebrow, { color: colors.teal }]}>LAND DETAILS</Text>
                <Text style={[styles.agriHeaderTitle, { color: colors.foreground }]}>Agricultural Information</Text>
              </View>
            </View>

            <NavyGradientSurface style={[styles.agriGrid, { borderColor: colors.teal + '22', backgroundColor: colors.tealSoft }]}>
              {/* Size */}
              <AgriRow
                icon="maximize"
                label="Land Size"
                value={`${property.agriDetails.sizeAcres} Acres · ${property.agriDetails.sizeKanal} Kanal`}
                colors={colors}
                accent={colors.teal}
              />
              {/* Main Crop */}
              <AgriRow
                icon="sun"
                label="Main Crop"
                value={property.agriDetails.mainCrop}
                colors={colors}
                accent={colors.teal}
              />
              {/* Nehri Water */}
              <AgriRow
                icon="droplet"
                label="Nehri (Canal) Water"
                value={property.agriDetails.nehriWater ? 'Available' : 'Not available'}
                colors={colors}
                accent={property.agriDetails.nehriWater ? colors.teal : '#001F3F'}
              />
              {/* Tube Well */}
              <AgriRow
                icon="zap"
                label="Tube Well"
                value={property.agriDetails.tubeWell ? 'Installed' : 'Not installed'}
                colors={colors}
                accent={property.agriDetails.tubeWell ? colors.teal : '#001F3F'}
              />
              {/* Soil Type */}
              <AgriRow
                icon="layers"
                label="Soil Type"
                value={property.agriDetails.soilType}
                colors={colors}
                accent={colors.teal}
              />
              {/* Village */}
              {property.agriDetails.village && (
                <AgriRow icon="map-pin" label="Village / Mauza" value={property.agriDetails.village} colors={colors} accent={colors.teal} />
              )}
              {/* Tehsil */}
              {property.agriDetails.tehsil && (
                <AgriRow icon="map" label="Tehsil" value={property.agriDetails.tehsil} colors={colors} accent={colors.teal} />
              )}
              {/* Union Council */}
              {property.agriDetails.unionCouncil && (
                <AgriRow icon="users" label="Union Council" value={property.agriDetails.unionCouncil} colors={colors} accent={colors.teal} />
              )}
              {/* GPS */}
              {propertyCoordinates && property.agriDetails.gpsBoundary && (
                <AgriRow icon="crosshair" label="GPS Boundary" value={property.agriDetails.gpsBoundary} colors={colors} accent={colors.teal} isLast />
              )}
            </NavyGradientSurface>
          </>
        )}

        <View style={styles.sectionHeading}><View style={[styles.goldMarker, { backgroundColor: colors.marketplaceGold }]} /><Text style={[styles.sectionTitle, { color: colors.marketplaceNavy }]}>Location</Text></View>
        <View style={[styles.listingMeta, { backgroundColor: colors.marketplaceSurface }]}>
          {listingMetaRows.map((row, index) => (
            <View
              key={row.label}
              style={[
                styles.listingMetaRow,
                index < listingMetaRows.length - 1
                  ? { borderBottomColor: colors.marketplaceBorder }
                  : styles.listingMetaLastRow,
              ]}
            >
              <Text style={[styles.metaLabel, { color: colors.mutedForeground }]}>{row.label}</Text>
              <Text style={[styles.metaValue, { color: colors.foreground }]}>{row.value}</Text>
            </View>
          ))}
        </View>

        {/* ── Mapbox location card ───────────────────────────────── */}
        <PropertyDetailMap property={property} colors={colors} />

        {property.locationDetails && (
          <View style={[styles.locationDetails, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
            <LocationLine label="Province" value={property.locationDetails.province || '—'} colors={colors} />
            <LocationLine label="District" value={property.locationDetails.district || '—'} colors={colors} />
            <LocationLine label="Tehsil" value={property.locationDetails.tehsil || '—'} colors={colors} />
            <LocationLine label="Village / Mauza" value={property.locationDetails.village || '—'} colors={colors} />
            {propertyCoordinates && property.locationDetails.gps ? (
              <LocationLine label="GPS Coordinates" value={property.locationDetails.gps} colors={colors} />
            ) : null}
          </View>
        )}

        <View style={[styles.agent, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder }]}>
          <View style={[styles.agentAvatar, { backgroundColor: colors.marketplaceBlue, borderColor: colors.marketplaceGold }]}>
            <Text style={[styles.agentInitials, { color: colors.marketplaceSurface }]}>{safeInitials(property.agent)}</Text>
          </View>
          <View style={styles.agentCopy}>
            <Text style={[styles.agentLabel, { color: colors.marketplaceMuted }]}>LISTED BY</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={[styles.agentName, { color: colors.marketplaceNavy }]}>{property.agent}</Text>
            </View>
            <Text style={[styles.agentTitle, { color: colors.marketplaceMuted }]}>{property.agentTitle}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => Linking.openURL(waUrl)} style={[styles.callButton, { backgroundColor: colors.marketplaceWhatsAppSoft }]}>
              <WhatsAppIconOnly size={20} color={colors.marketplaceWhatsApp} />
            </Pressable>
            <NavyGradientPressable
              onPress={() => Linking.openURL(`tel:${PUBLIC_CONTACT_PHONE_E164}`)}
              style={[styles.callButton, glassControlStyle(colors, 'action')]}
            >
              <Feather name="phone" size={17} color={colors.actionForeground} />
            </NavyGradientPressable>
          </View>
        </View>

      </View>
      </AnimatedReveal>
    </ScrollView>

    {/* ── Fixed bottom contact bar ─────────────────────────────────────── */}
    <View style={[styles.fixedBar, { backgroundColor: colors.marketplaceSurface, bottom: insets.bottom + 10, shadowColor: colors.marketplaceNavy }]}>
      {/* Call icon */}
      <Pressable
        onPress={() => Linking.openURL(`tel:${agentPhone}`)}
        style={({ pressed }) => [styles.fixedIconBtn, { ...glassControlStyle(colors, 'secondary'), borderColor: colors.marketplaceBorder, backgroundColor: colors.marketplaceSurface, opacity: pressed ? 0.75 : 1 }]}
        accessibilityRole="button" accessibilityLabel="Call Business Associate"
      >
        <Feather name="phone" size={20} color={colors.action} />
      </Pressable>

      {/* Inquiry — always reachable above the Android home indicator */}
      <Pressable
        onPress={openInquiry}
        style={({ pressed }) => [styles.fixedInquiryBtn, { ...glassControlStyle(colors, 'secondary'), borderColor: colors.marketplaceBorder, backgroundColor: colors.marketplaceSurface, opacity: pressed ? 0.75 : 1 }]}
        accessibilityRole="button" accessibilityLabel="Send an inquiry"
      >
        <Feather name="message-circle" size={19} color={colors.action} />
      </Pressable>

      {/* Schedule Visit — primary navy CTA */}
      <NavyGradientPressable
        onPress={openBooking}
        style={({ pressed }) => [styles.fixedCallBtn, { ...glassControlStyle(colors, 'action'), opacity: pressed ? 0.85 : 1 }]}
        accessibilityRole="button" accessibilityLabel="Schedule a site visit"
      >
        <Feather name="calendar" size={17} color="#FFFDF7" />
        <Text style={[styles.fixedCallTxt, { color: '#FFFDF7' }]}>Schedule Visit</Text>
      </NavyGradientPressable>

      {/* WhatsApp */}
      <Pressable
        onPress={() => Linking.openURL(waUrl)}
        style={({ pressed }) => [styles.fixedWaBtn, { backgroundColor: colors.marketplaceWhatsApp, opacity: pressed ? 0.75 : 1 }]}
        accessibilityRole="button" accessibilityLabel="WhatsApp"
      >
        <WhatsAppIconOnly size={23} color={colors.marketplaceSurface} />
      </Pressable>
    </View>

    <InquiryModal
      visible={inquiryOpen}
      onClose={() => setInquiryOpen(false)}
      property={property}
      sellerId={sellerId}
      agentId={agentId}
      colors={colors}
      insets={insets}
    />
    <AppointmentModal
      visible={bookingOpen}
      onClose={() => setBookingOpen(false)}
      property={property}
      sellerId={sellerId}
      agentId={agentId}
      colors={colors}
      insets={insets}
    />
    </>
  );
}

export default function PropertyDetailScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <PropertyDetailScreen />
    </ErrorBoundary>
  );
}

// ── Check if native map module is available (not in Expo Go) ─────────────────
// Use Platform.OS to avoid web bundler trying to resolve @rnmapbox/maps (crashes web build).
// StaticMap itself handles Expo Go gracefully via its own try/require guard.
const _nativeMapsAvailable = Platform.OS !== 'web';

// ── Map card for property detail ──────────────────────────────────────────────
function PropertyDetailMap({
  property,
  colors,
}: {
  property: (typeof properties)[number];
  colors: ReturnType<typeof useColors>;
}) {
  const coordinates = getValidPropertyCoordinates(property);
  const latitude = coordinates?.latitude;
  const longitude = coordinates?.longitude;
  const hasCoords = coordinates !== null;

  return (
    <View style={[styles.detailMapCard, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder, shadowColor: colors.marketplaceNavy }]}>
      <View style={styles.detailMapSurface}>
        {!hasCoords ? (
          <View style={[styles.detailMapNoCoords, { backgroundColor: colors.marketplaceSurface }]}>
            <Feather name="x-circle" size={28} color={colors.mutedForeground} />
            <Text style={[styles.detailMapNoCoordsText, { color: colors.mutedForeground }]}>
              Location not available
            </Text>
          </View>
        ) : (
          <StaticMap
            latitude={latitude!}
            longitude={longitude!}
            satellite={false}
            interactive
          />
        )}

      </View>

      {/* Location details below map */}
      {hasCoords && (property.city || property.address) && (
        <View style={[styles.detailMapLocRow, { borderTopColor: colors.marketplaceBorder }]}>
          <Feather name="map-pin" size={13} color={colors.action} style={{ marginTop: 1 }} />
          <Text style={[styles.detailMapLocText, { color: colors.marketplaceMuted }]} numberOfLines={3}>
            {getCompletePropertyAddress(property)}
          </Text>
        </View>
      )}

      {/* Action buttons */}
      {hasCoords && (
        <View style={[styles.detailMapActions, { borderTopColor: colors.marketplaceBorder }]}>
          <Pressable
            onPress={() =>
              Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
              )
            }
            style={({ pressed }) => [
              styles.detailMapAction,
              { backgroundColor: colors.marketplaceSurface, flex: 1, opacity: pressed ? 0.72 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open this property location in Maps"
          >
            <Feather name="map-pin" size={13} color={colors.marketplaceNavy} />
            <Text style={[styles.detailMapActionText, { color: colors.marketplaceNavy }]}>Open in Maps</Text>
          </Pressable>
          <NavyGradientPressable
            onPress={() => openDirections(latitude!, longitude!)}
            style={({ pressed }) => [
              styles.detailMapAction,
              { ...glassControlStyle(colors, 'action'), flex: 1, opacity: pressed ? 0.72 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Get directions to this property"
          >
            <Feather name="navigation" size={13} color={colors.marketplaceSurface} />
            <Text style={[styles.detailMapActionText, { color: colors.marketplaceSurface }]}>Get Directions</Text>
          </NavyGradientPressable>
        </View>
      )}
    </View>
  );
}

function Feature({ icon, value, label, colors, divider }: { icon: 'home' | 'droplet' | 'maximize' | 'tag'; value: string; label: string; colors: ReturnType<typeof useColors>; divider?: boolean }) {
  return (
    <View style={[styles.feature, divider && [styles.featureDivider, { borderRightColor: colors.border }]]}>
      <View style={[styles.featureIconBox, { backgroundColor: colors.marketplaceLightBlue }]}>
        <Feather name={icon} size={15} color={colors.primary} />
      </View>
      <Text style={[styles.featureValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.featureLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function shortListedDate(value: string): string {
  return value.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g, (month) => month.slice(0, 3));
}

function LocationLine({ label, value, colors }: { label: string; value: string; colors: ReturnType<typeof useColors> }) {
  return <View style={[styles.locationLine, { borderBottomColor: colors.marketplaceBorder }]}><Text style={[styles.locationLineLabel, { color: colors.marketplaceMuted }]}>{label}</Text><Text style={[styles.locationLineValue, { color: colors.marketplaceNavy }]}>{value}</Text></View>;
}

function AgriRow({ icon, label, value, colors, accent, isLast }: {
  icon: keyof typeof Feather.glyphMap; label: string; value: string;
  colors: ReturnType<typeof useColors>; accent: string; isLast?: boolean;
}) {
  return (
    <View style={[styles.agriRow, !isLast && { borderBottomWidth: 1, borderBottomColor: colors.teal + '18' }]}>
      <View style={[styles.agriRowIcon, { backgroundColor: accent + '18' }]}>
        <Feather name={icon} size={14} color={accent} />
      </View>
      <Text style={[styles.agriRowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.agriRowValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  imageWrap: { height: 352, position: 'relative' },
  image: { width: '100%', height: '100%' },
  imageTap: { flex: 1 },
  imageShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 31, 63, 0.23)' },
  backRow: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between' },
  topActions: { flexDirection: 'row', gap: 8 },
  roundButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  returnButton: { borderRadius: 12, paddingHorizontal: 18, paddingVertical: 11 },
  shareButton: { shadowColor: '#001F3F', shadowOpacity: 0.28, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  favoriteButton: { shadowColor: brandColors.light.gold, shadowOpacity: 0.35, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  imageLabel: { position: 'absolute', bottom: 18, left: 20, backgroundColor: brandColors.light.gold, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  imageStatusBadge: { backgroundColor: brandColors.light.gold, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  imageLabelText: { color: '#FFFDF7', fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.5 },
  content: { paddingHorizontal: 20, paddingTop: 21 },
  detailTop: { gap: 13 },
  detailTitleWrap: { flex: 1 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  eyebrowMarker: { width: 12, height: 3, borderRadius: 2 },
  goldMarker: { width: 4, height: 16, borderRadius: 2 },
  type: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.5 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 25, lineHeight: 31, letterSpacing: -0.5 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  locationText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 9, marginTop: 15 },
  price: { fontFamily: 'Inter_700Bold', fontSize: 25, letterSpacing: -0.3 },
  priceNegotiablePill: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 6 },
  priceNegotiableText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  features: { borderWidth: 1, borderRadius: 22, marginTop: 22, paddingVertical: 17, flexDirection: 'row', justifyContent: 'space-around', shadowOpacity: 0.08, shadowRadius: 13, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  feature: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 3 },
  featureDivider: { borderRightWidth: 1 },
  featureIconBox: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 1 },
  featureValue: { fontFamily: 'Inter_700Bold', fontSize: 13, lineHeight: 17, marginTop: 1, textAlign: 'center' },
  featureLabel: { fontFamily: 'Inter_400Regular', fontSize: 9, letterSpacing: 0.2, textAlign: 'center' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 25, marginBottom: 10 },
  sectionHeadingLeft: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 17, letterSpacing: -0.2 },
  sectionHeadingRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 4 },
  sectionTitleInRow: { marginBottom: 0 },
  verifiedLabel: { overflow: 'hidden', fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1, marginBottom: 0, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6 },
  aboutDescription: { width: '100%', minWidth: 0, gap: 11 },
  aboutDescriptionHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  aboutDescriptionIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  aboutDescriptionEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.05 },
  aboutDescriptionText: { width: '100%', minWidth: 0, flexShrink: 1, fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 23 },
  amenityPanel: { borderRadius: 21, borderWidth: 1, padding: 15 },
  amenityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amenity: { width: '48%', minHeight: 42, borderRadius: 13, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  amenityText: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 11, lineHeight: 15 },
  intelligenceCard: { borderRadius: 18, padding: 16, marginTop: 24 },
  intelligenceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  intelligenceEyebrow: { color: brandColors.light.splashWhite, fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1, marginBottom: 7 },
  intelligenceTitle: { color: '#FFFDF7', fontFamily: 'Inter_700Bold', fontSize: 16 },
  scoreCircle: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  scoreNumber: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  scoreOutOf: { fontFamily: 'Inter_500Medium', fontSize: 9, marginTop: -2 },
  intelligenceCopy: { color: '#FFFDF7CC', fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 15, marginTop: 13 },
  landSize: { color: brandColors.light.splashWhite, fontFamily: 'Inter_600SemiBold', fontSize: 10, lineHeight: 16, marginTop: 12 },
  listingMeta: { borderRadius: 20, paddingHorizontal: 17, paddingVertical: 5, shadowColor: '#001F3F', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  listingMetaRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, borderBottomWidth: 1 },
  listingMetaLastRow: { borderBottomWidth: 0 },
  metaLabel: { flexShrink: 0, fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.1 },
  metaValue: { flex: 1, minWidth: 0, textAlign: 'right', fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 18 },
  mapCard: { borderRadius: 20, overflow: 'hidden', marginTop: 1, shadowColor: '#001F3F', shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  mapSurface: { height: 188, overflow: 'hidden', position: 'relative' },
  mapRoad: { position: 'absolute', height: 18, borderRadius: 10, transform: [{ rotate: '28deg' }] },
  roadOne: { width: '120%', top: 58, left: -24 },
  roadTwo: { width: '110%', top: 128, left: -10, transform: [{ rotate: '-22deg' }] },
  roadThree: { width: '85%', top: 4, left: 38, transform: [{ rotate: '82deg' }] },
  mapBlock: { position: 'absolute', borderRadius: 18 },
  blockOne: { width: 86, height: 52, top: 30, left: 24, transform: [{ rotate: '-12deg' }] },
  blockTwo: { width: 112, height: 62, right: -6, top: 34, transform: [{ rotate: '18deg' }] },
  blockThree: { width: 104, height: 48, left: 80, bottom: 10, transform: [{ rotate: '-8deg' }] },
  pinHalo: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', position: 'absolute', top: 70, left: '50%', marginLeft: -28 },
  pin: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFDF7' },
  mapLabel: { position: 'absolute', left: 14, right: 14, bottom: 13, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  mapLabelText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 11 },
  mapAction: { height: 46, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  mapActionText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  locationDetails: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7, marginTop: 10 },
  locationLine: { minHeight: 35, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#FFFDF755' },
  locationLineLabel: { fontFamily: 'Inter_500Medium', fontSize: 10 },
  locationLineValue: { flex: 1, textAlign: 'right', fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  agent: { marginTop: 23, borderWidth: 1, borderRadius: 18, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 11 },
  agentAvatar: { width: 44, height: 44, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  agentInitials: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  agentCopy: { flex: 1 },
  agentLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.3, marginBottom: 3 },
  agentName: { fontFamily: 'Inter_600SemiBold', fontSize: 13, marginBottom: 2 },
  agentTitle: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  callButton: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  // Document verification card
  docCard:      { borderRadius: 22, borderWidth: 1, padding: 17, marginBottom: 20, overflow: 'hidden' },
  docHeader:    { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  docTitle:     { fontFamily: 'Inter_700Bold', fontSize: 13, letterSpacing: 0.2 },
  docVerifiedHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  docVerifiedIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  docVerifiedHeadingText: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  aboutCard: { width: '100%', borderRadius: 20, padding: 16, gap: 14, shadowColor: '#001F3F', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  aboutBadges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 8 },
  aboutPill: { flexGrow: 1, flexBasis: '45%', maxWidth: '100%', minHeight: 36, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  aboutPillText: { flexShrink: 1, fontFamily: 'Inter_600SemiBold', fontSize: 10, lineHeight: 15 },
  documentsSection: { borderTopWidth: 1, paddingTop: 12, gap: 9 },
  documentsHeading: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.2 },
  documentsGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 8 },
  documentChip: { width: '48%', minHeight: 40, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  documentChipText: { flex: 1, flexShrink: 1, fontFamily: 'Inter_600SemiBold', fontSize: 10, lineHeight: 14 },
  actionRow:     { flexDirection: 'row', gap: 9, marginTop: 20 },
  sectionSpacer: { height: 20 },
  cta: { minHeight: 46, borderRadius: 17, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
  secondaryCta: { flex: 0.85, borderWidth: 1 },
  primaryCta: { flex: 1.35 },
  bookVisitCta: { borderWidth: 1 },
  secondaryCtaText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  ctaText: { color: '#FFFDF7', fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  // ── Agricultural Land Details ──────────────────────────────────────────────
  agriHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 26, marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1 },
  agriHeaderIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  agriEmoji: { fontSize: 22 },
  agriHeaderEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.4, marginBottom: 4 },
  agriHeaderTitle: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  agriGrid: { borderRadius: 16, overflow: 'hidden', marginBottom: 6 },
  agriRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  agriRowIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  agriRowLabel: { fontFamily: 'Inter_500Medium', fontSize: 11, flex: 1 },
  agriRowValue: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  // ── Gallery (swipeable hero) ────────────────────────────────────────────────
  imageBottomRow:  { position: 'absolute', bottom: 16, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  imageBadgeGroup:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  imageNegotiableBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 7 },
  imageNegotiableText: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.2 },
  imageCountBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0, 31, 63, 0.65)', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 },
  imageCountText:  { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: 'rgba(255, 253, 247, 0.9)' },
  paginationRow:   { position: 'absolute', bottom: 60, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  paginationDot:   { height: 6, borderRadius: 3 },
  // ── Verified badge + listing meta ────────────────────────────────────────────
  verifiedRow:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  verifiedBadge:   { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5 },
  verifiedBadgeText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.8 },
  listedPill:      { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  listedPillText:  { fontFamily: 'Inter_400Regular', fontSize: 9 },
  // ── Fixed bottom contact bar ────────────────────────────────────────────────
  fixedBar:     { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 9, paddingTop: 9, paddingBottom: 9, borderRadius: 22, shadowOpacity: 0.15, shadowRadius: 18, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  fixedIconBtn: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  fixedInquiryBtn: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  fixedCallBtn: { flex: 1, minWidth: 0, minHeight: 46, borderRadius: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 5 },
  fixedCallTxt: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  fixedWaBtn:   { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  // ── Property detail Mapbox location card ────────────────────────────────────
  detailMapCard:         { borderRadius: 22, overflow: 'hidden', marginTop: 16, marginBottom: 12, elevation: 2, shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  detailMapSurface:      { height: 250, overflow: 'hidden', position: 'relative' },
  detailMapNoCoords:     { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 10 },
  detailMapNoCoordsText: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  detailMapLocRow:       { flexDirection: 'row', alignItems: 'flex-start', gap: 7, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1 },
  detailMapLocText:      { fontFamily: 'Inter_400Regular', fontSize: 11, flex: 1, lineHeight: 16 },
  detailMapActions:      { flexDirection: 'row', borderTopWidth: 1 },
  detailMapAction:       { height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 0 },
  detailMapActionText:   { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  stateScreen: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  loadingHero: { width: '100%', height: 230, borderRadius: 24, marginBottom: 22 },
  loadingBody: { gap: 11 },
  loadingLine: { height: 13, width: '68%', borderRadius: 7 },
  loadingLineWide: { width: '84%', height: 19 },
  loadingLineShort: { width: '42%' },
  loadingPanel: { borderWidth: 1, borderRadius: 18, padding: 18, gap: 13, marginTop: 10 },
});

