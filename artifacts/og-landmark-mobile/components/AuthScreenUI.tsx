import React, { type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import Svg, { Circle, Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { BrandMark } from '@/components/BrandMark';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useLanguage } from '@/context/LanguageContext';
import { useColors } from '@/hooks/useColors';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { glassControlStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

const AUTH_SHEET_TOP = 264;

export function AuthScreenFrame({
  children,
  topInset,
  bottomInset,
  contentGap = 9,
  heroTitle,
  heroSubtitle,
  sheetTop = AUTH_SHEET_TOP,
}: {
  children: ReactNode;
  topInset: number;
  bottomInset: number;
  contentGap?: number;
  heroTitle?: string;
  heroSubtitle?: string;
  sheetTop?: number;
}) {
  const colors = useColors();
  const { tr, isRTL } = useLanguage();
  const { width, height } = useWindowDimensions();
  const brandTop = Math.max(topInset, 44);

  return (
    <View style={[styles.root, { backgroundColor: colors.marketplaceCanvas }]}>
      <LinearGradient
        colors={[colors.marketplaceBlue, colors.splashGradientMid, colors.splashGradientBottom]}
        locations={[0, 0.48, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[styles.hero, { height: sheetTop + 36 }]}
      />
      <Svg width={width} height={sheetTop + 36} style={[styles.heroDetails, { pointerEvents: 'none' }]}>
        <Circle cx={width * 0.82} cy={120} r={124} fill={colors.marketplaceGold} fillOpacity={0.16} />
        <Circle cx={width * 0.82} cy={120} r={124} fill="none" stroke={colors.marketplaceGold} strokeOpacity={0.26} />
        <Path
          d={`M0 ${sheetTop - 14}V${sheetTop - 78}h${width * 0.12}v-46h${width * 0.14}v70h${width * 0.12}v-104h${width * 0.18}v80h${width * 0.11}v-54h${width * 0.16}v60h${width * 0.11}v-96h${width * 0.16}v${sheetTop - 2}H0Z`}
          fill="none"
          stroke={colors.splashWhite}
          strokeOpacity={0.16}
          strokeWidth={1.5}
        />
        <Path
          d={`M${width * 0.49} ${sheetTop - 20}v-70l${width * 0.1} -52l${width * 0.1} 52v70`}
          fill="none"
          stroke={colors.splashWhite}
          strokeOpacity={0.2}
          strokeWidth={2}
        />
        <Circle cx={width * 0.13} cy={92} r={1.5} fill={colors.splashWhite} />
        <Circle cx={width * 0.36} cy={136} r={1.2} fill={colors.marketplaceGold} />
        <Circle cx={width * 0.91} cy={86} r={1.3} fill={colors.splashWhite} />
      </Svg>
      <View style={[styles.brand, { top: brandTop }]}>
        <BrandMark inverse animateOnWeb />
      </View>
      {heroTitle ? (
        <View style={[styles.heroCopy, { top: Math.max(brandTop + 66, 145) }]}>
          <Text style={styles.heroTitle}>{heroTitle}</Text>
          {heroSubtitle ? <Text style={styles.heroSubtitle}>{heroSubtitle}</Text> : null}
        </View>
      ) : null}
      <KeyboardAwareScrollViewCompat
        style={styles.keyboardFrame}
        bottomOffset={Platform.OS === 'android' ? 32 : 24}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.scrollContent, { paddingTop: sheetTop }]}>
          <View
            style={[
              styles.sheet,
              {
                minHeight: Math.max(height - sheetTop, 520),
                paddingBottom: Math.max(bottomInset, Platform.OS === 'android' ? 24 : 16) + 24,
                backgroundColor: colors.marketplaceSurface,
              },
            ]}
          >
            <Pressable
              onPress={() => router.replace('/(tabs)')}
              accessibilityRole="button"
              accessibilityLabel={tr('backToHome')}
              testID="auth-back-home"
              hitSlop={8}
              style={({ pressed }) => [
                styles.backArrowButton,
                pressed && { opacity: 0.72 },
              ]}
            >
              <Feather name={isRTL ? 'arrow-right' : 'arrow-left'} size={18} color={colors.marketplaceNavy} />
            </Pressable>
            <View style={[styles.content, { gap: contentGap }]}>
              {children}
            </View>
          </View>
        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

export function AuthPrimaryButton({
  label,
  accessibilityLabel,
  loading,
  onPress,
  variant = 'gold',
}: {
  label: string;
  accessibilityLabel: string;
  loading: boolean;
  onPress: () => void;
  variant?: 'gold' | 'navy';
}) {
  const colors = useColors();
  const isNavy = variant === 'navy';
  const buttonForeground = isNavy ? colors.primaryForeground : colors.primaryActionForeground;
  return (
    <NavyGradientPressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.primaryButton,
        glassControlStyle(colors, isNavy ? 'action' : 'gold'),
        { backgroundColor: 'transparent', borderWidth: 1, borderColor: isNavy ? colors.actionDeep : colors.primaryAction },
        pressed && !loading && { opacity: 0.9 },
      ]}
    >
        <NavyGradientSurface style={[styles.primaryButtonFill, { backgroundColor: colors.actionGlass }]}>
        {loading ? (
          <ActivityIndicator color={buttonForeground} />
        ) : (
          <>
            <Text style={[styles.primaryButtonText, { color: buttonForeground }]}>{label}</Text>
            <Feather name="arrow-right" size={20} color={buttonForeground} />
          </>
        )}
      </NavyGradientSurface>
    </NavyGradientPressable>
  );
}

type SocialProvider = 'Google' | 'Apple' | 'Facebook';

export function AuthSocialButtons({ disabled }: { disabled: boolean }) {
  const colors = useColors();
  const { tr } = useLanguage();
  const [comingSoonProvider, setComingSoonProvider] = useState<SocialProvider | null>(null);
  const closeComingSoon = () => setComingSoonProvider(null);

  return (
    <>
      <View style={styles.socialRow}>
        <Pressable
          onPress={() => setComingSoonProvider('Google')}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          style={[styles.socialButton, glassControlStyle(colors, 'secondary')]}
        >
          <FontAwesome5 name="google" size={16} color={colors.marketplaceNavy} />
          <Text style={[styles.socialLabel, { color: colors.marketplaceNavy }]}>Google</Text>
        </Pressable>
        <Pressable
          onPress={() => setComingSoonProvider('Apple')}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Continue with Apple"
          style={[styles.socialButton, glassControlStyle(colors, 'secondary')]}
        >
          <FontAwesome5 name="apple" size={18} color={colors.marketplaceNavy} />
          <Text style={[styles.socialLabel, { color: colors.marketplaceNavy }]}>Apple</Text>
        </Pressable>
        <Pressable
          onPress={() => setComingSoonProvider('Facebook')}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Continue with Facebook"
          style={[styles.socialButton, glassControlStyle(colors, 'secondary')]}
        >
          <FontAwesome5 name="facebook" size={16} color={colors.marketplaceNavy} />
          <Text style={[styles.socialLabel, { color: colors.marketplaceNavy }]}>Facebook</Text>
        </Pressable>
      </View>

      <Modal
        visible={comingSoonProvider !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeComingSoon}
      >
        <View style={[styles.socialModalBackdrop, { backgroundColor: popupScrimColor(colors) }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeComingSoon}
            accessibilityRole="button"
            accessibilityLabel={tr('continueBtn')}
          />
          <PopupGlassSurface
            accessibilityViewIsModal
            colors={colors}
            style={styles.socialModalCard}
            radius={24}
          >
            <View style={[styles.socialModalIcon, { backgroundColor: `${colors.splashGold}1A`, borderColor: `${colors.splashGold}55` }]}>
              <Feather name="clock" size={23} color={colors.splashGold} />
            </View>
            <Text style={[styles.socialModalTitle, { color: colors.foreground }]}>{tr('statusComingSoon')}</Text>
            <Text style={[styles.socialModalMessage, { color: colors.authMuted }]}>
              {tr('authSocialComingSoon').replace('{provider}', comingSoonProvider ?? '')}
            </Text>
            <NavyGradientPressable
              onPress={closeComingSoon}
              accessibilityRole="button"
              style={[styles.socialModalClose, glassControlStyle(colors, 'action')]}
            >
              <Text style={[styles.socialModalCloseText, { color: colors.actionForeground }]}>{tr('continueBtn')}</Text>
            </NavyGradientPressable>
          </PopupGlassSurface>
        </View>
      </Modal>
    </>
  );
}

export function AuthDivider({ label }: { label: string }) {
  const colors = useColors();
  return (
    <View style={styles.dividerRow}>
      <View style={[styles.dividerLine, { backgroundColor: colors.authBorder }]} />
      <Text style={[styles.dividerText, { color: colors.authMuted }]}>{label}</Text>
      <View style={[styles.dividerLine, { backgroundColor: colors.authBorder }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hero: { position: 'absolute', top: 0, left: 0, right: 0 },
  heroDetails: { position: 'absolute', top: 0, left: 0 },
  brand: { position: 'absolute', left: 24, alignItems: 'flex-start' },
  heroCopy: { position: 'absolute', left: 28, right: 28, zIndex: 2 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 29, lineHeight: 34, letterSpacing: -0.5 },
  heroSubtitle: { color: '#FFFFFFD6', fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, marginTop: 7, maxWidth: 285 },
  backArrowButton: {
    position: 'absolute',
    top: 10,
    left: 24,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyboardFrame: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  sheet: {
    flexGrow: 1,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingTop: 48,
    paddingHorizontal: 24,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    alignSelf: 'center',
    gap: 9,
  },
  primaryButton: {
    height: 56,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    marginTop: 2,
    marginBottom: 4,
  },
  primaryButtonFill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  primaryButtonText: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontFamily: 'Inter_400Regular', fontSize: 12, letterSpacing: 0.3 },
  socialRow: { flexDirection: 'row', gap: 12 },
  socialButton: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  socialLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  socialModalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  socialModalCard: { width: '100%', maxWidth: 360, alignItems: 'center', borderRadius: 24, padding: 24, gap: 12, elevation: 8 },
  socialModalIcon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 18 },
  socialModalTitle: { fontFamily: 'Inter_700Bold', fontSize: 19, textAlign: 'center' },
  socialModalMessage: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  socialModalClose: { width: '100%', minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14, marginTop: 4 },
  socialModalCloseText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
