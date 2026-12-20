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
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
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
  sheetPaddingTop = 24,
  showBrand = true,
  showHeroBackButton = false,
  heroIcon,
  heroIconTop,
  heroCopyTop,
  heroArt = 'none',
  bottomOffset,
  onBack,
}: {
  children: ReactNode;
  topInset: number;
  bottomInset: number;
  contentGap?: number;
  heroTitle?: string;
  heroSubtitle?: string;
  sheetTop?: number;
  sheetPaddingTop?: number;
  showBrand?: boolean;
  showHeroBackButton?: boolean;
  heroIcon?: 'key' | 'mail';
  heroIconTop?: number;
  heroCopyTop?: number;
  heroArt?: 'none' | 'landscape';
  bottomOffset?: number;
  onBack?: () => void;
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
        <Defs>
          <RadialGradient id="auth-gold-glow" cx="82%" cy="14%" r="48%">
            <Stop offset="0" stopColor={colors.marketplaceGold} stopOpacity="0.38" />
            <Stop offset="1" stopColor={colors.marketplaceGold} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={width * 0.82} cy={112} r={170} fill="url(#auth-gold-glow)" />
        {heroArt === 'landscape' && (
          <>
            <Path
              d={`M${width * 0.57} ${sheetTop - 76} C${width * 0.72} ${sheetTop - 126}, ${width * 0.86} ${sheetTop - 126}, ${width} ${sheetTop - 80} L${width} ${sheetTop + 2} L${width * 0.57} ${sheetTop + 2}Z`}
              fill={colors.splashWhite}
              fillOpacity={0.11}
            />
            <Path
              d={`M${width * 0.58} ${sheetTop - 76} C${width * 0.73} ${sheetTop - 126}, ${width * 0.87} ${sheetTop - 126}, ${width * 0.99} ${sheetTop - 82}`}
              fill="none"
              stroke={colors.marketplaceGold}
              strokeWidth={2}
            />
            <Path
              d={`M${width * 0.57} ${sheetTop - 20} C${width * 0.71} ${sheetTop - 60}, ${width * 0.88} ${sheetTop - 60}, ${width} ${sheetTop - 18} L${width} ${sheetTop + 2} L${width * 0.57} ${sheetTop + 2}Z`}
              fill={colors.splashWhite}
              fillOpacity={0.16}
            />
            <Path
              d={`M${width * 0.59} ${sheetTop - 20} C${width * 0.73} ${sheetTop - 60}, ${width * 0.88} ${sheetTop - 60}, ${width * 0.99} ${sheetTop - 18}`}
              fill="none"
              stroke={colors.marketplaceGold}
              strokeWidth={2}
            />
          </>
        )}
      </Svg>
      {showBrand && (
        <View style={[styles.brand, { top: brandTop }]}>
          <BrandMark inverse animateOnWeb />
        </View>
      )}
      {showHeroBackButton && (
        <Pressable
          onPress={onBack ?? (() => router.back())}
          accessibilityRole="button"
          accessibilityLabel={tr('backToHome')}
          hitSlop={8}
          style={({ pressed }) => [
            styles.heroBackButton,
            { top: Math.max(topInset, 20), borderColor: colors.marketplaceBorder, backgroundColor: colors.marketplaceHeroMid },
            pressed && { opacity: 0.75 },
          ]}
        >
          <Feather name={isRTL ? 'arrow-right' : 'arrow-left'} size={19} color={colors.splashWhite} />
        </Pressable>
      )}
      {heroIcon && (
        <View
          style={[
            styles.heroIconTile,
            {
              top: heroIconTop ?? Math.max(topInset + 66, 112),
              borderColor: `${colors.splashWhite}55`,
              backgroundColor: `${colors.splashWhite}12`,
            },
          ]}
        >
          <Feather
            name={heroIcon}
            size={heroIcon === 'key' ? 38 : 34}
            color={colors.marketplaceGold}
          />
        </View>
      )}
      {heroTitle ? (
        <View style={[styles.heroCopy, { top: heroCopyTop ?? Math.max(brandTop + 66, 145) }]}>
          <Text style={styles.heroTitle}>{heroTitle}</Text>
          {heroSubtitle ? <Text style={styles.heroSubtitle}>{heroSubtitle}</Text> : null}
        </View>
      ) : null}
      <KeyboardAwareScrollViewCompat
        style={styles.keyboardFrame}
        bottomOffset={bottomOffset ?? (Platform.OS === 'android' ? 32 : 24)}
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
                  paddingTop: sheetPaddingTop,
                backgroundColor: colors.marketplaceSurface,
              },
            ]}
          >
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
  showArrow = false,
}: {
  label: string;
  accessibilityLabel: string;
  loading: boolean;
  onPress: () => void;
  variant?: 'gold' | 'navy';
  showArrow?: boolean;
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
        glassControlStyle(colors, 'action'),
        {
          backgroundColor: colors.actionGlass,
          borderColor: isNavy ? colors.actionDeep : colors.primaryAction,
        },
        pressed && !loading && { opacity: 0.9 },
      ]}
    >
      <View style={styles.primaryButtonFill}>
        <LinearGradient
          colors={[colors.marketplaceBlue, colors.splashGradientMid, colors.splashGradientBottom]}
          locations={[0, 0.48, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <NavyGradientSurface
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.actionGlass, borderRadius: 18 },
          ]}
        />
        {loading ? (
          <ActivityIndicator color={buttonForeground} />
        ) : (
          <>
            <Text style={[styles.primaryButtonText, { color: buttonForeground }]}>{label}</Text>
            {showArrow && <Feather name="arrow-right" size={20} color={buttonForeground} />}
          </>
        )}
      </View>
    </NavyGradientPressable>
  );
}

