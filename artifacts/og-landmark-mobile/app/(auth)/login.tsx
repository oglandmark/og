import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import * as Haptics from 'expo-haptics';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { AuthDivider, AuthPrimaryButton, AuthScreenFrame, AuthSocialButtons } from '@/components/AuthScreenUI';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const compactLogin = height < 760;
  const loginSheetTop = compactLogin ? 184 : 270;
  const colors = useColors();
  const { loginAPI } = useAuth();
  const { tr, isRTL } = useLanguage();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [focusedField, setFocusedField] = useState<'identifier' | 'password' | null>('identifier');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const identifierValue = identifier.trim();
  const isMobileIdentifier = identifierValue.length > 0 && /^[+\d\s().-]+$/.test(identifierValue);
  const rtl = isRTL ? 'right' as const : 'left' as const;

  const handleLogin = async () => {
    const value = identifier.trim();
    if (!value) { setError(tr('loginErrEmail')); return; }
    if (isMobileIdentifier && value.replace(/\D/g, '').length < 10) { setError(tr('loginErrMobile')); return; }
    if (!isMobileIdentifier && value.includes('@') && !value.includes('.')) { setError(tr('loginErrEmail')); return; }
    if (!isMobileIdentifier && !value.includes('@') && !/^[A-Za-z][A-Za-z0-9._-]{2,29}$/.test(value)) {
      setError(tr('loginErrUsername')); return;
    }
    if (!password || password.length < 4) { setError(tr('loginErrPassword')); return; }
    setError('');
    setLoading(true);
    const normalizedIdentifier = isMobileIdentifier ? value : value.toLowerCase();
    const result = await loginAPI(normalizedIdentifier, password);
    setLoading(false);
    if (!result.success) {
      setError(result.error ?? 'Login failed. Please try again.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/(tabs)/profile');
  };

  return (
    <>
      <StatusBar style="light" />
      <AuthScreenFrame
        topInset={insets.top + (Platform.OS === 'web' ? 67 : 0)}
        bottomInset={insets.bottom + (Platform.OS === 'web' ? 34 : 0)}
        sheetTop={loginSheetTop}
        sheetRadius={30}
        sheetPaddingTop={compactLogin ? 14 : 27}
        brandTop={54}
        contentGap={compactLogin ? 5 : 11}
        heroTitle={tr('authLoginHeading')}
        heroSubtitle={tr('authLoginSubtitle')}
        heroCopyTop={compactLogin ? 96 : 121}
        heroSubtitleWidth={compactLogin ? Math.max(width - 56, 240) : 196}
        heroArt="landscape"
      >
      {!!error && (
        <NavyGradientSurface style={[styles.errorBox, { backgroundColor: `${colors.destructive}0D`, borderColor: `${colors.destructive}30` }]}>
          <Feather name="alert-circle" size={15} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive, textAlign: rtl }]}>{error}</Text>
        </NavyGradientSurface>
      )}

      <View style={[styles.inputStack, compactLogin && styles.compactInputStack]}>
        <View style={[styles.fieldGroup, compactLogin && styles.compactFieldGroup]}>
          <Text style={[styles.inputLabel, { color: colors.marketplaceNavy }]}>{tr('authEmailOrPhoneLabel')}</Text>
          <View
            style={[
              styles.inputField,
              focusedField === 'identifier' && styles.inputFieldFocused,
              {
                borderColor: focusedField === 'identifier' ? colors.marketplaceBlue : colors.marketplaceBorder,
                backgroundColor: colors.marketplaceSurface,
                shadowColor: colors.marketplaceBlue,
              },
            ]}
          >
            <Feather name="mail" size={15} color={focusedField === 'identifier' ? colors.marketplaceBlue : colors.marketplaceMuted} />
            <TextInput
              testID="login-identifier-input"
              value={identifier}
              onChangeText={(value) => { setFocusedField('identifier'); setIdentifier(value); setError(''); }}
              onFocus={() => setFocusedField('identifier')}
              onBlur={() => setFocusedField((current) => current === 'identifier' ? null : current)}
              keyboardType={isMobileIdentifier ? 'phone-pad' : 'email-address'}
              autoCapitalize="none"
              autoComplete="email"
              placeholder="ahmed@email.com"
              placeholderTextColor={colors.marketplaceMuted}
              textAlign={rtl}
              style={[styles.input, { color: colors.foreground }]}
            />
          </View>
        </View>

        <View style={[styles.fieldGroup, compactLogin && styles.compactFieldGroup]}>
          <Text style={[styles.inputLabel, { color: colors.marketplaceNavy }]}>{tr('passwordLabel')}</Text>
          <View
            style={[
              styles.inputField,
              focusedField === 'password' && styles.inputFieldFocused,
              {
                borderColor: focusedField === 'password' ? colors.marketplaceBlue : colors.marketplaceBorder,
                backgroundColor: focusedField === 'password' ? colors.marketplaceSurface : colors.authPasswordSurface,
                shadowColor: colors.marketplaceBlue,
              },
            ]}
          >
            <Feather name="lock" size={16} color={colors.marketplaceGold} />
            <TextInput
              testID="login-password-input"
              value={password}
              onChangeText={(value) => { setFocusedField('password'); setPassword(value); setError(''); }}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField((current) => current === 'password' ? null : current)}
              secureTextEntry={!showPassword}
              autoComplete="current-password"
              placeholder="••••••••••"
              placeholderTextColor={colors.marketplaceNavy}
              textAlign={rtl}
              style={[styles.input, { color: colors.foreground }]}
            />
            <Pressable onPress={() => setShowPassword((value) => !value)} hitSlop={8} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} style={styles.passwordToggle}>
              <Text style={[styles.passwordToggleText, { color: colors.marketplaceMuted }]}>{showPassword ? tr('authHide') : tr('authShow')}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.optionsRow}>
        <View
          style={styles.rememberRow}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: true }}
          accessibilityLabel="Remember me"
        >
          <View style={[styles.rememberCheck, { backgroundColor: colors.marketplaceBlue }]}>
            <Feather name="check" size={12} color={colors.marketplaceSurface} />
          </View>
          <Text style={[styles.rememberText, { color: colors.marketplaceMuted }]}>{tr('authLoginRememberMe')}</Text>
        </View>
        <Pressable
          onPress={() => router.push('/(auth)/forgot-password')}
          accessibilityRole="button"
          testID="login-forgot-password"
          style={styles.forgotPressable}
        >
          <Text style={[styles.forgotText, { color: colors.marketplaceBlue }]}>{tr('authLoginForgotPassword')}</Text>
        </Pressable>
      </View>

      <View style={[styles.primaryButtonSpacing, compactLogin && styles.compactPrimaryButtonSpacing]}>
        <AuthPrimaryButton
          label={tr('authLoginSubmit')}
          accessibilityLabel={tr('authLoginSubmit')}
          loading={loading}
          onPress={() => { void handleLogin(); }}
          variant="navy"
          gradient="reference"
          buttonHeight={compactLogin ? 54 : 58}
        />
      </View>
      <AuthDivider label={tr('authLoginDivider')} />
      <View style={[styles.socialSpacing, compactLogin && styles.compactSocialSpacing]}>
        <AuthSocialButtons
          disabled={loading}
          providers={['Google', 'Apple']}
          onAuthenticated={() => router.replace('/(tabs)/profile')}
        />
      </View>
      <View style={[styles.footerRow, compactLogin && styles.compactFooterRow]}>
        <Text style={[styles.footerText, { color: colors.marketplaceMuted }]}>{tr('noAccount')}</Text>
        <Pressable
          onPress={() => router.push('/(auth)/signup')}
          accessibilityRole="button"
          testID="login-signup"
          style={styles.footerLinkPressable}
        >
          <Text style={[styles.footerLink, { color: colors.marketplaceBlue }]}>{tr('signUpWithEmail')}</Text>
        </Pressable>
      </View>
      <Pressable
        onPress={() => router.replace('/(tabs)')}
        accessibilityRole="button"
        testID="login-continue-as-guest"
        style={styles.guestPressable}
      >
        <Text style={[styles.guestLink, { color: colors.marketplaceNavy }]}>{tr('authContinueAsGuest')}</Text>
      </Pressable>
      </AuthScreenFrame>
    </>
  );
}

