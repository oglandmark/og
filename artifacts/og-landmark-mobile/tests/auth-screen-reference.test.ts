import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const authUI = read('components/AuthScreenUI.tsx');
const login = read('app/(auth)/login.tsx');
const signup = read('app/(auth)/signup.tsx');
const forgot = read('app/(auth)/forgot-password.tsx');
const otpEntry = read('components/OtpCodeEntry.tsx');

test('login keeps the reference hero, remembered state, social buttons, and guest entry', () => {
  assert.match(login, /heroTitle=\{tr\('authLoginHeading'\)\}/);
  assert.match(login, /heroArt="landscape"/);
  assert.match(login, /const compactLogin = height < 760/);
  assert.match(login, /const loginSheetTop = compactLogin \? 184 : 270/);
  assert.match(login, /heroCopyTop=\{compactLogin \? 96 : 121\}/);
  assert.match(login, /sheetPaddingTop=\{compactLogin \? 14 : 27\}/);
  assert.match(login, /heroSubtitleWidth=\{compactLogin \? Math\.max\(width - 56, 240\) : 196\}/);
  assert.match(login, /sheetRadius=\{30\}/);
  assert.match(login, /brandTop=\{54\}/);
  assert.match(login, /buttonHeight=\{compactLogin \? 54 : 58\}/);
  assert.match(login, /placeholder="ahmed@email\.com"/);
  assert.match(login, /placeholder="ahmed@email\.com"[\s\S]*placeholderTextColor=\{colors\.marketplaceMuted\}/);
  assert.match(login, /placeholder="••••••••••"/);
  assert.match(login, /contentGap=\{compactLogin \? 8 : 10\}/);
  assert.match(login, /marginTop: 4/);
  assert.doesNotMatch(login, /marginTop: 'auto'/);
  assert.match(login, /accessibilityRole="checkbox"[\s\S]*accessibilityState=\{\{ checked: true \}\}/);
  assert.match(login, /testID="login-forgot-password"/);
  assert.match(login, /providers=\{\['Google', 'Apple'\]\}/);
  assert.match(login, /authLoginSubmit/);
  assert.match(login, /Haptics\.notificationAsync\(Haptics\.NotificationFeedbackType\.Success\);\s*router\.replace\('\/\(tabs\)\/profile'\);/);
  assert.match(login, /onPress=\{\(\) => router\.replace\('\/\(tabs\)'\)\}/);
  assert.match(login, /StatusBar style="light"/);
  assert.match(login, /testID="login-continue-as-guest"/);
  assert.match(login, /guestPressable:\s*\{[^}]*minHeight: 32/);
  assert.match(login, /footerText: \{[^}]*lineHeight: 19/);
  assert.match(authUI, /primaryButtonText: \{[^}]*flexShrink: 1[^}]*includeFontPadding: false[^}]*lineHeight: 24/);
  assert.match(authUI, /primaryButtonFill: \{[^}]*minWidth: 0/);
  assert.match(authUI, /socialLabel: \{[^}]*lineHeight: 20/);
  assert.match(authUI, /RadialGradient/);
  assert.match(authUI, /borderTopLeftRadius: sheetRadius/);
  assert.match(authUI, /colors\.authActionStart/);
  assert.match(authUI, /function GoogleBrandMark\(\)/);
  assert.match(authUI, /fill="#4285F4"/);
  assert.match(authUI, /fill="#34A853"/);
  assert.match(authUI, /fill="#FBBC05"/);
  assert.match(authUI, /fill="#EA4335"/);
  assert.match(authUI, /provider === 'Apple' \?/);
  assert.match(authUI, /name="apple" brand/);
  assert.doesNotMatch(authUI, /name="google" brand/);
  assert.doesNotMatch(authUI, /<Text[^>]*>A<\/Text>/);
  assert.match(authUI, /showArrow = false/);
});

test('login helper links and social labels fit without clipping on narrow screens', () => {
  assert.match(login, /optionsRow:\s*\{[^}]*flexWrap: 'wrap'/);
  assert.match(login, /forgotPressable:\s*\{[^}]*maxWidth: '56%'[^}]*flexShrink: 1/);
  assert.match(login, /rememberRow:\s*\{[^}]*minWidth: 0[^}]*flexShrink: 1/);
  assert.match(login, /footerRow:\s*\{[\s\S]*?flexWrap: 'wrap'/);
  assert.match(login, /guestPressable:\s*\{[^}]*width: '100%'[^}]*alignItems: 'center'/);
  assert.match(authUI, /content:\s*\{[\s\S]*?minWidth: 0/);
  assert.match(authUI, /socialRow:\s*\{[^}]*flexWrap: 'wrap'/);
  assert.match(authUI, /socialButton:\s*\{[^}]*flexBasis: 124[^}]*minWidth: 112/);
  assert.match(authUI, /socialLabel:\s*\{[^}]*flexShrink: 1/);
  assert.match(authUI, /numberOfLines=\{1\}[\s\S]*adjustsFontSizeToFit[\s\S]*minimumFontScale=\{0\.8\}/);
});

