import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (filePath: string) =>
  fs.readFileSync(path.join(process.cwd(), filePath), 'utf8');

test('Google and Apple social login collect verified identity and complete required profile data', () => {
  const authUI = read('components/AuthScreenUI.tsx');
  const api = read('lib/api.ts');
  const authContext = read('context/AuthContext.tsx');
  const login = read('app/(auth)/login.tsx');
  const signup = read('app/(auth)/signup.tsx');

  assert.match(authUI, /Google\.useIdTokenAuthRequest/);
  assert.match(authUI, /const \[googleRequest, googleResponse, promptGoogleAsync\]/);
  assert.match(authUI, /googleResponse\.authentication\?\.idToken \|\| googleResponse\.params\?\.id_token/);
  assert.match(authUI, /googlePromptPending\.current = true/);
  assert.doesNotMatch(authUI, /const idToken = result\.authentication\?\.idToken \|\| result\.params\?\.id_token/);
  assert.match(authUI, /Constants\.appOwnership === 'expo'/);
  assert.match(authUI, /AuthSession\.makeRedirectUri/);
  assert.match(authUI, /startGoogleOAuth\(googleWebClientId!, returnUri\)/);
  assert.match(authUI, /UNCONFIGURED_GOOGLE_CLIENT_ID/);
  assert.match(authUI, /Platform\.OS === 'ios'[\s\S]*?Boolean\(googleIosClientId\)/);
  assert.match(authUI, /EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID_realestate/);
  assert.match(authUI, /Platform\.OS === 'android'[\s\S]*?Boolean\(googleAndroidClientId\)/);
  assert.doesNotMatch(authUI, /EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID_app/);
  assert.match(authUI, /AppleAuthentication\.signInAsync/);
  assert.match(authUI, /Platform\.OS !== 'android' && !isExpoGoPreview/);
  assert.match(authUI, /startAppleOAuth\(returnUri\)/);
  assert.match(authUI, /callbackParams\.get\('error'\) === 'cancelled'/);
  assert.match(authUI, /profileCompletionRequired/);
  assert.match(authUI, /const authPayload = \{ \.\.\.payload, intent \}/);
  assert.match(authUI, /result\.code === 'SOCIAL_ACCOUNT_NOT_FOUND'/);
  assert.match(authUI, /Alert\.alert\([\s\S]*authSocialAccountNotFoundTitle[\s\S]*authSocialSignUpAction[\s\S]*router\.push\('\/\(auth\)\/signup'\)/);
  assert.match(authUI, /showBrandedSuccessAlert\(\{[\s\S]*authSocialLoginSuccessTitle[\s\S]*onContinue: onAuthenticated/);
  assert.doesNotMatch(authUI, /setPendingSocialPayload\(null\);\s*onAuthenticated\(\);/);
  assert.match(authUI, /animationType="fade"/);
  assert.match(authUI, /KeyboardStickyView/);
  assert.match(authUI, /function GoogleBrandMark\(\)/);
  assert.match(authUI, /viewBox="0 0 48 48"/);
  assert.match(authUI, /fill="#4285F4"/);
  assert.match(authUI, /fill="#34A853"/);
  assert.match(authUI, /fill="#FBBC05"/);
  assert.match(authUI, /fill="#EA4335"/);
  assert.doesNotMatch(authUI, /FontAwesome5 name="google"/);
  assert.match(authUI, /keyboardVisible \? 8 : Math\.max\(insets\.bottom, 14\)/);
  assert.match(authUI, /<AuthPrimaryButton[\s\S]*?testID="auth-social-complete"/);
  assert.match(authUI, /ascii-capable-number-pad/);
  assert.match(authUI, /normalizePhoneInput\(value\)/);
  assert.doesNotMatch(authUI, /testID="auth-social-phone"[\s\S]*?returnKeyType="done"/);
  assert.match(authUI, /justifyContent: 'flex-end'/);
  assert.match(authUI, /authSocialProfileEyebrow/);
  assert.match(authUI, /termsAccepted: true/);
  assert.match(authUI, /accessibilityRole="alert"/);
  assert.match(authContext, /loginWithSocial\(payload\)/);
  assert.match(api, /provider: 'google' \| 'apple'/);
  assert.match(api, /\/api\/auth\/social/);
  assert.match(api, /\/api\/auth\/google\/start/);
  assert.match(read('components/BrandedAlertHost.tsx'), /variant: 'success'/);
  assert.match(read('components/BrandedAlertHost.tsx'), /check-circle/);
  assert.match(read('lib/i18n.ts'), /authSocialLoginSuccessMessage:/);
  assert.match(login, /providers=\{\['Google', 'Apple'\]\}/);
  assert.match(signup, /providers=\{\['Google', 'Apple'\]\}/);
  assert.match(login, /intent="login"/);
  assert.match(signup, /intent="signup"/);
  assert.doesNotMatch(authUI, /Coming Soon|authSocialComingSoon/);
});

test('Terms and privacy consent uses one accessible polished control on registration flows', () => {
  const authUI = read('components/AuthScreenUI.tsx');
  const signup = read('app/(auth)/signup.tsx');

  assert.match(signup, /<TermsPrivacyConsent[\s\S]*?testID="signup-terms-consent"/);
  assert.match(authUI, /<TermsPrivacyConsent[\s\S]*?testID="auth-social-terms"/);
  assert.match(authUI, /accessibilityRole="checkbox"/);
  assert.match(authUI, /accessibilityState=\{\{ checked \}\}/);
  assert.match(authUI, /invalid \? colors\.destructive/);
  assert.match(authUI, /termsConsentToggle: \{ width: 44, height: 44/);
  assert.match(authUI, /textDecorationLine: 'underline'/);
  assert.match(authUI, /accessibilityRole="link"/);
});

test('Login and Sign Up use balanced compact and standard spacing', () => {
  const login = read('app/(auth)/login.tsx');
  const signup = read('app/(auth)/signup.tsx');

  assert.match(login, /contentGap=\{compactLogin \? 8 : 10\}/);
  assert.match(signup, /contentGap=\{verificationEmail \? 12 : compactSignup \? 8 : 10\}/);
  assert.match(signup, /inputStack: \{ gap: 12 \}/);
  assert.match(signup, /compactInputStack: \{ gap: 8 \}/);
});
