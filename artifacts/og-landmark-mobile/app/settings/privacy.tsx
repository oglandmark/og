import React from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { BrandMark } from '@/components/BrandMark';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { glassControlStyle } from '@/components/glassControls';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useRouter } from 'expo-router';

const LAST_UPDATED = 'December 24, 2026';
const SUPPORT_EMAIL = 'support@oglandmark.com';
const WEBSITE_URL = 'https://oglandmark.com';
const ACCOUNT_DELETION_URL = 'https://oglandmark.com/account-deletion';

function PrivacySection({
  number,
  icon,
  title,
  children,
  colors,
}: {
  number: string;
  icon: keyof typeof Feather.glyphMap;
  title: string;
  children: React.ReactNode;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <AnimatedReveal>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <View style={[styles.cardIcon, { backgroundColor: colors.accent }]}>
            <Feather name={icon} size={17} color={colors.accentForeground} />
          </View>
          <View style={styles.cardHeading}>
            <Text style={[styles.eyebrow, { color: colors.mutedForeground }]}>{number}</Text>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>{title}</Text>
          </View>
        </View>
        {children}
      </View>
    </AnimatedReveal>
  );
}

function PolicyParagraph({
  children,
  colors,
}: {
  children: React.ReactNode;
  colors: ReturnType<typeof useColors>;
}) {
  return <Text style={[styles.body, { color: colors.mutedForeground }]}>{children}</Text>;
}

function PolicyBullets({
  items,
  colors,
}: {
  items: string[];
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.bulletList}>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}>
          <NavyGradientSurface style={[styles.bullet, { backgroundColor: colors.primary }]} />
          <Text style={[styles.body, styles.bulletText, { color: colors.mutedForeground }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function PolicyPoint({
  title,
  body,
  colors,
}: {
  title: string;
  body: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.point, { backgroundColor: colors.secondary }]}>
      <View style={[styles.pointIcon, { backgroundColor: colors.accent }]}>
        <Feather name="check" size={13} color={colors.accentForeground} />
      </View>
      <View style={styles.pointCopy}>
        <Text style={[styles.pointTitle, { color: colors.foreground }]}>{title}</Text>
        <Text style={[styles.pointBody, { color: colors.mutedForeground }]}>{body}</Text>
      </View>
    </View>
  );
}