test('signup follows the reference field order and keeps the single public User account', () => {
  const name = signup.indexOf('testID="signup-name-input"');
  const phone = signup.indexOf('testID="signup-phone-input"');
  const email = signup.indexOf('testID="signup-email-input"');
  const password = signup.indexOf('testID="signup-password-input"');
  assert.ok(name >= 0 && name < phone && phone < email && email < password);
  assert.match(signup, /role: 'user'/);
  assert.doesNotMatch(signup, /\bBuyer\b|\bOwner\b|\bAgent\b/);
  assert.match(signup, /strengthBars/);
  assert.match(signup, /AuthSocialButtons/);
});

test('forgot password stays email-only and preserves API-backed reset actions', () => {
  assert.match(forgot, /requestPasswordReset\(email\.trim\(\)\.toLowerCase\(\)\)/);
  assert.match(forgot, /await verifyPasswordResetCode\(email\.trim\(\)\.toLowerCase\(\), entered\)/);
  assert.match(forgot, /await verifyPasswordResetCode[\s\S]*setSentCode\(entered\);[\s\S]*setStep\(3\)/);
  assert.match(forgot, /If an account exists for \$\{email\}/);
  assert.match(forgot, /confirmPasswordReset\(email\.trim\(\)\.toLowerCase\(\), sentCode, newPass\)/);
  assert.doesNotMatch(forgot, /Password reset method|Phone reset|st\.modeOption/);
  assert.match(forgot, /If your email is registered, we’ll send a 6-digit reset code/);
  assert.match(forgot, /testID="forgot-password-email"/);
  assert.match(forgot, /We’ll email you a code to reset it/);
  assert.match(forgot, /contact support@oglandmark\.com for help/);
});

test('login keeps the reference landscape while other auth screens use the clean hero', () => {
  assert.match(login, /heroArt="landscape"/);
  assert.doesNotMatch(signup, /heroArt="landscape"/);
  assert.doesNotMatch(forgot, /heroArt="landscape"/);
  assert.match(signup, /sheetRadius=\{30\}/);
  assert.match(forgot, /sheetRadius=\{30\}/);
  assert.match(authUI, /gradientUnits="userSpaceOnUse"/);
  assert.match(authUI, /stroke=\{colors\.marketplaceGold\}/);
  assert.match(authUI, /fill=\{colors\.splashWhite\}/);
});

test('all auth primary actions use the Log In gradient, height, and visible shadow', () => {
  assert.match(authUI, /gradient = 'reference'/);
  assert.match(authUI, /buttonHeight = 58/);
  assert.match(authUI, /styles\.primaryButtonShadow/);
  assert.match(authUI, /boxShadow: `0px 4px 10px/);
  assert.match(authUI, /primaryCtaShadowStyle\(colors\)/);
  assert.match(authUI, /primaryButtonShadow:\s*\{[\s\S]*?borderRadius: 18/);
  assert.equal((login.match(/<AuthPrimaryButton/g) ?? []).length, 1);
  assert.equal((signup.match(/<AuthPrimaryButton/g) ?? []).length, 2);
  assert.equal((forgot.match(/<AuthPrimaryButton/g) ?? []).length, 3);
});

test('password reset OTP keeps six-digit entry, resend timer, and change-email action', () => {
  assert.match(otpEntry, /keyboardType="number-pad"/);
  assert.match(forgot, /autoComplete="one-time-code"/);
  assert.match(forgot, /const countdown =/);
  assert.match(forgot, /testID="forgot-password-resend"/);
  assert.match(forgot, /Wrong email\?/);
  assert.match(forgot, /setCode\(Array\.from\(\{ length: 6 \}/);
});

test('all verification screens use the animated accessible OTP entry', () => {
  const admin = read('app/admin/login.tsx');
  assert.match(signup, /<OtpCodeEntry[\s\S]*autoComplete="one-time-code"/);
  assert.match(forgot, /<OtpCodeEntry[\s\S]*autoComplete="one-time-code"/);
  assert.match(admin, /<OtpCodeEntry[\s\S]*testID="admin-login-otp"/);
  assert.match(admin, /!\/\^\\d\{6\}\$\/\.test\(otp\.trim\(\)\)/);
  assert.match(otpEntry, /FadeInDown\.delay\(index \* 55\)/);
  assert.match(otpEntry, /withSequence\([\s\S]*withSpring/);
  assert.match(otpEntry, /accessibilityHint=\{accessibilityHint\}/);
});
