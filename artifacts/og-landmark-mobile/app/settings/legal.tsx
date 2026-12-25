import React from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { AnimatedReveal } from '@/components/AnimatedReveal';
import { useColors } from '@/hooks/useColors';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { glassControlStyle } from '@/components/glassControls';
import { BrandMark } from '@/components/BrandMark';

type Section = 'about' | 'legal' | 'security';

const TERMS_EFFECTIVE_DATE = 'September 6, 2026';

function BulletList({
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
          <Text style={[styles.body, { color: colors.mutedForeground }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function SectionCard({
  icon,
  eyebrow,
  title,
  children,
  colors,
}: {
  icon: keyof typeof Feather.glyphMap;
  eyebrow?: string;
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
          <View style={styles.cardHeaderCopy}>
            {eyebrow ? <Text style={[styles.eyebrow, { color: colors.mutedForeground }]}>{eyebrow}</Text> : null}
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>{title}</Text>
          </View>
        </View>
        {children}
      </View>
    </AnimatedReveal>
  );
}

function Paragraph({ children, colors }: { children: React.ReactNode; colors: ReturnType<typeof useColors> }) {
  return <Text style={[styles.body, { color: colors.mutedForeground }]}>{children}</Text>;
}

function LegalDocument({
  colors,
  router,
}: {
  colors: ReturnType<typeof useColors>;
  router: ReturnType<typeof useRouter>;
}) {
  return (
    <>
      <NavyGradientSurface style={[styles.updated, { backgroundColor: colors.selectionTint, borderColor: colors.selectionBorder }]}>
        <Feather name="calendar" size={13} color={colors.selectionForeground} />
        <Text style={[styles.updatedText, { color: colors.selectionForeground }]}>
          Effective {TERMS_EFFECTIVE_DATE}
        </Text>
      </NavyGradientSurface>

      <SectionCard icon="briefcase" eyebrow="01" title="Using OG Landmark" colors={colors}>
        <Paragraph colors={colors}>
          OG Landmark is a digital real-estate platform for discovering properties, publishing listings, connecting with Business Associates and developers, and arranging property visits. The platform supports buyers, sellers, Business Associates, developers, and administrators.
        </Paragraph>
        <Paragraph colors={colors}>
          Property information is provided by listing owners or authorised representatives. OG Landmark helps facilitate discovery and communication; it is not a party to a property sale, lease, payment, or transfer.
        </Paragraph>
      </SectionCard>

      <SectionCard icon="user-check" eyebrow="02" title="Account responsibilities" colors={colors}>
        <Paragraph colors={colors}>You agree to provide accurate information, keep your login details private, and use the platform lawfully and respectfully.</Paragraph>
        <BulletList colors={colors} items={[
          'Do not impersonate another person or create misleading accounts.',
          'Do not upload false, fraudulent, unlawful, or duplicate listings.',
          'Do not use the platform to harass, spam, scrape, or collect another person’s data.',
          'Tell OG Landmark promptly if you believe your account has been compromised.',
        ]} />
      </SectionCard>

      <SectionCard icon="check-square" eyebrow="03" title="Property and transaction guidance" colors={colors}>
        <Paragraph colors={colors}>
          Buyers should personally inspect a property and independently verify ownership, title, approvals, taxes, utilities, and other documents before making an offer or payment.
        </Paragraph>
        <Paragraph colors={colors}>
          Sellers and Business Associates are responsible for the accuracy of their listings and for responding professionally to enquiries. Never transfer money solely because information appears on the platform.
        </Paragraph>
      </SectionCard>

      <SectionCard icon="shield" eyebrow="04" title="Content, moderation, and availability" colors={colors}>
        <Paragraph colors={colors}>
          We may review, limit, suspend, or remove content and accounts that violate these terms, create risk for users, or conflict with applicable law. We work to keep the platform reliable, but some features may be unavailable during maintenance or due to factors outside our control.
        </Paragraph>
      </SectionCard>

      <SectionCard icon="book-open" eyebrow="05" title="Important limitation" colors={colors}>
        <Paragraph colors={colors}>
          OG Landmark does not provide legal, tax, valuation, lending, or investment advice. Please consult qualified professionals for decisions involving property documents, financing, taxes, or contracts. Use of the platform is subject to applicable laws of Pakistan.
        </Paragraph>
      </SectionCard>

      <SectionCard icon="lock" eyebrow="06" title="Separate Privacy Policy" colors={colors}>
        <Paragraph colors={colors}>
          Our Privacy Policy explains what information the platform handles, why it is used, when it may be shared, and how you can make privacy or deletion requests.
        </Paragraph>
        <Pressable
          accessibilityRole="link"
          testID="terms-open-privacy-policy"
          onPress={() => router.push('/settings/privacy' as any)}
          style={[styles.inlineAction, glassControlStyle(colors, 'selected')]}
        >
          <Feather name="shield" size={14} color={colors.selectionForeground} />
          <Text style={[styles.inlineActionText, { color: colors.selectionForeground }]}>Read the separate Privacy Policy</Text>
        </Pressable>
      </SectionCard>
    </>
  );
}

function AboutContent({ colors }: { colors: ReturnType<typeof useColors> }) {
  const coreValues: Array<{
    icon: keyof typeof Feather.glyphMap;
    title: string;
    body: string;
  }> = [
    { icon: 'eye', title: 'Trust & Transparency', body: 'Openness and clear information guide the way we connect people and property.' },
    { icon: 'briefcase', title: 'Professional Excellence', body: 'We aim to bring care, responsibility and professionalism to our services.' },
    { icon: 'zap', title: 'Innovation', body: 'Technology supports a more connected and accessible property experience.' },
    { icon: 'heart', title: 'Customer Commitment', body: 'People and their property goals stay at the heart of the platform.' },
    { icon: 'trending-up', title: 'Growth & Opportunity', body: 'Property can open doors to new possibilities for people and communities.' },
  ];

  return (
    <>
      <AnimatedReveal>
        <NavyGradientSurface style={[styles.aboutHero, { backgroundColor: colors.action }]}>
          <View style={[styles.aboutMark, { backgroundColor: colors.accent }]}>
            <Feather name="home" size={23} color={colors.accentForeground} />
          </View>
          <Text style={[styles.aboutHeroTitle, { color: colors.marketplaceSurface }]}>Your Property. Your Opportunity.</Text>
          <Text style={[styles.aboutHeroBody, { color: colors.marketplaceSurface, opacity: 0.82 }]}>OG Landmark Private Limited is a modern, technology-driven real-estate company connecting people with property opportunities.</Text>
          <View style={[styles.aboutMeta, { borderTopColor: colors.marketplaceDrawerHeroGlass }]}>
            <Text style={[styles.aboutMetaText, { color: colors.marketplaceSurface, opacity: 0.72 }]}>OG LANDMARK</Text>
            <Text style={[styles.aboutMetaText, { color: colors.marketplaceSurface, opacity: 0.72 }]}>DISCOVER · CONNECT · INVEST · GROW</Text>
          </View>
        </NavyGradientSurface>
      </AnimatedReveal>

      <SectionCard icon="home" eyebrow="ABOUT OG LANDMARK" title="A connected property platform" colors={colors}>
        <Paragraph colors={colors}>
          OG Landmark Private Limited is a comprehensive real-estate company committed to transforming how people discover, buy, sell, rent, and explore property opportunities.
        </Paragraph>
        <Paragraph colors={colors}>
          Our technology-driven platform connects buyers, sellers, landlords, tenants, property owners, developers, and Business Associates.
        </Paragraph>
        <Paragraph colors={colors}>
          “At OG Landmark, we believe real estate is more than buying and selling properties. It is about creating opportunities, building trust, and shaping the future.”
        </Paragraph>
      </SectionCard>

      <SectionCard icon="compass" eyebrow="OUR VISION" title="Better opportunities, built to last" colors={colors}>
        <Paragraph colors={colors}>
          To become a leading and trusted name in the real estate industry by creating a modern property ecosystem that connects people with better opportunities and contributes to sustainable real estate development.
        </Paragraph>
      </SectionCard>

      <SectionCard icon="target" eyebrow="OUR MISSION" title="Simplifying the property journey" colors={colors}>
        <Paragraph colors={colors}>
          To simplify real estate through technology, professional services, and customer-focused solutions while providing a reliable platform for property discovery, marketing, buying, selling, renting, and development.
        </Paragraph>
      </SectionCard>

      <SectionCard icon="briefcase" eyebrow="WHAT WE DO" title="Services across the property journey" colors={colors}>
        <BulletList colors={colors} items={[
          'Buy and sell: connect property buyers and sellers.',
          'Property rentals: help individuals and businesses find suitable rentals.',
          'Residential properties: houses, apartments, and residential developments.',
          'Commercial properties: offices, shops, plazas, and commercial spaces.',
          'Agricultural land: discover opportunities in agricultural property.',
          'Real-estate projects: explore developments, housing schemes, plots, apartments, and buildings.',
          'Property marketing: help owners and developers increase property and project visibility.',
        ]} />
      </SectionCard>

      <SectionCard icon="layers" eyebrow="PROPERTY CATEGORIES" title="Real estate across sectors" colors={colors}>
        <BulletList colors={colors} items={[
          'Residential houses',
          'Apartments',
          'Commercial properties',
          'Offices and shops',
          'Agricultural land',
          'Residential and commercial plots',
          'Real-estate development projects',
          'Housing schemes and societies',
          'Commercial buildings and plazas',
        ]} />
      </SectionCard>

      <SectionCard icon="star" eyebrow="CORE VALUES" title="Principles that guide our work" colors={colors}>
        <View style={styles.principleGrid}>
          {coreValues.map(({ icon, title, body }) => (
            <View key={title} style={[styles.principle, { backgroundColor: colors.secondary }]}>
              <Feather name={icon} size={15} color={colors.action} />
              <Text style={[styles.principleTitle, { color: colors.foreground }]}>{title}</Text>
              <Text style={[styles.principleBody, { color: colors.mutedForeground }]}>{body}</Text>
            </View>
          ))}
        </View>
      </SectionCard>

      <SectionCard icon="check-circle" eyebrow="WHY CHOOSE OG LANDMARK" title="One platform for more possibilities" colors={colors}>
        <BulletList colors={colors} items={[
          'A comprehensive real-estate platform.',
          'Multiple property categories under one roof.',
          'Dedicated solutions for buyers, sellers, and tenants.',
          'Opportunities for property owners and developers.',
          'Residential, commercial, agricultural, and development projects.',
          'A modern, convenient, and user-friendly property discovery experience.',
        ]} />
      </SectionCard>

      <SectionCard icon="heart" eyebrow="OUR COMMITMENT" title="Helping every property journey move forward" colors={colors}>
        <Paragraph colors={colors}>
          At OG Landmark Private Limited, our commitment is to make every property journey more convenient, informed, and accessible. We strive to create an environment where people can explore opportunities, connect with relevant parties, and take their next step in real estate with greater confidence.
        </Paragraph>
      </SectionCard>

      <SectionCard icon="info" eyebrow="BRAND IDENTITY" title="OG Landmark Private Limited" colors={colors}>
        <Paragraph colors={colors}>Primary tagline: “Your Property. Your Opportunity.”</Paragraph>
        <Paragraph colors={colors}>Redefining Real Estate. Building Better Opportunities.</Paragraph>
        <Paragraph colors={colors}>Discover. Connect. Invest. Grow.</Paragraph>
        <Paragraph colors={colors}>
          OG Landmark and OG Exports Private Limited are separate businesses with the same owner and office. OG Landmark focuses on real-estate discovery and property services.
        </Paragraph>
      </SectionCard>

      <NavyGradientSurface style={[styles.disclaimer, { backgroundColor: colors.selectionTint, borderColor: colors.border }]}>
        <Feather name="info" size={15} color={colors.selectionForeground} />
        <Text style={[styles.disclaimerText, { color: colors.selectionForeground }]}>
          OG Landmark is a platform for property discovery and communication. Always complete your own legal and financial due diligence before committing to a transaction.
        </Text>
      </NavyGradientSurface>
    </>
  );
}

function SecurityContent({ colors, router }: { colors: ReturnType<typeof useColors>; router: ReturnType<typeof useRouter> }) {
  return (
    <>
      <AnimatedReveal>
        <NavyGradientSurface style={[styles.securityHero, { backgroundColor: colors.action }]}>
          <View style={[styles.securityIcon, { backgroundColor: colors.accent }]}>
            <Feather name="shield" size={24} color={colors.accentForeground} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.securityTitle, { color: colors.marketplaceSurface }]}>Your account, protected</Text>
            <Text style={[styles.securityBody, { color: colors.marketplaceSurface, opacity: 0.82 }]}>Practical controls and clear guidance for your OG Landmark account.</Text>
          </View>
        </NavyGradientSurface>
      </AnimatedReveal>

      <SectionCard icon="lock" eyebrow="OUR APPROACH" title="Security built into the experience" colors={colors}>
        <BulletList colors={colors} items={[
          'Secure connections help protect information in transit.',
          'Passwords are stored using one-way cryptographic protection.',
          'Account sessions use access controls and can be ended by signing out.',
          'Sensitive administrative access includes additional verification.',
          'Abuse and suspicious activity may be reviewed to protect the community.',
        ]} />
      </SectionCard>

      <SectionCard icon="key" eyebrow="YOUR ACCOUNT" title="Keep your access secure" colors={colors}>
        <BulletList colors={colors} items={[
          'Use a strong, unique password and never share it or an OTP.',
          'Sign out on devices you no longer use.',
          'Only upload documents and contact details needed for your property journey.',
          'Contact support immediately if you see activity you do not recognise.',
        ]} />
        <Pressable onPress={() => router.push('/settings/account' as any)} style={[styles.inlineAction, glassControlStyle(colors, 'selected')]}>
          <Feather name="settings" size={14} color={colors.selectionForeground} />
          <Text style={[styles.inlineActionText, { color: colors.selectionForeground }]}>Manage account settings</Text>
        </Pressable>
      </SectionCard>

      <SectionCard icon="sliders" eyebrow="YOUR CHOICES" title="Control your data and permissions" colors={colors}>
        <Paragraph colors={colors}>
          You choose whether to use optional location features and whether to allow notifications. You can update your profile, review saved content, remove local history, or request account deletion from the relevant account controls.
        </Paragraph>
        <View style={styles.controlRows}>
          {[
            ['bell', 'Notifications', 'Manage alerts from Profile settings.'],
            ['map-pin', 'Location', 'GPS is used only when you tap Use My Location; manual pin options remain available.'],
            ['trash-2', 'Account deletion', 'Request permanent removal through account controls.'],
          ].map(([icon, title, body]) => (
            <View key={title} style={[styles.controlRow, { borderTopColor: colors.border }]}>
              <Feather name={icon as keyof typeof Feather.glyphMap} size={16} color={colors.action} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.controlTitle, { color: colors.foreground }]}>{title}</Text>
                <Text style={[styles.controlBody, { color: colors.mutedForeground }]}>{body}</Text>
              </View>
            </View>
          ))}
        </View>
      </SectionCard>

      <View style={[styles.contactCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
        <Feather name="help-circle" size={18} color={colors.action} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.contactTitle, { color: colors.foreground }]}>Need help with privacy or security?</Text>
          <Text style={[styles.contactBody, { color: colors.mutedForeground }]}>Our support team can help with account access and data requests.</Text>
        </View>
        <Pressable onPress={() => Linking.openURL('mailto:support@oglandmark.com')} hitSlop={8} style={glassControlStyle(colors, 'secondary')}>
          <Feather name="arrow-up-right" size={17} color={colors.action} />
        </Pressable>
      </View>
    </>
  );
}