export default function PrivacyPolicyScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const topPad = insets.top + (Platform.OS === 'web' ? 67 : 0);

  const openExternalLink = (url: string, title: string) => {
    void Linking.openURL(url).catch(() => {
      Alert.alert('Unable to open link', `Please try again to open ${title}, or email ${SUPPORT_EMAIL}.`);
    });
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
            testID="privacy-policy-back"
          >
            <Feather name="arrow-left" size={18} color={colors.foreground} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.headerEyebrow, { color: colors.mutedForeground }]}>OG LANDMARK</Text>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Privacy Policy</Text>
            <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
              How we handle information across our property platform
            </Text>
          </View>
          <View style={[styles.headerMark, { backgroundColor: colors.accent }]}>
            <Feather name="shield" size={17} color={colors.accentForeground} />
          </View>
        </View>
      </AnimatedReveal>

      <AnimatedReveal>
        <NavyGradientSurface style={[styles.hero, { backgroundColor: colors.action }]}>
          <View style={[styles.heroIcon, { backgroundColor: colors.accent }]}>
            <Feather name="lock" size={21} color={colors.accentForeground} />
          </View>
          <Text style={[styles.heroTitle, { color: colors.marketplaceSurface }]}>
            Your information deserves care.
          </Text>
          <Text style={[styles.heroBody, { color: colors.marketplaceSurface }]}>
            This policy explains what information OG Landmark handles, why we use it, when it may be shared, and the choices available to you.
          </Text>
          <View style={[styles.heroMeta, { borderTopColor: colors.marketplaceDrawerHeroGlass }]}>
            <Text style={[styles.heroMetaText, { color: colors.marketplaceSurface }]}>LAST UPDATED</Text>
            <Text style={[styles.heroMetaText, { color: colors.marketplaceSurface }]}>{LAST_UPDATED}</Text>
          </View>
        </NavyGradientSurface>
      </AnimatedReveal>

      <PrivacySection number="01" icon="info" title="Introduction" colors={colors}>
        <PolicyParagraph colors={colors}>
          OG Landmark is a real-estate platform operated by OG Landmark Private Limited. It helps people discover property, publish listings, connect with property owners and professionals, and arrange property-related enquiries and visits.
        </PolicyParagraph>
        <PolicyParagraph colors={colors}>
          This policy applies when you use the OG Landmark mobile application, website, and related services. Information handled depends on the features you choose to use.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="02" icon="briefcase" title="Company and publishing information" colors={colors}>
        <PolicyParagraph colors={colors}>
          OG Landmark is the real-estate brand and platform operated by OG Landmark Private Limited. The mobile app is published on Google Play through the developer account held by OG Exports Private Limited.
        </PolicyParagraph>
        <PolicyParagraph colors={colors}>
          OG Landmark Private Limited and OG Exports Private Limited are separate legal entities with common ownership and management and a shared business office. They are not a merged company. OG Exports’ role as the Google Play publishing account holder does not change OG Landmark’s identity as the real-estate brand operated by OG Landmark Private Limited.
        </PolicyParagraph>
        <PolicyParagraph colors={colors}>
          References to “OG Landmark,” “we,” or “our” mean the OG Landmark platform and its operating company. Where relevant, OG Exports Private Limited is identified as the Google Play developer account holder.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="03" icon="database" title="Information we handle" colors={colors}>
        <PolicyParagraph colors={colors}>
          Depending on the services and features you use, information may include:
        </PolicyParagraph>
        <View style={styles.pointList}>
          <PolicyPoint
            title="Account and profile"
            body="Name, phone number, email address, profile details, role, login and authentication information, and details you choose to provide."
            colors={colors}
          />
          <PolicyPoint
            title="Property and listing details"
            body="Titles, descriptions, property type, location or address, price and rental details, features, photos, videos, and ownership or authorization details submitted with a listing."
            colors={colors}
          />
          <PolicyPoint
            title="Location"
            body="A location you enter or pin yourself. Device location is used only when you choose a location feature such as Use My Location and grant permission."
            colors={colors}
          />
          <PolicyPoint
            title="Enquiries and platform activity"
            body="Property enquiries, visit or appointment requests, saved properties or searches, and information needed for the platform features you use."
            colors={colors}
          />
          <PolicyPoint
            title="Device and technical information"
            body="Information such as device type, operating-system and app version, IP or network request data, device identifiers where permitted, and diagnostics needed to operate, secure, and troubleshoot the service."
            colors={colors}
          />
          <PolicyPoint
            title="Images and communications"
            body="Photos, videos, profile images, and messages or contact details you submit when using listing, enquiry, or support features."
            colors={colors}
          />
        </View>
        <PolicyParagraph colors={colors}>
          Camera and photo-library access is requested when you choose a feature that needs it. You can manage device permissions in your device settings.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="04" icon="activity" title="How we use information" colors={colors}>
        <PolicyParagraph colors={colors}>
          We use information for legitimate platform and business purposes, including:
        </PolicyParagraph>
        <PolicyBullets colors={colors} items={[
          'Creating, maintaining, and securing accounts.',
          'Publishing and managing property listings.',
          'Showing relevant properties and real-estate projects.',
          'Connecting users with the property owner or representative they contact.',
          'Handling enquiries, visit requests, and related communications.',
          'Sending account, service, listing, and notification updates.',
          'Providing support and improving platform reliability.',
          'Detecting misuse, protecting users, and meeting legal obligations.',
        ]} />
      </PrivacySection>

      <PrivacySection number="05" icon="eye" title="Public listings and visibility" colors={colors}>
        <PolicyParagraph colors={colors}>
          Information you submit for a public listing may be visible to app users and website visitors, depending on the listing’s visibility and platform features. This can include property photos, descriptions, prices, categories, location details, and public-facing contact information you provide.
        </PolicyParagraph>
        <PolicyParagraph colors={colors}>
          Approved listings may display a property pin or address. Avoid adding confidential or unnecessary personal information to public listing fields. Information you choose to make public may be copied or shared by others and may not remain private after publication.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="06" icon="share-2" title="When information may be shared" colors={colors}>
        <PolicyParagraph colors={colors}>
          OG Landmark does not sell personal information as a business practice. We may share relevant information in these situations:
        </PolicyParagraph>
        <PolicyBullets colors={colors} items={[
          'With a property owner, seller, landlord, developer, Business Associate, or authorized representative when you send them an enquiry or request a visit.',
          'With service providers supporting hosting, authentication, email, notifications, maps, address lookup, security, or data storage.',
          'Between authorized personnel of OG Landmark Private Limited and OG Exports Private Limited for relevant publishing, technical, administrative, compliance, and operational work.',
          'When disclosure is required by law, legal process, or a lawful request from a competent authority.',
          'When needed to investigate fraud, enforce platform rules, protect users, or safeguard the service.',
        ]} />
        <PolicyParagraph colors={colors}>
          Service providers may process information on our behalf to deliver their services and are expected to handle it under applicable privacy and contractual requirements.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="07" icon="shield" title="Security and retention" colors={colors}>
        <PolicyParagraph colors={colors}>
          We use reasonable technical and organizational safeguards, which may include secure data transmission, access controls, protected sessions, restricted access, and security maintenance. No electronic service can guarantee complete security, so please protect your password and verification codes.
        </PolicyParagraph>
        <PolicyParagraph colors={colors}>
          We retain information for as long as reasonably needed to provide the service, manage accounts and listings, handle disputes or security issues, meet legal obligations, or support legitimate business operations. When information is no longer needed, we take reasonable steps to delete or anonymize it, subject to permitted retention requirements.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="08" icon="user-x" title="Account deletion and your choices" colors={colors}>
        <PolicyParagraph colors={colors}>
          You can update account details, manage optional device permissions and notifications, and request deletion of your account and associated personal information through Settings in the app or our account-deletion page.
        </PolicyParagraph>
        <PolicyParagraph colors={colors}>
          We aim to complete verified account and data deletion requests within 14 days. Information that must be retained for legal compliance, security, fraud prevention, dispute resolution, or another permitted purpose may be restricted and kept only for the applicable period. Deactivation or temporary suspension is not the same as permanent deletion.
        </PolicyParagraph>
        <PolicyBullets colors={colors} items={[
          'Request access to or correction of your account information.',
          'Request deletion of your account and associated personal information.',
          'Manage location and notification permissions through app or device settings.',
          'Contact us with questions or concerns about how information is handled.',
        ]} />
        <View style={styles.actionStack}>
          <NavyGradientPressable
            onPress={() => router.push('/settings' as any)}
            style={[styles.actionButton, glassControlStyle(colors, 'action')]}
            accessibilityRole="button"
            testID="privacy-open-account-settings"
          >
            <Feather name="settings" size={15} color={colors.actionForeground} />
            <Text style={[styles.actionText, { color: colors.actionForeground }]}>Open account settings</Text>
            <Feather name="arrow-right" size={15} color={colors.actionForeground} />
          </NavyGradientPressable>
          <Pressable
            onPress={() => openExternalLink(ACCOUNT_DELETION_URL, 'Account deletion')}
            style={[styles.secondaryAction, glassControlStyle(colors, 'selected')]}
            accessibilityRole="link"
            testID="privacy-account-deletion-link"
          >
            <Feather name="external-link" size={14} color={colors.selectionForeground} />
            <Text style={[styles.secondaryActionText, { color: colors.selectionForeground }]}>Open account-deletion page</Text>
          </Pressable>
        </View>
      </PrivacySection>

      <PrivacySection number="09" icon="bell" title="Notifications and third-party services" colors={colors}>
        <PolicyParagraph colors={colors}>
          Notifications may relate to account activity, listing updates, enquiries, visits, saved properties, security, and service changes. You can manage notification permissions through app or device settings.
        </PolicyParagraph>
        <PolicyParagraph colors={colors}>
          The app may use third-party services such as maps, address lookup, hosting, authentication, email, and push notifications. Those services may have their own privacy terms. Depending on the provider and hosting arrangement, information may be processed or stored outside Pakistan, with safeguards applied where required.
        </PolicyParagraph>
        <PolicyParagraph colors={colors}>
          OG Landmark is not responsible for the independent privacy practices of external websites or services. Review their policies when you use them.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="10" icon="users" title="Children’s privacy" colors={colors}>
        <PolicyParagraph colors={colors}>
          OG Landmark is a general real-estate platform and is not designed specifically for children. We do not knowingly seek personal information from children where collection is not permitted by applicable law. If we learn that information was collected inappropriately, we will take reasonable steps to address it.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="11" icon="refresh-cw" title="Updates to this policy" colors={colors}>
        <PolicyParagraph colors={colors}>
          We may update this policy when our services, technology, legal obligations, or operations change. The current version will be posted on our official website with a revised update date. Please review it periodically.
        </PolicyParagraph>
      </PrivacySection>

      <PrivacySection number="12" icon="mail" title="Contact OG Landmark" colors={colors}>
        <PolicyParagraph colors={colors}>
          For privacy questions, concerns, complaints, or requests, contact our support team. We aim to respond to legitimate privacy requests and explain how the relevant information is handled.
        </PolicyParagraph>
        <View style={styles.contactDetails}>
          <View style={[styles.contactRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.contactLabel, { color: colors.mutedForeground }]}>Brand</Text>
            <Text style={[styles.contactValue, { color: colors.foreground }]}>OG Landmark</Text>
          </View>
          <View style={[styles.contactRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.contactLabel, { color: colors.mutedForeground }]}>Operating company</Text>
            <Text style={[styles.contactValue, { color: colors.foreground }]}>OG Landmark Private Limited</Text>
          </View>
          <View style={[styles.contactRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.contactLabel, { color: colors.mutedForeground }]}>Google Play account holder</Text>
            <Text style={[styles.contactValue, { color: colors.foreground }]}>OG Exports Private Limited</Text>
          </View>
          <View style={[styles.contactRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.contactLabel, { color: colors.mutedForeground }]}>Country</Text>
            <Text style={[styles.contactValue, { color: colors.foreground }]}>Pakistan</Text>
          </View>
        </View>
        <Pressable
          onPress={() => openExternalLink(`mailto:${SUPPORT_EMAIL}?subject=Privacy%20Request`, 'Privacy support')}
          style={[styles.secondaryAction, glassControlStyle(colors, 'selected')]}
          accessibilityRole="link"
          testID="privacy-support-email"
        >
          <Feather name="mail" size={14} color={colors.selectionForeground} />
          <Text style={[styles.secondaryActionText, { color: colors.selectionForeground }]}>{SUPPORT_EMAIL}</Text>
        </Pressable>
        <Pressable
          onPress={() => openExternalLink(WEBSITE_URL, 'OG Landmark website')}
          style={[styles.secondaryAction, glassControlStyle(colors, 'selected')]}
          accessibilityRole="link"
          testID="privacy-official-website"
        >
          <Feather name="globe" size={14} color={colors.selectionForeground} />
          <Text style={[styles.secondaryActionText, { color: colors.selectionForeground }]}>Visit oglandmark.com</Text>
        </Pressable>
      </PrivacySection>

      <AnimatedReveal>
        <View style={styles.footer}>
          <BrandMark />
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Your Property. Your Opportunity.</Text>
          <Text style={[styles.footerSubText, { color: colors.mutedForeground }]}>
            Redefining Real Estate. Building Better Opportunities.
          </Text>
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
  hero: { borderRadius: 22, padding: 20, marginBottom: 14 },
  heroIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  heroTitle: { fontFamily: 'Inter_700Bold', fontSize: 21, letterSpacing: -0.35 },
  heroBody: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginTop: 7, opacity: 0.84 },
  heroMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 18, paddingTop: 11, borderTopWidth: 1 },
  heroMetaText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.1, opacity: 0.78 },
  card: { borderRadius: 18, padding: 16, marginBottom: 13, borderWidth: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 13 },
  cardIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  cardHeading: { flex: 1 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.3, marginBottom: 3 },
  cardTitle: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginBottom: 10 },
  bulletList: { gap: 8, marginVertical: 4 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  bulletText: { flex: 1, marginBottom: 0 },
  pointList: { gap: 8, marginTop: 4, marginBottom: 8 },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 13, padding: 11 },
  pointIcon: { width: 22, height: 22, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  pointCopy: { flex: 1 },
  pointTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  pointBody: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 2 },
  actionStack: { gap: 8, marginTop: 5 },
  actionButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: 13, paddingHorizontal: 12 },
  actionText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, flex: 1 },
  secondaryAction: { minHeight: 42, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, marginTop: 8 },
  secondaryActionText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  contactDetails: { marginBottom: 6 },
  contactRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 10, gap: 2 },
  contactLabel: { fontFamily: 'Inter_500Medium', fontSize: 10, letterSpacing: 0.3 },
  contactValue: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  footer: { alignItems: 'center', gap: 7, paddingTop: 13, paddingBottom: 10 },
  footerText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  footerSubText: { fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'center' },
});