const styles = StyleSheet.create({
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 11 },
  errorText: { fontFamily: 'Inter_500Medium', fontSize: 12, flex: 1 },
  inputStack: { gap: 16 },
  compactInputStack: { gap: 12 },
  fieldGroup: { gap: 7 },
  compactFieldGroup: { gap: 5 },
  inputLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginLeft: 4 },
  inputField: { height: 58, borderRadius: 20, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingStart: 24 },
  inputFieldFocused: { borderWidth: 1.5, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 2 },
  input: { flex: 1, minWidth: 0, borderWidth: 0, outlineWidth: 0, outlineColor: 'transparent', backgroundColor: 'transparent', fontFamily: 'Inter_400Regular', fontSize: 14, paddingVertical: 0 },
  passwordToggle: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  passwordToggleText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  optionsRow: { width: '100%', minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 3 },
  forgotPressable: { minWidth: 0, maxWidth: '56%', flexShrink: 1, alignItems: 'flex-end' },
  primaryButtonSpacing: { marginTop: 4 },
  compactPrimaryButtonSpacing: { marginTop: 0 },
  socialSpacing: { marginTop: 12 },
  compactSocialSpacing: { marginTop: 5 },
  rememberRow: { minWidth: 0, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  rememberCheck: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  rememberText: { flexShrink: 1, fontFamily: 'Inter_400Regular', fontSize: 13 },
  forgotText: { flexShrink: 1, textAlign: 'right', fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 18 },
  footerRow: {
    width: '100%',
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexWrap: 'wrap',
    marginTop: 6,
    marginBottom: Platform.OS === 'android' ? 20 : 0,
    paddingTop: 0,
  },
  compactFooterRow: { marginTop: 2, marginBottom: Platform.OS === 'android' ? 8 : 0 },
  footerText: { minWidth: 0, flexShrink: 1, textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },
  footerLinkPressable: { minWidth: 0, maxWidth: '100%', flexShrink: 1 },
  footerLink: { flexShrink: 1, textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 13, lineHeight: 19 },
  guestPressable: { width: '100%', minHeight: 32, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  guestLink: { maxWidth: '100%', flexShrink: 1, alignSelf: 'center', textAlign: 'center', fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 22 },
});
