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
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as AuthSession from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { BrandMark } from '@/components/BrandMark';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useColors } from '@/hooks/useColors';
import { startAppleOAuth, startGoogleOAuth, type SocialAuthPayload } from '@/lib/api';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { glassControlStyle, primaryCtaShadowStyle } from '@/components/glassControls';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

const AUTH_SHEET_TOP = 264;
WebBrowser.maybeCompleteAuthSession();

export function AuthScreenFrame({
  children,
  topInset,
  bottomInset,
  contentGap = 9,
  heroTitle,
  heroSubtitle,
  sheetTop = AUTH_SHEET_TOP,
  sheetRadius = 38,
  sheetPaddingTop = 24,
  brandTop: brandTopOverride,
  showBrand = true,
  showHeroBackButton = false,
  heroIcon,
  heroIconTop,
  heroCopyTop,
  heroSubtitleWidth = 285,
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
  sheetRadius?: number;
  sheetPaddingTop?: number;
  brandTop?: number;
  showBrand?: boolean;
  showHeroBackButton?: boolean;
  heroIcon?: 'key' | 'mail';
  heroIconTop?: number;
  heroCopyTop?: number;
  heroSubtitleWidth?: number;
  heroArt?: 'none' | 'landscape';
  bottomOffset?: number;
  onBack?: () => void;
}) {
  const colors = useColors();
  const { tr, isRTL } = useLanguage();
  const { width, height } = useWindowDimensions();
  const isLandscapeHero = heroArt === 'landscape';
  const brandTop = brandTopOverride ?? Math.max(topInset + (isLandscapeHero ? 7 : 0), 44);
  const glowCenterX = width * 0.84;
  const glowCenterY = 58;
  const glowRadius = 140;
  const heroGradientColors: [string, string, ...string[]] = isLandscapeHero
    ? [colors.authHeroTop, colors.authHeroUpper, colors.authHeroLower, colors.authHeroBottom]
    : [colors.marketplaceBlue, colors.splashGradientMid, colors.splashGradientBottom];

  return (
    <View style={[styles.root, { backgroundColor: colors.marketplaceCanvas }]}>
      <LinearGradient
        colors={heroGradientColors}
        locations={isLandscapeHero ? [0, 0.24, 0.68, 1] : [0, 0.48, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[styles.hero, { height: sheetTop + 36 }]}
      />
      <Svg width={width} height={sheetTop + 36} style={[styles.heroDetails, { pointerEvents: 'none' }]}>
        <Defs>
          <RadialGradient
            id="auth-gold-glow"
            gradientUnits="userSpaceOnUse"
            cx={glowCenterX}
            cy={glowCenterY}
            r={glowRadius}
          >
            <Stop offset="0" stopColor={colors.marketplaceGold} stopOpacity={isLandscapeHero ? 0.34 : 0.38} />
            <Stop
              offset="0.48"
              stopColor={colors.marketplaceGold}
              stopOpacity={isLandscapeHero ? 0.13 : 0}
            />
            <Stop offset="1" stopColor={colors.marketplaceGold} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={glowCenterX} cy={glowCenterY} r={glowRadius} fill="url(#auth-gold-glow)" />
        {heroArt === 'landscape' && (
          <>
            <Path
              d={`M${width * 0.62} ${sheetTop - 154} C${width * 0.73} ${sheetTop - 190}, ${width * 0.88} ${sheetTop - 188}, ${width} ${sheetTop - 150} L${width} ${sheetTop - 94} C${width * 0.85} ${sheetTop - 117}, ${width * 0.72} ${sheetTop - 112}, ${width * 0.62} ${sheetTop - 154}Z`}
              fill={colors.splashWhite}
              fillOpacity={0.08}
            />
            <Path
              d={`M${width * 0.58} ${sheetTop - 151} C${width * 0.70} ${sheetTop - 190}, ${width * 0.87} ${sheetTop - 192}, ${width * 0.99} ${sheetTop - 154}`}
              fill="none"
              stroke={colors.marketplaceGold}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
            <Path
              d={`M${width * 0.64} ${sheetTop - 117} C${width * 0.73} ${sheetTop - 148}, ${width * 0.87} ${sheetTop - 150}, ${width} ${sheetTop - 119} L${width} ${sheetTop - 69} C${width * 0.87} ${sheetTop - 90}, ${width * 0.73} ${sheetTop - 82}, ${width * 0.64} ${sheetTop - 117}Z`}
              fill={colors.splashWhite}
              fillOpacity={0.13}
            />
            <Path
              d={`M${width * 0.61} ${sheetTop - 116} C${width * 0.71} ${sheetTop - 147}, ${width * 0.87} ${sheetTop - 153}, ${width * 0.99} ${sheetTop - 121}`}
              fill="none"
              stroke={colors.marketplaceGold}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
            <Path
              d={`M${width * 0.66} ${sheetTop - 78} C${width * 0.76} ${sheetTop - 101}, ${width * 0.88} ${sheetTop - 102}, ${width} ${sheetTop - 79} L${width} ${sheetTop - 37} C${width * 0.87} ${sheetTop - 53}, ${width * 0.76} ${sheetTop - 49}, ${width * 0.66} ${sheetTop - 78}Z`}
              fill={colors.splashWhite}
              fillOpacity={0.16}
            />
            <Path
              d={`M${width * 0.63} ${sheetTop - 77} C${width * 0.74} ${sheetTop - 103}, ${width * 0.89} ${sheetTop - 105}, ${width * 0.99} ${sheetTop - 82}`}
              fill="none"
              stroke={colors.marketplaceGold}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
          </>
        )}
      </Svg>
      {showBrand && (
        <View style={[styles.brand, { top: brandTop, left: isLandscapeHero ? 28 : 24 }]}>
          <BrandMark
            inverse
            animateOnWeb
            markSize={isLandscapeHero ? 34 : undefined}
            wordmarkWidth={isLandscapeHero ? 149 : undefined}
            wordmarkHeight={isLandscapeHero ? 17 : undefined}
            gap={isLandscapeHero ? 5 : undefined}
          />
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
              shadowColor: colors.marketplaceNavy,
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
          <Text style={[styles.heroTitle, { color: colors.marketplaceSurface }]}>{heroTitle}</Text>
          {heroSubtitle ? (
            <Text style={[styles.heroSubtitle, { color: colors.authHeroSubtitle, maxWidth: heroSubtitleWidth }]}>
              {heroSubtitle}
            </Text>
          ) : null}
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
                borderTopLeftRadius: sheetRadius,
                borderTopRightRadius: sheetRadius,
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
  gradient = 'reference',
  buttonHeight = 58,
  showArrow = false,
}: {
  label: string;
  accessibilityLabel: string;
  loading: boolean;
  onPress: () => void;
  variant?: 'gold' | 'navy';
  gradient?: 'default' | 'reference';
  buttonHeight?: number;
  showArrow?: boolean;
}) {
  const colors = useColors();
  const isNavy = variant === 'navy';
  const gradientColors: [string, string, string] = gradient === 'reference'
    ? [colors.authActionStart, colors.authActionMid, colors.authActionEnd]
    : [colors.marketplaceBlue, colors.splashGradientMid, colors.splashGradientBottom];
  const overlayColor = gradient === 'reference' ? colors.actionGlassSoft : colors.actionGlass;
  const buttonForeground = isNavy ? colors.primaryForeground : colors.primaryActionForeground;
  return (
    <View
      style={[
        styles.primaryButtonShadow,
        { height: buttonHeight },
        primaryCtaShadowStyle(colors),
        Platform.OS === 'web'
          ? { boxShadow: `0px 4px 10px ${colors.marketplaceNavy}33` }
          : null,
      ]}
    >
      <NavyGradientPressable
        onPress={onPress}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.primaryButton,
          { height: buttonHeight },
          glassControlStyle(colors, 'action'),
          {
            backgroundColor: colors.actionGlass,
            borderColor: isNavy ? colors.actionDeep : colors.primaryAction,
            shadowOpacity: 0,
            shadowRadius: 0,
            shadowOffset: { width: 0, height: 0 },
            elevation: 0,
          },
          pressed && !loading && { opacity: 0.9 },
        ]}
      >
        <View style={styles.primaryButtonFill}>
          <LinearGradient
            colors={gradientColors}
            locations={[0, 0.48, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <NavyGradientSurface
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: overlayColor, borderRadius: 18 },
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
    </View>
  );
}

type SocialProvider = 'Google' | 'Apple';
const UNCONFIGURED_GOOGLE_CLIENT_ID = 'unconfigured';

export function AuthSocialButtons({
  disabled,
  providers = ['Google', 'Apple'],
  onAuthenticated,
}: {
  disabled: boolean;
  onAuthenticated: () => void;
  providers?: SocialProvider[];
}) {
  const colors = useColors();
  const { tr } = useLanguage();
  const { loginSocial } = useAuth();
  const isExpoGoPreview = Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    && Constants.appOwnership === 'expo';
  const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined;
  const googleAndroidClientId =
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID_app?.trim()
    || process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim()
    || undefined;
  const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || undefined;
  const [googleRequest, , promptGoogleAsync] = Google.useIdTokenAuthRequest(
    {
      // Keep an unconfigured preview renderable; the button handler still blocks
      // sign-in until the real platform client ID is supplied.
      iosClientId: googleIosClientId || UNCONFIGURED_GOOGLE_CLIENT_ID,
      androidClientId: googleAndroidClientId || UNCONFIGURED_GOOGLE_CLIENT_ID,
      webClientId: googleWebClientId || UNCONFIGURED_GOOGLE_CLIENT_ID,
      scopes: ['openid', 'profile', 'email'],
      selectAccount: true,
    },
    { scheme: 'og-land-mobile', path: 'oauthredirect' },
  );
  const [busyProvider, setBusyProvider] = useState<'google' | 'apple' | null>(null);
  const [socialError, setSocialError] = useState('');
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [pendingSocialPayload, setPendingSocialPayload] = useState<SocialAuthPayload | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileTermsAccepted, setProfileTermsAccepted] = useState(false);
  const shownProviders = providers.filter((provider) => !(Platform.OS === 'web' && provider === 'Apple'));

  const openTerms = () => router.push('/settings/legal?section=legal' as any);
  const openPrivacy = () => router.push('/settings/privacy' as any);

  async function submitSocialPayload(payload: SocialAuthPayload) {
    const provider = payload.provider;
    setBusyProvider(provider);
    setSocialError('');
    try {
      const result = await loginSocial(payload);
      if (result.success) {
        setProfileModalVisible(false);
        setPendingSocialPayload(null);
        onAuthenticated();
        return;
      }
      if (result.profileCompletionRequired) {
        setPendingSocialPayload(payload);
        setProfileName(result.identity?.name?.trim() || payload.displayName?.trim() || '');
        setProfilePhone('');
        setProfileTermsAccepted(false);
        setProfileModalVisible(true);
        return;
      }
      setSocialError(result.error || (provider === 'google'
        ? tr('authSocialGoogleError')
        : tr('authSocialAppleError')));
    } catch (error) {
      setSocialError(error instanceof Error ? error.message : tr('connectionError'));
    } finally {
      setBusyProvider(null);
    }
  }

  async function handleGooglePress() {
    const hasClientId = isExpoGoPreview
      ? Boolean(googleWebClientId)
      : Platform.OS === 'ios'
      ? Boolean(googleIosClientId || googleWebClientId)
      : Platform.OS === 'android'
        ? Boolean(googleAndroidClientId || googleWebClientId)
        : Boolean(googleWebClientId);
    if (!hasClientId || (!isExpoGoPreview && !googleRequest)) {
      setSocialError(tr('authSocialGoogleNotConfigured'));
      return;
    }

    setBusyProvider('google');
    setSocialError('');
    try {
      if (isExpoGoPreview) {
        const returnUri = AuthSession.makeRedirectUri({
          scheme: 'og-land-mobile',
          path: 'oauthredirect',
        });
        const oauth = await startGoogleOAuth(googleWebClientId!, returnUri);
        const browserResult = await WebBrowser.openAuthSessionAsync(
          oauth.authorizationUrl,
          oauth.redirectUri,
        );
        if (browserResult.type === 'cancel' || browserResult.type === 'dismiss') return;
        if (browserResult.type !== 'success') throw new Error(tr('authSocialGoogleError'));
        const callbackParams = new URL(browserResult.url).searchParams;
        if (callbackParams.get('error') === 'cancelled') return;
        if (callbackParams.has('error')) throw new Error(tr('authSocialGoogleError'));
        const ticket = callbackParams.get('ticket');
        if (!ticket) throw new Error(tr('authSocialGoogleError'));
        setBusyProvider(null);
        await submitSocialPayload({ provider: 'google', ticket });
        return;
      }

      const result = await promptGoogleAsync();
      if (result.type === 'cancel' || result.type === 'dismiss') return;
      if (result.type !== 'success') throw new Error(tr('authSocialGoogleError'));
      const idToken = result.authentication?.idToken || result.params?.id_token;
      if (!idToken) throw new Error(tr('authSocialGoogleError'));
      setBusyProvider(null);
      await submitSocialPayload({ provider: 'google', idToken });
    } catch (error) {
      setSocialError(error instanceof Error ? error.message : tr('authSocialGoogleError'));
    } finally {
      setBusyProvider(null);
    }
  }

  async function handleApplePress() {
    setBusyProvider('apple');
    setSocialError('');
    try {
      if (Platform.OS === 'ios' && !isExpoGoPreview) {
        const available = await AppleAuthentication.isAvailableAsync();
        if (!available) {
          throw new Error(tr('authSocialAppleNotConfigured'));
        }
        const nonce = Crypto.randomUUID().replace(/-/g, '');
        const credential = await AppleAuthentication.signInAsync({
          nonce,
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });
        if (!credential.identityToken) throw new Error(tr('authSocialAppleError'));
        const displayName = credential.fullName
          ? AppleAuthentication.formatFullName(credential.fullName).trim()
          : '';
        setBusyProvider(null);
        await submitSocialPayload({
          provider: 'apple',
          idToken: credential.identityToken,
          nonce,
          ...(displayName ? { displayName } : {}),
        });
        return;
      }

      if (Platform.OS !== 'android' && !isExpoGoPreview) {
        throw new Error(tr('authSocialAppleNotConfigured'));
      }
      const returnUri = isExpoGoPreview
        ? AuthSession.makeRedirectUri({ scheme: 'og-land-mobile', path: 'oauthredirect' })
        : undefined;
      const oauth = await startAppleOAuth(returnUri);
      const browserResult = await WebBrowser.openAuthSessionAsync(oauth.authorizationUrl, oauth.redirectUri);
      if (browserResult.type === 'cancel' || browserResult.type === 'dismiss') return;
      if (browserResult.type !== 'success') throw new Error(tr('authSocialAppleError'));
      const callbackParams = new URL(browserResult.url).searchParams;
      if (callbackParams.get('error') === 'cancelled') return;
      if (callbackParams.has('error')) throw new Error(tr('authSocialAppleError'));
      const ticket = callbackParams.get('ticket');
      if (!ticket) throw new Error(tr('authSocialAppleError'));
      setBusyProvider(null);
      await submitSocialPayload({ provider: 'apple', ticket });
    } catch (error) {
      const message = error instanceof Error ? error.message : tr('authSocialAppleError');
      setSocialError(message);
    } finally {
      setBusyProvider(null);
    }
  }

  async function completeSocialProfile() {
    if (!pendingSocialPayload) return;
    if (!profileName.trim()) {
      setSocialError(tr('authFullNamePlaceholder'));
      return;
    }
    if (profilePhone.replace(/\D/g, '').length < 10 || profilePhone.replace(/\D/g, '').length > 15) {
      setSocialError(tr('signupMobileError'));
      return;
    }
    if (!profileTermsAccepted) {
      setSocialError(tr('authAcceptTermsError'));
      return;
    }
    await submitSocialPayload({
      ...pendingSocialPayload,
      displayName: profileName.trim(),
      phone: profilePhone.trim(),
      termsAccepted: true,
    });
  }

  const closeProfileModal = () => {
    setProfileModalVisible(false);
    setPendingSocialPayload(null);
    setSocialError('');
  };

  return (
    <View>
      <View style={styles.socialRow}>
        {shownProviders.map((provider) => {
          const providerKey = provider.toLowerCase() as 'google' | 'apple';
          const isBusy = busyProvider === providerKey;
          const isDisabled = disabled || busyProvider !== null;
          const onPress = providerKey === 'google' ? handleGooglePress : handleApplePress;
          return (
          <Pressable
            key={provider}
            onPress={() => { void onPress(); }}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityLabel={`Continue with ${provider}`}
            testID={`auth-social-${providerKey}`}
            style={[
              styles.socialButton,
              glassControlStyle(colors, 'secondary'),
              {
                backgroundColor: colors.marketplaceSurface,
                borderColor: colors.marketplaceBorder,
                shadowColor: colors.marketplaceNavy,
              },
            ]}
          >
            {isBusy ? (
              <ActivityIndicator color={colors.marketplaceNavy} />
            ) : (
              <>
                <View
                  style={[
                    styles.socialIconCircle,
                    { backgroundColor: provider === 'Google' ? colors.authGoogleBrand : colors.marketplaceNavy },
                  ]}
                >
                  {provider === 'Apple' ? (
                    <FontAwesome5 name="apple" brand size={17} color={colors.marketplaceSurface} />
                  ) : (
                    <FontAwesome5 name="google" brand size={15} color={colors.marketplaceSurface} />
                  )}
                </View>
                <Text style={[styles.socialLabel, { color: colors.marketplaceNavy }]}>{provider}</Text>
              </>
            )}
          </Pressable>
          );
        })}
      </View>
      {!!socialError && (
        <Text testID="auth-social-error" accessibilityRole="alert" style={[styles.socialError, { color: colors.destructive }]}>
          {socialError}
        </Text>
      )}

      <Modal
        visible={profileModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeProfileModal}
      >
        <View style={[styles.socialModalBackdrop, { backgroundColor: popupScrimColor(colors) }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeProfileModal}
            accessibilityRole="button"
            accessibilityLabel={tr('continueBtn')}
          />
          <KeyboardAwareScrollViewCompat
            style={styles.socialModalScroll}
            contentContainerStyle={styles.socialModalScrollContent}
            keyboardShouldPersistTaps="handled"
            bottomOffset={28}
          >
            <PopupGlassSurface
              accessibilityViewIsModal
              colors={colors}
              style={styles.socialModalCard}
              radius={24}
            >
              <View style={[styles.socialModalIcon, { backgroundColor: `${colors.splashGold}1A`, borderColor: `${colors.splashGold}55` }]}>
                <Feather name="user-check" size={22} color={colors.splashGold} />
              </View>
              <Text style={[styles.socialModalTitle, { color: colors.foreground }]}>{tr('authSocialProfileTitle')}</Text>
              <Text style={[styles.socialModalMessage, { color: colors.authMuted }]}>{tr('authSocialProfileMessage')}</Text>
              <View style={styles.socialProfileField}>
                <Text style={[styles.socialProfileLabel, { color: colors.marketplaceNavy }]}>{tr('authFullNamePlaceholder')}</Text>
                <View style={[styles.socialProfileInput, { borderColor: colors.marketplaceBorder, backgroundColor: colors.marketplaceSurface }]}>
                  <Feather name="user" size={16} color={colors.marketplaceMuted} />
                  <TextInput
                    testID="auth-social-name"
                    value={profileName}
                    onChangeText={(value) => { setProfileName(value); setSocialError(''); }}
                    autoCapitalize="words"
                    autoComplete="name"
                    placeholder={tr('authFullNamePlaceholder')}
                    placeholderTextColor={colors.marketplaceMuted}
                    style={[styles.socialProfileInputText, { color: colors.foreground }]}
                  />
                </View>
              </View>
              <View style={styles.socialProfileField}>
                <Text style={[styles.socialProfileLabel, { color: colors.marketplaceNavy }]}>{tr('authPhonePlaceholder')}</Text>
                <View style={[styles.socialProfileInput, { borderColor: colors.marketplaceBorder, backgroundColor: colors.marketplaceSurface }]}>
                  <Feather name="phone" size={16} color={colors.marketplaceMuted} />
                  <TextInput
                    testID="auth-social-phone"
                    value={profilePhone}
                    onChangeText={(value) => { setProfilePhone(value); setSocialError(''); }}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    placeholder={tr('authPhonePlaceholder')}
                    placeholderTextColor={colors.marketplaceMuted}
                    style={[styles.socialProfileInputText, { color: colors.foreground }]}
                  />
                </View>
              </View>
              <View style={styles.socialTermsRow}>
                <NavyGradientPressable
                  onPress={() => { setProfileTermsAccepted((value) => !value); setSocialError(''); }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: profileTermsAccepted }}
                  accessibilityLabel="Agree to the Terms and Privacy Policy"
                  testID="auth-social-terms"
                  style={[styles.socialTermsCheckbox, glassControlStyle(colors, profileTermsAccepted ? 'gold' : 'secondary')]}
                >
                  {profileTermsAccepted && <Feather name="check" size={13} color={colors.action} />}
                </NavyGradientPressable>
                <Text style={[styles.socialTermsText, { color: colors.authMuted }]}>
                  {tr('authTermsPrefix')}{' '}
                  <Text onPress={openTerms} style={{ color: colors.marketplaceBlue }}>{tr('authTermsLink')}</Text>
                  {' & '}
                  <Text onPress={openPrivacy} style={{ color: colors.marketplaceBlue }}>{tr('authPrivacyLink')}</Text>
                </Text>
              </View>
              {!!socialError && (
                <Text accessibilityRole="alert" style={[styles.socialError, { color: colors.destructive }]}>
                  {socialError}
                </Text>
              )}
              <NavyGradientPressable
                onPress={() => { void completeSocialProfile(); }}
                disabled={busyProvider !== null}
                accessibilityRole="button"
                accessibilityLabel={tr('continueBtn')}
                testID="auth-social-complete"
                style={[styles.socialModalClose, glassControlStyle(colors, 'utility')]}
              >
                {busyProvider ? (
                  <ActivityIndicator color={colors.actionForeground} />
                ) : (
                  <Text style={[styles.socialModalCloseText, { color: colors.actionForeground }]}>{tr('continueBtn')}</Text>
                )}
              </NavyGradientPressable>
            </PopupGlassSurface>
          </KeyboardAwareScrollViewCompat>
        </View>
      </Modal>
    </View>
  );
}

export function AuthDivider({ label }: { label: string }) {
  const colors = useColors();
  return (
    <View style={styles.dividerRow}>
      <View style={[styles.dividerLine, { backgroundColor: colors.marketplaceBorder }]} />
      <Text style={[styles.dividerText, { color: colors.marketplaceMuted }]}>{label}</Text>
      <View style={[styles.dividerLine, { backgroundColor: colors.marketplaceBorder }]} />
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
    shadowOpacity: 0.15,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  heroCopy: { position: 'absolute', left: 28, right: 28, zIndex: 2 },
  heroTitle: { fontFamily: 'Inter_700Bold', fontSize: 29, lineHeight: 34, letterSpacing: -0.5 },
  heroSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, marginTop: 7, maxWidth: 285 },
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
    minWidth: 0,
    alignSelf: 'center',
    gap: 9,
  },
  primaryButtonShadow: {
    width: '100%',
    alignSelf: 'stretch',
    borderRadius: 18,
    marginTop: 2,
    marginBottom: 4,
  },
  primaryButton: {
    height: 56,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
  },
  primaryButtonFill: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 18, overflow: 'hidden' },
  primaryButtonText: { flex: 1, minWidth: 0, flexShrink: 1, includeFontPadding: false, fontFamily: 'Inter_700Bold', fontSize: 16, lineHeight: 24, textAlign: 'center' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: -2 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  socialRow: { flexDirection: 'row', gap: 12 },
  socialButton: {
    flex: 1,
    minWidth: 0,
    height: 56,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 9,
    elevation: 2,
  },
  socialIconCircle: { flexShrink: 0, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  socialProviderLetter: { fontFamily: 'Inter_700Bold', fontSize: 14, lineHeight: 17 },
  socialLabel: { minWidth: 0, flexShrink: 1, textAlign: 'center', fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20 },
  socialError: { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 17, marginTop: 6, textAlign: 'center' },
  socialModalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  socialModalScroll: { flex: 1, width: '100%' },
  socialModalScrollContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 18 },
  socialModalCard: { width: '100%', maxWidth: 380, alignSelf: 'center', alignItems: 'stretch', borderRadius: 24, padding: 22, gap: 12, elevation: 8 },
  socialModalIcon: { width: 56, height: 56, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 18 },
  socialModalTitle: { fontFamily: 'Inter_700Bold', fontSize: 19, textAlign: 'center' },
  socialModalMessage: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  socialModalClose: { width: '100%', minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14, marginTop: 4 },
  socialModalCloseText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  socialProfileField: { gap: 6 },
  socialProfileLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginLeft: 4 },
  socialProfileInput: { height: 52, borderWidth: 1, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  socialProfileInputText: { flex: 1, minWidth: 0, fontFamily: 'Inter_400Regular', fontSize: 14, paddingVertical: 0, outlineWidth: 0, backgroundColor: 'transparent' },
  socialTermsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  socialTermsCheckbox: { width: 22, height: 22, flexShrink: 0, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  socialTermsText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
});
