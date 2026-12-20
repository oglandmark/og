/**
 * OG Landmark — Forgot Password
 * Step 1: Enter email  →  Step 2: 6-digit code  →  Step 3: New password
 * Uses the production API and SMTP-backed OTP flow.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useColors } from '@/hooks/useColors';
import { ApiRequestError, requestPasswordReset, verifyPasswordResetCode, confirmPasswordReset } from '@/lib/api';
import { AuthPrimaryButton, AuthScreenFrame } from '@/components/AuthScreenUI';
import { glassControlStyle } from '@/components/glassControls';

// ── Main screen ───────────────────────────────────────────────────────────────

export default function ForgotPasswordScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [step, setStep]               = useState<1 | 2 | 3>(1);
  const [email, setEmail]             = useState('');
  const [code, setCode]               = useState(['', '', '', '', '', '']);
  const [sentCode, setSentCode]       = useState('');
  const [newPass, setNewPass]         = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass]       = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [resendSecs, setResendSecs]   = useState(0);

  const digitRefs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);

  useEffect(() => {
    if (step !== 2) return;
    const focusTimer = setTimeout(() => digitRefs.current[0]?.focus(), 280);
    return () => clearTimeout(focusTimer);
  }, [step]);

  // Countdown timer for resend
  useEffect(() => {
    if (resendSecs <= 0) return;
    const t = setInterval(() => setResendSecs((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [resendSecs]);

  // ── Step 1: Send code ──────────────────────────────────────────────────────

  const sendCode = async () => {
    if (loading) return;
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await requestPasswordReset(email.trim().toLowerCase());
      if (res?.smtpOff) {
        setLoading(false);
        Alert.alert(
          'Email Service Unavailable',
          'Password reset email cannot be sent right now. Please contact admin at support@oglandmark.com or call us to get your reset code.',
          [{ text: 'OK' }],
        );
        return;
      }
    } catch (err: unknown) {
      setLoading(false);
      setError(err instanceof Error ? err.message : 'Unable to send the code. Please try again.');
      return;
    }
    setResendSecs(60);
    setLoading(false);
    setStep(2);
  };

  // ── Step 2: Verify code ────────────────────────────────────────────────────

  const verifyCode = async () => {
    if (loading) return;
    const entered = code.join('');
    if (!/^\d{6}$/.test(entered)) { setError('Enter the complete 6-digit code.'); return; }
    setError('');
    setLoading(true);
    try {
      await verifyPasswordResetCode(email.trim().toLowerCase(), entered);
      setSentCode(entered);
      setStep(3);
    } catch (err: unknown) {
      setSentCode('');
      const message = err instanceof ApiRequestError && (err.status === 404 || err.status === 405)
        ? 'Secure code verification is not available on the server yet. Please try again later.'
        : err instanceof Error
          ? err.message
          : 'Invalid or expired reset code.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const resendCode = async () => {
    if (loading || resendSecs > 0) return;
    setLoading(true);
    try {
      const res = await requestPasswordReset(email.trim().toLowerCase());
      if (res?.smtpOff) {
        setError('Email service is unavailable right now. Please contact admin for help.');
        setLoading(false);
        return;
      }
    } catch (err: unknown) {
      setLoading(false);
      setError(err instanceof Error ? err.message : 'Unable to resend the code. Please try again.');
      return;
    }
    setCode(['', '', '', '', '', '']);
    setResendSecs(60);
    setLoading(false);
  };

  // ── Step 3: Reset password ─────────────────────────────────────────────────

  const resetPassword = async () => {
    if (newPass.length < 8 || !/[A-Za-z]/.test(newPass) || !/\d/.test(newPass)) {
      setError('Password must be at least 8 characters and include a letter and number.');
      return;
    }
    if (newPass !== confirmPass) { setError('Passwords do not match.'); return; }
    setError('');
    setLoading(true);
    try {
      await confirmPasswordReset(email.trim().toLowerCase(), sentCode, newPass);
      setLoading(false);
      Alert.alert(
        'Password Reset ✓',
        'Your password has been updated. You can now log in with your new password.',
        [{ text: 'Log In', onPress: () => router.replace('/(auth)/login') }],
      );
    } catch (err: unknown) {
      setLoading(false);
      const message = err instanceof Error ? err.message : 'Reset failed. Please check your code and try again.';
      if (/reset code/i.test(message)) {
        setStep(2);
        setError(message);
        setTimeout(() => digitRefs.current[0]?.focus(), 80);
      } else {
        setError(message);
      }
    }
  };

  // ── OTP digit input handler ────────────────────────────────────────────────

  const handleDigit = (val: string, idx: number) => {
    const digit = val.replace(/[^0-9]/g, '').slice(-1);
    const next = [...code];
    next[idx] = digit;
    setCode(next);
    setError('');
    if (digit && idx < 5) digitRefs.current[idx + 1]?.focus();
    if (!digit && idx > 0) digitRefs.current[idx - 1]?.focus();
  };

  const handleDigitKeyPress = (e: any, idx: number) => {
    if (e.nativeEvent.key === 'Backspace' && !code[idx] && idx > 0) {
      const next = [...code];
      next[idx - 1] = '';
      setCode(next);
      digitRefs.current[idx - 1]?.focus();
    }
  };

  const handleBack = () => {
    setError('');
    if (step > 1) {
      setStep((step - 1) as 1 | 2);
      return;
    }
    router.replace('/(auth)/login');
  };
  const countdown = `${String(Math.floor(resendSecs / 60)).padStart(2, '0')}:${String(resendSecs % 60).padStart(2, '0')}`;
  const heroTitle = step === 1 ? 'Forgot password?' : step === 2 ? 'Verify your code' : 'Create a new password';
  const heroSubtitle = step === 1
    ? 'No worries. We will send a code to reset it.'
    : step === 2
      ? `If an account exists for ${email}, a 6-digit code was sent.`
      : 'Choose a strong password for your account.';

  return (
    <AuthScreenFrame
      topInset={insets.top + (Platform.OS === 'web' ? 67 : 0)}
      bottomInset={insets.bottom + (Platform.OS === 'web' ? 34 : 0)}
      bottomOffset={Platform.OS === 'android' ? 220 : 140}
      sheetTop={308}
      sheetRadius={30}
      sheetPaddingTop={step === 2 ? 22 : 30}
      contentGap={14}
      showBrand={false}
      showHeroBackButton
      onBack={handleBack}
      heroIcon={step === 2 ? 'mail' : 'key'}
      heroIconTop={Math.max(insets.top + (Platform.OS === 'web' ? 78 : 68), 112)}
      heroCopyTop={218}
      heroTitle={heroTitle}
      heroSubtitle={heroSubtitle}
    >
      {error ? <ErrorBox error={error} colors={colors} /> : null}

      {step === 1 && (
        <>
          <View style={st.modeRow} accessibilityLabel="Password reset method">
            <Pressable
              disabled
              accessibilityRole="button"
              accessibilityState={{ disabled: true }}
              accessibilityLabel="Phone reset is not supported"
              accessibilityHint="Use email to receive your reset code."
              style={[
                st.modeOption,
                glassControlStyle(colors, 'secondary'),
                { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBorder },
              ]}
            >
              <Text style={[st.modeText, { color: colors.marketplaceMuted }]}>Phone</Text>
            </Pressable>
            <View style={[st.modeOption, st.modeOptionSelected, { backgroundColor: colors.marketplaceNavy, borderColor: colors.marketplaceNavy }]}>
              <Text style={[st.modeText, { color: colors.marketplaceSurface }]}>Email</Text>
            </View>
          </View>

          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: colors.marketplaceNavy }]}>Email address</Text>
            <View style={[st.inputShell, { backgroundColor: colors.marketplaceSurface, borderColor: colors.marketplaceBlue }]}>
              <Feather name="mail" size={18} color={colors.marketplaceBlue} />
              <TextInput
                testID="forgot-password-email"
                value={email}
                onChangeText={(value) => { setEmail(value); setError(''); }}
                placeholder="you@example.com"
                placeholderTextColor={colors.marketplaceMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                accessibilityLabel="Email address"
                style={[st.input, { color: colors.marketplaceNavy }]}
              />
            </View>
          </View>

          <View style={st.helperRow}>
            <Feather name="lock" size={14} color={colors.marketplaceGold} />
            <Text style={[st.helperText, { color: colors.marketplaceMuted }]}>
              If your email is registered, we’ll send a 6-digit reset code.
            </Text>
          </View>

          <AuthPrimaryButton
            label={loading ? 'Sending…' : 'Send code'}
            accessibilityLabel="Send password reset code"
            loading={loading}
            onPress={() => { void sendCode(); }}
            variant="navy"
          />

          <View style={st.footerRow}>
            <Text style={[st.footerText, { color: colors.marketplaceMuted }]}>Remembered it?</Text>
            <Pressable onPress={() => router.replace('/(auth)/login')} accessibilityRole="button">
              <Text style={[st.link, { color: colors.marketplaceBlue }]}>Back to log in</Text>
            </Pressable>
          </View>
        </>
      )}

      {step === 2 && (
        <>
          <View style={st.otpRow} accessibilityLabel="Six-digit reset code">
            {code.map((digit, index) => (
              <View
                key={index}
                style={[
                  st.otpBox,
                  {
                    backgroundColor: colors.marketplaceInput,
                    borderColor: digit ? colors.marketplaceBlue : colors.marketplaceBorder,
                    shadowColor: digit ? colors.marketplaceBlue : colors.marketplaceNavy,
                  },
                  index === code.findIndex((value) => !value) && { borderColor: colors.marketplaceGold },
                ]}
              >
                <TextInput
                  ref={(ref) => { digitRefs.current[index] = ref; }}
                  value={digit}
                  onChangeText={(value) => {
                    const digits = value.replace(/\D/g, '').slice(0, 6);
                    if (index === 0 && digits.length > 1) {
                      setCode([...digits.split(''), '', '', '', '', ''].slice(0, 6));
                      setError('');
                      digitRefs.current[Math.min(digits.length, 5)]?.focus();
                    } else {
                      handleDigit(value, index);
                    }
                  }}
                  onKeyPress={(event) => handleDigitKeyPress(event, index)}
                  keyboardType="number-pad"
                  maxLength={index === 0 ? 6 : 1}
                  selectTextOnFocus
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  accessibilityLabel={`Code digit ${index + 1}`}
                  style={[st.otpInput, { color: colors.marketplaceNavy }]}
                />
              </View>
            ))}
          </View>

          <View style={st.resendRow}>
            {resendSecs > 0 ? (
              <Text style={[st.resendLabel, { color: colors.marketplaceMuted }]}>
                Resend code in <Text style={[st.resendTimer, { color: colors.marketplaceNavy }]}>{countdown}</Text>
              </Text>
            ) : (
              <Pressable onPress={() => { void resendCode(); }} disabled={loading} accessibilityRole="button" testID="forgot-password-resend">
                <Text style={[st.link, { color: colors.marketplaceBlue }]}>Resend code</Text>
              </Pressable>
            )}
          </View>

          <AuthPrimaryButton
            label="Verify"
            accessibilityLabel="Verify reset code"
            loading={loading}
            onPress={verifyCode}
            variant="navy"
          />

          <View style={st.footerRow}>
            <Text style={[st.footerText, { color: colors.marketplaceMuted }]}>Wrong email?</Text>
            <Pressable onPress={() => { setStep(1); setCode(['', '', '', '', '', '']); setError(''); }} accessibilityRole="button">
              <Text style={[st.link, { color: colors.marketplaceBlue }]}>Change</Text>
            </Pressable>
          </View>
        </>
      )}

      {step === 3 && (
        <>
          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: colors.marketplaceNavy }]}>New password</Text>
            <View style={[st.inputShell, { backgroundColor: colors.marketplaceInput, borderColor: colors.marketplaceBorder }]}>
              <Feather name="lock" size={17} color={colors.marketplaceMuted} />
              <TextInput
                testID="forgot-password-new-password"
                value={newPass}
                onChangeText={(value) => { setNewPass(value); setError(''); }}
                secureTextEntry={!showPass}
                placeholder="At least 8 characters"
                placeholderTextColor={colors.marketplaceMuted}
                autoComplete="new-password"
                style={[st.input, { color: colors.marketplaceNavy }]}
              />
              <Pressable onPress={() => setShowPass((value) => !value)} style={st.eyeBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={showPass ? 'Hide new password' : 'Show new password'}>
                <Text style={[st.showText, { color: colors.marketplaceMuted }]}>{showPass ? 'Hide' : 'Show'}</Text>
              </Pressable>
            </View>
          </View>

          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: colors.marketplaceNavy }]}>Confirm password</Text>
            <View style={[st.inputShell, { backgroundColor: colors.marketplaceInput, borderColor: confirmPass && confirmPass !== newPass ? colors.destructive : colors.marketplaceBorder }]}>
              <Feather name="lock" size={17} color={colors.marketplaceMuted} />
              <TextInput
                testID="forgot-password-confirm-password"
                value={confirmPass}
                onChangeText={(value) => { setConfirmPass(value); setError(''); }}
                secureTextEntry={!showConfirm}
                placeholder="Re-enter password"
                placeholderTextColor={colors.marketplaceMuted}
                autoComplete="new-password"
                style={[st.input, { color: colors.marketplaceNavy }]}
              />
              <Pressable onPress={() => setShowConfirm((value) => !value)} style={st.eyeBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}>
                <Text style={[st.showText, { color: colors.marketplaceMuted }]}>{showConfirm ? 'Hide' : 'Show'}</Text>
              </Pressable>
            </View>
          </View>

          <AuthPrimaryButton
            label="Reset password"
            accessibilityLabel="Reset password"
            loading={loading}
            onPress={() => { void resetPassword(); }}
            variant="navy"
          />
        </>
      )}
    </AuthScreenFrame>
  );
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function ErrorBox({ error, colors }: { error: string; colors: any }) {
  return (
    <View style={[st.errorBox, { backgroundColor: colors.marketplaceLightBlue, borderColor: colors.marketplaceBorder }]}>
      <Feather name="alert-circle" size={15} color={colors.marketplaceBlue} />
      <Text style={[st.errorText, { color: colors.marketplaceNavy }]}>{error}</Text>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  modeRow: { flexDirection: 'row', gap: 10, marginBottom: 2 },
  modeOption: { flex: 1, height: 48, borderWidth: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  modeOptionSelected: {},
  modeText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  fieldGroup: { gap: 7 },
  label: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginLeft: 4 },
  inputShell: { height: 60, borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 16, gap: 12, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, minWidth: 0, paddingVertical: 0, fontFamily: 'Inter_400Regular', fontSize: 14, outlineWidth: 0, backgroundColor: 'transparent' },
  eyeBtn: { paddingHorizontal: 5, paddingVertical: 8 },
  showText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  helperRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginVertical: 1 },
  helperText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, flexWrap: 'wrap', paddingVertical: 4 },
  footerText: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  errorBox: { borderRadius: 12, borderWidth: 1, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { fontFamily: 'Inter_500Medium', fontSize: 12, flex: 1, lineHeight: 17 },
  otpRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 10, marginBottom: 8 },
  otpBox: {
    flex: 1,
    maxWidth: 52,
    height: 60,
    borderRadius: 19,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  otpInput: { fontFamily: 'Inter_700Bold', fontSize: 24, textAlign: 'center', width: '100%', height: '100%', paddingVertical: 0, zIndex: 1 },
  resendRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 28, marginBottom: 4 },
  resendLabel: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  resendTimer: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  link: { fontFamily: 'Inter_700Bold', fontSize: 13 },
});
