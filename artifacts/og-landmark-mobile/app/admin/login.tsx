/**
 * Admin Login — two-step: email+password → OTP → dashboard
 */
import React, { useState, useRef } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { glassControlStyle } from '@/components/glassControls';
import { BrandMark } from '@/components/BrandMark';
import brandColors from '@/constants/colors';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { OtpCodeEntry } from '@/components/OtpCodeEntry';

type Step = 'credentials' | 'otp';

export default function AdminLoginScreen() {
  const { loginAdmin, verifyAdminOtp } = useAuth();
  const colors = useColors();
  const { top } = useSafeAreaInsets();

  const [step,     setStep]     = useState<Step>('credentials');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [otp,      setOtp]      = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [otpError, setOtpError] = useState('');
  const otpRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // ── Step 1 ──────────────────────────────────────────────────────────────────
  async function handleVerify() {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Required', 'Please enter email and password.');
      return;
    }
    setLoading(true);
    const res = await loginAdmin(email.trim(), password);
    setLoading(false);
    if (res.success) {
      if (res.otpRequired === false) {
        router.replace('/admin/' as any);
      } else {
        setStep('otp');
        setTimeout(() => otpRef.current?.focus(), 400);
      }
    } else {
      Alert.alert('Access Denied', res.error || 'Invalid admin credentials.');
    }
  }

  // ── Step 2 ──────────────────────────────────────────────────────────────────
  async function handleOtp() {
    if (!/^\d{6}$/.test(otp.trim())) {
      setOtpError('Enter the six-digit code from your email.');
      return;
    }
    setOtpError('');
    setLoading(true);
    const res = await verifyAdminOtp(email.trim(), otp.trim());
    setLoading(false);
    if (res.success) {
      router.replace('/admin/' as any);
    } else {
      setOtpError(res.error || 'Incorrect or expired code.');
    }
  }

  return (
    <KeyboardAvoidingView
      style={[s.root, { backgroundColor: 'transparent' }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <NavyGradientSurface
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.actionDeep }]}
      />
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingTop: top + (Platform.OS === 'web' ? 67 : 0) + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Back */}
        <Pressable onPress={() => router.back()} style={[s.back, glassControlStyle(colors, 'secondary')]} hitSlop={10}>
          <Feather name="arrow-left" size={20} color={colors.splashMuted} />
        </Pressable>

        {/* Logo area */}
        <View style={s.logoWrap}>
          <BrandMark inverse size="hero" />
          <Text style={s.sub}>Admin Panel</Text>
        </View>

        {/* Card */}
        <NavyGradientSurface style={[s.card, { backgroundColor: colors.actionGlassSoft, borderColor: colors.actionGlassBorder }]}>
          {step === 'credentials' ? (
            <>
              <Text style={s.title}>Admin Sign In</Text>
              <Text style={s.hint}>Enter your admin credentials. An email OTP may be required.</Text>

              <Text style={s.label}>Email Address</Text>
              <NavyGradientSurface style={[s.inputFrame, { backgroundColor: colors.actionGlassSoft, borderColor: colors.actionGlassBorder }]}>
                <TextInput
                  style={[s.inputText, { color: colors.primaryForeground }]}
                  placeholder="admin@oglandmark.com"
                  placeholderTextColor={colors.splashMuted}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  returnKeyType="next"
                />
              </NavyGradientSurface>

              <Text style={s.label}>Password</Text>
              <View style={s.pwdWrap}>
                <NavyGradientSurface style={[s.inputFrame, { backgroundColor: colors.actionGlassSoft, borderColor: colors.actionGlassBorder }]}>
                  <TextInput
                    style={[s.inputText, s.pwdInput, { color: colors.primaryForeground }]}
                    placeholder="••••••••"
                    placeholderTextColor={colors.splashMuted}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPwd}
                    returnKeyType="done"
                    onSubmitEditing={handleVerify}
                  />
                </NavyGradientSurface>
                <Pressable style={[s.eyeBtn, glassControlStyle(colors, 'secondary')]} onPress={() => setShowPwd(v => !v)} hitSlop={8}>
                  <Feather name={showPwd ? 'eye-off' : 'eye'} size={18} color={colors.splashMuted} />
                </Pressable>
              </View>

              <NavyGradientPressable
                 style={({ pressed }) => [s.btn, { ...glassControlStyle(colors, 'gold'), opacity: pressed ? 0.85 : 1 }]}
                onPress={handleVerify}
                disabled={loading}
              >
                {loading
                  ? <ActivityIndicator color={colors.primaryActionForeground} />
                  : <><Text style={[s.btnText, { color: colors.primaryActionForeground }]}>Send OTP</Text><Feather name="arrow-right" size={18} color={colors.primaryActionForeground} /></>
                }
              </NavyGradientPressable>
            </>
          ) : (
            <>
              <Text style={s.title}>Enter OTP</Text>
              <Text style={s.hint}>
                A 6-digit code was sent to{'\n'}
                <Text style={{ color: colors.action }}>{email}</Text>
              </Text>

              <Text style={s.label}>One-Time Password</Text>
              <OtpCodeEntry
                ref={otpRef}
                value={otp}
                onChangeText={(value) => {
                  setOtp(value.replace(/\D/g, '').slice(0, 6));
                  setOtpError('');
                }}
                error={Boolean(otpError)}
                variant="dark"
                accessibilityLabel="Six-digit admin verification code"
                accessibilityHint="Enter the six-digit code sent to your email."
                returnKeyType="done"
                onSubmitEditing={handleOtp}
                testID="admin-login-otp"
              />
              {otpError ? (
                <View style={s.otpErrorRow} accessibilityLiveRegion="polite" accessibilityRole="alert">
                  <Feather name="alert-circle" size={14} color={colors.destructive} />
                  <Text style={[s.otpErrorText, { color: colors.destructive }]}>{otpError}</Text>
                </View>
              ) : null}
              <Text style={s.otpNote}>Your secure code is valid for 5 minutes.</Text>

              <NavyGradientPressable
                 style={({ pressed }) => [s.btn, { ...glassControlStyle(colors, 'gold'), opacity: pressed ? 0.85 : 1 }]}
                onPress={handleOtp}
                disabled={loading}
              >
                {loading
                  ? <ActivityIndicator color={colors.primaryActionForeground} />
                  : <><Text style={[s.btnText, { color: colors.primaryActionForeground }]}>Verify &amp; Sign In</Text><Feather name="check" size={18} color={colors.primaryActionForeground} /></>
                }
              </NavyGradientPressable>

              <Pressable
                style={[s.resend, glassControlStyle(colors, 'secondary')]}
                onPress={() => { setStep('credentials'); setOtp(''); }}
              >
                <Text style={{ color: colors.splashMuted, fontSize: 13 }}>← Change email or resend OTP</Text>
              </Pressable>
            </>
          )}
        </NavyGradientSurface>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root:     { flex: 1 },
  scroll:   { flexGrow: 1, padding: 20 },
  back:     { marginBottom: 16 },
  logoWrap: { alignItems: 'center', marginBottom: 28 },
  sub:      { fontFamily: 'Inter_400Regular', fontSize: 12, color: brandColors.light.splashMuted, letterSpacing: 2, marginTop: 3, textTransform: 'uppercase' },
  card:     { borderRadius: 22, padding: 22 },
  title:    { fontFamily: 'Inter_700Bold', fontSize: 20, color: brandColors.light.primaryForeground, marginBottom: 6 },
  hint:     { fontFamily: 'Inter_400Regular', fontSize: 13, color: brandColors.light.splashMuted, marginBottom: 20, lineHeight: 19 },
  label:    { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: brandColors.light.splashMuted, marginBottom: 6, letterSpacing: 0.5 },
  inputFrame: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, marginBottom: 14, justifyContent: 'center' },
  inputText: { flex: 1, paddingVertical: 12, backgroundColor: 'transparent', fontFamily: 'Inter_400Regular', fontSize: 15 },
  pwdWrap:  { position: 'relative' },
  pwdInput: { paddingRight: 44 },
  eyeBtn:   { position: 'absolute', right: 14, top: 14 },
  otpErrorRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: -7, marginBottom: 5 },
  otpErrorText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 17 },
  otpNote:  { fontFamily: 'Inter_400Regular', fontSize: 11, color: brandColors.light.splashMuted, textAlign: 'center', marginBottom: 16, lineHeight: 16 },
  btn:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 8, marginTop: 4, minHeight: 44 },
  btnText:  { fontFamily: 'Inter_600SemiBold', fontSize: 14, color: brandColors.light.goldForeground },
  resend:   { alignItems: 'center', marginTop: 14 },
});