export default function LegalScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ section?: string }>();
  const section: Section = params.section === 'security' || params.section === 'legal' ? params.section : 'about';
  const topPad = insets.top + (Platform.OS === 'web' ? 67 : 0);
  const title = section === 'about' ? 'About OG Landmark' : section === 'security' ? 'Privacy & Security' : 'Terms & Conditions';
  const subtitle = section === 'about'
    ? 'Our platform, purpose, and principles'
    : section === 'security'
      ? 'Clear guidance for your account and data'
      : 'Terms for using the OG Landmark platform';

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.marketplaceCanvas }]}
      contentContainerStyle={{ paddingTop: topPad + 12, paddingBottom: insets.bottom + 34, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <AnimatedReveal>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, glassControlStyle(colors, 'secondary')]} hitSlop={8}>
            <Feather name="arrow-left" size={18} color={colors.foreground} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerEyebrow, { color: colors.mutedForeground }]}>OG LANDMARK</Text>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>{title}</Text>
            <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>
          </View>
          <View style={[styles.headerMark, { backgroundColor: colors.accent }]}>
            <Feather name={section === 'about' ? 'info' : section === 'security' ? 'shield' : 'file-text'} size={17} color={colors.accentForeground} />
          </View>
        </View>
      </AnimatedReveal>

      {section === 'about' ? <AboutContent colors={colors} /> : null}
      {section === 'security' ? <SecurityContent colors={colors} router={router} /> : null}
      {section === 'legal' ? <LegalDocument colors={colors} router={router} /> : null}

      <View style={styles.footer}>
        <BrandMark />
        <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Clearer property decisions.</Text>
        <Text style={[styles.footerMeta, { color: colors.mutedForeground }]}>© 2026 OG Landmark</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 20 },
  backButton: { width: 40, height: 40, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.6, marginBottom: 3 },
  headerTitle: { fontFamily: 'Inter_700Bold', fontSize: 24, letterSpacing: -0.5 },
  headerSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17, marginTop: 4 },
  headerMark: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  aboutHero: { borderRadius: 22, padding: 20, marginBottom: 14 },
  aboutMark: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 17 },
  aboutHeroTitle: { fontFamily: 'Inter_700Bold', fontSize: 22, letterSpacing: -0.3 },
  aboutHeroBody: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginTop: 7, maxWidth: 300 },
  aboutMeta: { flexDirection: 'row', gap: 18, marginTop: 24, paddingTop: 12, borderTopWidth: 1 },
  aboutMetaText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.2 },
  card: { borderRadius: 18, padding: 16, marginBottom: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 13 },
  cardIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  cardHeaderCopy: { flex: 1 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.3, marginBottom: 3 },
  cardTitle: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginBottom: 11 },
  bulletList: { gap: 9, marginTop: 2, marginBottom: 2 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  updated: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 11, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 14 },
  updatedText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  inlineAction: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, borderRadius: 11, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, marginTop: 2 },
  inlineActionText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  principleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  principle: { width: '48%', borderRadius: 12, padding: 11, minHeight: 94 },
  principleTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginTop: 8 },
  principleBody: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 3 },
  disclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, borderRadius: 15, padding: 13, marginBottom: 5 },
  disclaimerText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 17 },
  securityHero: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, padding: 17, marginBottom: 14 },
  securityIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  securityTitle: { fontFamily: 'Inter_700Bold', fontSize: 17 },
  securityBody: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17, marginTop: 4 },
  controlRows: { marginTop: 3 },
  controlRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderTopWidth: 1, paddingVertical: 11 },
  controlTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  controlBody: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 2 },
  contactCard: { flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 16, padding: 14, marginBottom: 14 },
  contactTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  contactBody: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 3 },
  footer: { alignItems: 'center', gap: 6, paddingTop: 14, paddingBottom: 10 },
  footerText: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  footerMeta: { fontFamily: 'Inter_400Regular', fontSize: 9 },
});