type SocialProvider = 'Google' | 'Apple' | 'Facebook';

export function AuthSocialButtons({
  disabled,
  providers = ['Google', 'Apple', 'Facebook'],
}: {
  disabled: boolean;
  providers?: SocialProvider[];
}) {
  const colors = useColors();
  const { tr } = useLanguage();
  const [comingSoonProvider, setComingSoonProvider] = useState<SocialProvider | null>(null);
  const closeComingSoon = () => setComingSoonProvider(null);

  return (
    <>
      <View style={styles.socialRow}>
        {providers.map((provider) => (
          <Pressable
            key={provider}
            onPress={() => setComingSoonProvider(provider)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`Continue with ${provider}`}
            style={[styles.socialButton, glassControlStyle(colors, 'secondary')]}
          >
            <View
              style={[
                styles.socialIconCircle,
                { backgroundColor: colors.marketplaceBlue },
              ]}
            >
              <FontAwesome5
                name={provider.toLowerCase()}
                size={provider === 'Apple' ? 15 : 13}
                color={colors.marketplaceSurface}
              />
            </View>
            <Text style={[styles.socialLabel, { color: colors.marketplaceNavy }]}>{provider}</Text>
          </Pressable>
        ))}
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
  heroBackButton: {
    position: 'absolute',
    left: 28,
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  heroIconTile: {
    position: 'absolute',
    left: 28,
    width: 86,
    height: 86,
    borderWidth: 1,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#001F3F',
    shadowOpacity: 0.15,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  heroCopy: { position: 'absolute', left: 28, right: 28, zIndex: 2 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 29, lineHeight: 34, letterSpacing: -0.5 },
  heroSubtitle: { color: '#FFFFFFD6', fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, marginTop: 7, maxWidth: 285 },
  keyboardFrame: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  sheet: {
    flexGrow: 1,
    borderTopLeftRadius: 38,
    borderTopRightRadius: 38,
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
    shadowColor: '#001F3F',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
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
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  socialIconCircle: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  socialLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  socialModalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  socialModalCard: { width: '100%', maxWidth: 360, alignItems: 'center', borderRadius: 24, padding: 24, gap: 12, elevation: 8 },
  socialModalIcon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 18 },
  socialModalTitle: { fontFamily: 'Inter_700Bold', fontSize: 19, textAlign: 'center' },
  socialModalMessage: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  socialModalClose: { width: '100%', minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14, marginTop: 4 },
  socialModalCloseText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
