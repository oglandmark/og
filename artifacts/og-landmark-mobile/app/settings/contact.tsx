import React from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { BrandMark } from '@/components/BrandMark';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { glassControlStyle } from '@/components/glassControls';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useColors } from '@/hooks/useColors';
import { PUBLIC_CONTACT_PHONE, PUBLIC_CONTACT_PHONE_E164, publicWhatsAppUrl } from '@/lib/publicContact';

export default function ContactScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const topPad = insets.top + (Platform.OS === 'web' ? 67 : 0);

  const openContact = async (url: string, channel: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        'Unable to open contact option',
        `Could not open ${channel}. Please try another option or email support@oglandmark.com.`,
      );
    }
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{
        paddingTop: topPad + 12,
        paddingBottom: insets.bottom + 34,
        paddingHorizontal: 20,
      }}
      showsVerticalScrollIndicator={false}
    >
      <AnimatedReveal>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backButton, glassControlStyle(colors, 'secondary')]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            testID="contact-page-back"
          >
            <Feather name="arrow-left" size={18} color={colors.foreground} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.headerEyebrow, { color: colors.mutedForeground }]}>OG LANDMARK</Text>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Contact Us</Text>
            <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
              Reach our support team through the channel that works for you.
            </Text>
          </View>
          <View style={[styles.headerMark, { backgroundColor: colors.accent }]}>
            <Feather name="message-circle" size={17} color={colors.accentForeground} />
          </View>
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={40}>
        <NavyGradientSurface style={[styles.hero, { backgroundColor: colors.action }]}>
          <BrandMark inverse compact />
          <Text style={[styles.heroTitle, { color: colors.marketplaceSurface }]}>
            We’re here to help.
          </Text>
          <Text style={[styles.heroBody, { color: colors.marketplaceSurface }]}>
            For property questions, listing help, or account support, contact OG Landmark directly.
          </Text>
          <View style={[styles.heroFooter, { borderTopColor: colors.marketplaceDrawerHeroGlass }]}>
            <Feather name="check-circle" size={14} color={colors.marketplaceGold} />
            <Text style={[styles.heroFooterText, { color: colors.marketplaceSurface }]}>
              Choose a support option below
            </Text>
          </View>
        </NavyGradientSurface>
      </AnimatedReveal>

      <AnimatedReveal delay={90}>
        <Text style={[styles.sectionEyebrow, { color: colors.mutedForeground }]}>CONTACT CHANNELS</Text>
        <NavyGradientPressable
          onPress={() => void openContact(
            publicWhatsAppUrl('Hi, I need help with OG Landmark.'),
            'WhatsApp',
          )}
          style={[styles.whatsappCard, glassControlStyle(colors, 'action')]}
          accessibilityRole="button"
          accessibilityLabel="Contact OG Landmark on WhatsApp"
          testID="contact-whatsapp"
        >
          <View style={[styles.channelIcon, { backgroundColor: colors.marketplaceDrawerHeroGlass }]}>
            <Feather name="message-circle" size={20} color={colors.marketplaceGold} />
          </View>
          <View style={styles.channelCopy}>
            <Text style={[styles.whatsappTitle, { color: colors.actionForeground }]}>WhatsApp Support</Text>
            <Text style={[styles.whatsappDetail, { color: colors.actionForeground }]}>
              Message us at {PUBLIC_CONTACT_PHONE}
            </Text>
          </View>
          <Feather name="arrow-up-right" size={17} color={colors.marketplaceGold} />
        </NavyGradientPressable>

        <View style={styles.secondaryChannels}>
          <Pressable
            onPress={() => void openContact(`tel:${PUBLIC_CONTACT_PHONE_E164}`, 'phone')}
            style={({ pressed }) => [
              styles.channelCard,
              glassControlStyle(colors, 'secondary'),
              { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Call OG Landmark at ${PUBLIC_CONTACT_PHONE}`}
            testID="contact-phone"
          >
            <View style={[styles.secondaryIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
              <Feather name="phone" size={18} color={colors.marketplaceBlue} />
            </View>
            <View style={styles.channelCopy}>
              <Text style={[styles.channelTitle, { color: colors.foreground }]}>Call Support</Text>
              <Text style={[styles.channelDetail, { color: colors.mutedForeground }]}>{PUBLIC_CONTACT_PHONE}</Text>
            </View>
            <Feather name="arrow-up-right" size={16} color={colors.marketplaceBlue} />
          </Pressable>

          <Pressable
            onPress={() => void openContact('mailto:support@oglandmark.com?subject=OG%20Landmark%20Support', 'email')}
            style={({ pressed }) => [
              styles.channelCard,
              glassControlStyle(colors, 'secondary'),
              { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
            ]}
            accessibilityRole="link"
            accessibilityLabel="Email OG Landmark support"
            testID="contact-email"
          >
            <View style={[styles.secondaryIcon, { backgroundColor: colors.marketplaceGold + '24' }]}>
              <Feather name="mail" size={18} color={colors.marketplaceGoldForeground} />
            </View>
            <View style={styles.channelCopy}>
              <Text style={[styles.channelTitle, { color: colors.foreground }]}>Email Support</Text>
              <Text style={[styles.channelDetail, { color: colors.mutedForeground }]}>support@oglandmark.com</Text>
            </View>
            <Feather name="arrow-up-right" size={16} color={colors.marketplaceBlue} />
          </Pressable>
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={150}>
        <View style={[styles.helpCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.helpIcon, { backgroundColor: colors.accent }]}>
            <Feather name="help-circle" size={18} color={colors.accentForeground} />
          </View>
          <View style={styles.helpCopy}>
            <Text style={[styles.helpTitle, { color: colors.foreground }]}>Looking for quick answers?</Text>
            <Text style={[styles.helpBody, { color: colors.mutedForeground }]}>
              Browse common questions about listings, accounts, and using the app.
            </Text>
            <Pressable
              onPress={() => router.push('/settings/help' as any)}
              style={[styles.helpLink, glassControlStyle(colors, 'selected')]}
              accessibilityRole="button"
              testID="contact-open-help"
            >
              <Text style={[styles.helpLinkText, { color: colors.selectionForeground }]}>Open Help & Support</Text>
              <Feather name="arrow-right" size={14} color={colors.selectionForeground} />
            </Pressable>
          </View>
        </View>
      </AnimatedReveal>

      <AnimatedReveal delay={200}>
        <NavyGradientSurface style={[styles.privacyNote, { backgroundColor: colors.selectionTint, borderColor: colors.selectionBorder }]}>
          <Feather name="shield" size={16} color={colors.selectionForeground} />
          <Text style={[styles.privacyText, { color: colors.selectionForeground }]}>
            For your security, never share your password or verification code in a support message.
          </Text>
        </NavyGradientSurface>
      </AnimatedReveal>

      <AnimatedReveal delay={230}>
        <View style={styles.footer}>
          <BrandMark />
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Your Property. Your Opportunity.</Text>
        </View>
      </AnimatedReveal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18 },
  backButton: { width: 40, height: 40, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1 },
  headerEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.6, marginBottom: 3 },
  headerTitle: { fontFamily: 'Inter_700Bold', fontSize: 24, letterSpacing: -0.5 },
  headerSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17, marginTop: 4 },
  headerMark: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: 22, padding: 20, marginBottom: 22 },
  heroTitle: { fontFamily: 'Inter_700Bold', fontSize: 21, letterSpacing: -0.35, marginTop: 18 },
  heroBody: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginTop: 7, opacity: 0.84 },
  heroFooter: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, marginTop: 17, paddingTop: 11 },
  heroFooterText: { fontFamily: 'Inter_600SemiBold', fontSize: 11, opacity: 0.86 },
  sectionEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.5, marginBottom: 10 },
  whatsappCard: { minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 18, paddingHorizontal: 15, marginBottom: 10 },
  channelIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  channelCopy: { flex: 1, minWidth: 0 },
  whatsappTitle: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  whatsappDetail: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 3, opacity: 0.82 },
  secondaryChannels: { gap: 9, marginBottom: 20 },
  channelCard: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, paddingHorizontal: 13 },
  secondaryIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  channelTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  channelDetail: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 2 },
  helpCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 17, borderWidth: 1, padding: 15, marginBottom: 13 },
  helpIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  helpCopy: { flex: 1 },
  helpTitle: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  helpBody: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 4 },
  helpLink: { alignSelf: 'flex-start', minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 11, borderWidth: 1, paddingHorizontal: 11, marginTop: 11 },
  helpLinkText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  privacyNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, borderRadius: 15, borderWidth: 1, padding: 13, marginBottom: 10 },
  privacyText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 17 },
  footer: { alignItems: 'center', gap: 7, paddingTop: 12, paddingBottom: 10 },
  footerText: { fontFamily: 'Inter_500Medium', fontSize: 11 },
});
