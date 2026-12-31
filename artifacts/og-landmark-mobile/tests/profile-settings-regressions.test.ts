import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const base = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, base), 'utf8');

test('profile redesign keeps the existing bottom tab configuration intact', () => {
  const tabs = read('app/(tabs)/_layout.tsx');
  const names = [...tabs.matchAll(/<Tabs\.Screen name="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(names, ['index', 'explore', 'post-ad', 'saved', 'dashboard', 'listings', 'projects', 'leads', 'messages', 'calculator', 'profile']);
  assert.match(tabs, /function AnimatedTabBar/);
  assert.match(tabs, /<BottomTabBar \{\.\.\.props\} \/>/);
  assert.match(tabs, /router\.replace\(POST_AD_LISTING_ROUTE\)/);
  assert.match(tabs, /backgroundColor: `\$\{colors\.surfaceRaised\}F2`/);
  assert.match(tabs, /postIcon:  \{ width: 46/);
  assert.match(tabs, /Inter_500Medium/);
});

test('guest profile keeps six activity rows and six public Settings options on the page', () => {
  const profile = read('app/(tabs)/profile.tsx');
  for (const text of [
    'Favorites', 'Saved Searches', 'Search Alerts', 'Scheduled Visits',
    'My Inquiries', 'Recently Viewed', 'Your Activity', 'Settings',
    'Language', 'Help & Support', 'About OG Landmark', 'Privacy & Security', 'Privacy Policy', 'Terms & Conditions',
    'OG Landmark v1.0 · Guest Mode',
  ]) {
    assert.ok(profile.includes(text), `guest profile is missing ${text}`);
  }
  assert.match(profile, /backgroundColor: colors\.marketplaceCanvas/);
  assert.match(profile, /<LinearGradient/);
  assert.match(profile, /Welcome, Guest/);
  assert.match(profile, /Sign in to unlock/);
  assert.match(profile, /Have a property to sell or rent\?/);
  assert.match(profile, /Post an ad in minutes and reach verified buyers\./);
  assert.match(profile, /setLang\('en'\)/);
  assert.match(profile, /setLang\('ur'\)/);
  const activityItems = profile.match(/const LOCKED_ITEMS:[\s\S]*?\n  \];/)?.[0] ?? '';
  const settingsItems = profile.match(/const SETTINGS_ITEMS:[\s\S]*?\n  \];/)?.[0] ?? '';
  assert.equal((activityItems.match(/^\s+\{ icon:/gm) || []).length, 6);
  assert.equal((settingsItems.match(/^\s+\{ icon:/gm) || []).length, 6);
  for (const route of ['/settings/language', '/settings/help', '/settings/legal?section=about', '/settings/legal?section=security', '/settings/privacy', '/settings/legal?section=legal']) {
    assert.ok(settingsItems.includes(route), `guest Settings is missing ${route}`);
  }
  assert.match(profile, /router\.push\(item\.route as any\)/);
  assert.match(profile, /guest-settings/);
  assert.match(profile, /guestScrollRef\.current\?\.scrollTo\(\{ y: 0, animated: false \}\)/);
  assert.match(profile, /ref=\{scrollRef\}/);
  assert.match(profile, /guest-sign-in/);
  assert.match(profile, /guest-create-account/);
  assert.ok(profile.includes("router.push('/(auth)/login'"));
  assert.ok(profile.includes("router.push('/(auth)/signup'"));
});

test('guest Profile calls to action match the shared button sizing', () => {
  const profile = read('app/(tabs)/profile.tsx');
  const loginStyle = profile.match(/^\s+loginBtn: \{([^}]*)\}/m)?.[1] ?? '';
  const registerStyle = profile.match(/^\s+registerBtn: \{([^}]*)\}/m)?.[1] ?? '';
  for (const style of [loginStyle, registerStyle]) {
    assert.match(style, /borderRadius: 14/);
    assert.match(style, /minHeight: 46/);
    assert.match(style, /width: 270/);
    assert.match(style, /alignSelf: 'center'/);
    assert.match(style, /paddingHorizontal: 20/);
  }
});

test('login and signup use the branded navy-and-blue skyline hero', () => {
  const auth = read('components/AuthScreenUI.tsx');
  const login = read('app/(auth)/login.tsx');
  const signup = read('app/(auth)/signup.tsx');
  assert.match(login, /AuthScreenFrame/);
  assert.match(signup, /AuthScreenFrame/);
  assert.match(auth, /<BrandMark[\s\S]*?inverse[\s\S]*?animateOnWeb/);
  assert.match(auth, /marketplaceBlue/);
  assert.match(auth, /<Path/);
  assert.doesNotMatch(auth, /const HOUSE = require/);
  assert.doesNotMatch(auth, /PALM_TREE|treeSway|treeAnimatedStyle|AnimatedImage/);
});

test('successful login opens Profile while the guest escape remains on Home', () => {
  const login = read('app/(auth)/login.tsx');
  assert.match(
    login,
    /if \(!result\.success\) \{[\s\S]*?return;\s*\}\s*void Haptics\.notificationAsync\(Haptics\.NotificationFeedbackType\.Success\);\s*router\.replace\('\/\(tabs\)\/profile'\);/,
  );
  assert.match(
    login,
    /<Pressable[\s\S]*?onPress=\{\(\) => router\.replace\('\/\(tabs\)'\)\}[\s\S]*?testID="login-continue-as-guest"/,
  );
});

test('Google and Apple sign-in are wired on Login and Sign Up', () => {
  const authUI = read('components/AuthScreenUI.tsx');
  const login = read('app/(auth)/login.tsx');
  const signup = read('app/(auth)/signup.tsx');
  const api = read('lib/api.ts');
  assert.match(authUI, /Google\.useIdTokenAuthRequest/);
  assert.match(authUI, /AppleAuthentication\.signInAsync/);
  assert.match(authUI, /startAppleOAuth\(returnUri\)/);
  assert.match(authUI, /startGoogleOAuth\(googleWebClientId!, returnUri\)/);
  assert.match(authUI, /loginSocial\(payload\)/);
  assert.match(authUI, /profileCompletionRequired/);
  assert.match(login, /providers=\{\['Google', 'Apple'\]\}/);
  assert.match(login, /onAuthenticated=\{\(\) => router\.replace\('\/\(tabs\)\/profile'\)\}/);
  assert.match(signup, /providers=\{\['Google', 'Apple'\]\}/);
  assert.match(signup, /onAuthenticated=\{\(\) => router\.replace\('\/\(tabs\)\/profile'\)\}/);
  assert.match(api, /provider: 'google' \| 'apple'/);
  assert.match(api, /\/api\/auth\/social/);
  assert.doesNotMatch(authUI, /comingSoonProvider|authSocialComingSoon/);
});

test('dedicated mobile actions use reference-sized heights without shrinking fields or rows', () => {
  const getStyle = (file: string, name: string) => {
    const match = read(file).match(new RegExp(`\\b${name}:\\s*\\{([^}]*)\\}`));
    assert.ok(match, `${file} is missing ${name}`);
    return match[1];
  };
  const controls: [string, string, 'height' | 'minHeight', number][] = [
    ['components/AuthScreenUI.tsx', 'primaryButton', 'height', 56],
    ['components/AuthScreenUI.tsx', 'socialButton', 'height', 56],
    ['app/onboarding.tsx', 'continueButton', 'minHeight', 46],
    ['app/post/listing.tsx', 'submitBtn', 'minHeight', 46],
    ['app/(tabs)/post-ad.tsx', 'unitChip', 'height', 46],
    ['app/(tabs)/post-ad.tsx', 'submit', 'height', 46],
    ['app/(tabs)/explore.tsx', 'filterBtn', 'height', 46],
    ['app/(tabs)/explore.tsx', 'mapAction', 'height', 46],
    ['app/(tabs)/profile.tsx', 'settingsButton', 'height', 46],
    ['app/(tabs)/messages.tsx', 'sendBtn', 'height', 46],
    ['components/PropertyGalleryModal.tsx', 'arrowButton', 'height', 46],
    ['app/(tabs)/_layout.tsx', 'postIcon', 'height', 46],
    ['app/(tabs)/projects.tsx', 'fab', 'height', 46],
    ['app/(tabs)/leads.tsx', 'fab', 'height', 46],
  ];
  for (const [file, name, dimension, size] of controls) {
    assert.match(getStyle(file, name), new RegExp(`\\b${dimension}:\\s*${size}\\b`), `${name} should be ${size}px`);
  }

  for (const [file, name] of [
    ['app/(tabs)/explore.tsx', 'filterBtn'],
    ['app/(tabs)/profile.tsx', 'settingsButton'],
    ['app/(tabs)/messages.tsx', 'sendBtn'],
    ['components/PropertyGalleryModal.tsx', 'arrowButton'],
    ['app/(tabs)/_layout.tsx', 'postIcon'],
    ['app/(tabs)/projects.tsx', 'fab'],
    ['app/(tabs)/leads.tsx', 'fab'],
  ]) {
    assert.match(getStyle(file, name), /\bwidth:\s*46\b/, `${name} should stay square`);
  }

  assert.match(getStyle('app/(tabs)/post-ad.tsx', 'dropdownShell'), /\bheight:\s*52\b/);
  assert.match(getStyle('app/(tabs)/profile.tsx', 'activityRow'), /\bminHeight:\s*78\b/);
  assert.match(getStyle('components/PropertyToolsScreen.tsx', 'irrigationItem'), /\bminHeight:\s*48\b/);
});

test('guest and signed-in Profile headers animate the shared logo in web preview', () => {
  const profile = read('app/(tabs)/profile.tsx');
  const brandMark = read('components/BrandMark.tsx');
  assert.equal((profile.match(/<BrandMark animateOnWeb focused=\{profileFocused\} elevated \/>/g) || []).length, 1);
  assert.equal((profile.match(/<BrandMark animateOnWeb focused=\{focused\} elevated \/>/g) || []).length, 1);
  assert.match(profile, /setProfileFocused\(true\)/);
  assert.match(brandMark, /animateOnWeb\?: boolean/);
  assert.match(brandMark, /animateOnWeb=\{animateOnWeb\}/);
  assert.match(brandMark, /focused=\{focused\}/);
});

test('activity and Settings options use a restrained, professional card hierarchy', () => {
  const profile = read('app/(tabs)/profile.tsx');
  const settings = read('app/settings/index.tsx');
  assert.match(profile, /activityLabel: \{ fontFamily: 'Inter_400Regular'/);
  assert.match(profile, /label:\s+\{ fontFamily: 'Inter_500Medium', fontSize: 14 \}/);
  assert.match(profile, /signInPillText: \{ fontFamily: 'Inter_400Regular'/);
  assert.match(profile, /signInPill: \{[^}]*borderWidth: 1/);
  assert.match(settings, /backgroundColor: colors\.surfaceTint/);
  assert.match(settings, /rowTitle: \{ fontFamily: 'Inter_500Medium'/);
  assert.match(settings, /row: \{ minHeight: 72, borderRadius: 17/);
  assert.match(settings, /styles\.row,\s*\{\s*\.\.\.glassControlStyle\(colors,\s*'secondary'\)/);
});

test('web preview loads brand fonts and keeps the tab dock opaque', () => {
  const root = read('app/_layout.tsx');
  const tabs = read('app/(tabs)/_layout.tsx');
  assert.match(root, /const fontDefinitions: Record<string, FontSource> = \{/);
  assert.ok(!root.includes("Platform.OS === 'web' ? {} :"));
  const webBackground = tabs.match(/if \(Platform\.OS === 'web'\) \{([\s\S]*?)\n            \}/);
  assert.ok(webBackground, 'web tab dock background should be defined');
  assert.match(webBackground[1], /backgroundColor: colors\.surfaceRaised/);
});

test('settings home is reachable and retains public, account, notification and deletion actions', () => {
  const profile = read('app/(tabs)/profile.tsx');
  const settings = read('app/settings/index.tsx');
  assert.ok(profile.includes("router.push('/settings'"));
  for (const route of ['/settings/language', '/settings/help', '/settings/legal?section=about', '/settings/legal?section=security', '/settings/privacy', '/settings/legal?section=legal', '/settings/account', '/settings/notifications']) {
    assert.ok(settings.includes(route), `settings home is missing ${route}`);
  }
  for (const behavior of ['registerPushTokenForUser', 'deleteMyAccount', 'clearLocalAccountData', "title: 'Sign Out'", 'settings-delete-account']) {
    assert.ok(settings.includes(behavior), `settings home is missing ${behavior}`);
  }
});

test('signed-in Profile follows the account reference with live completion, activity and account controls', () => {
  const profile = read('app/(tabs)/profile.tsx');

  assert.match(profile, /<BrandMark animateOnWeb focused=\{profileFocused\} elevated \/>/);
  assert.match(profile, /Your property account, in one place/);
  assert.match(profile, /<NotificationBell compact \/>/);
  assert.match(profile, /name="sliders"/);
  assert.match(profile, /testID="profile-avatar-edit"[\s\S]*?router\.push\('\/settings\/account' as any\)/);
  assert.match(profile, /testID="profile-edit-account"/);
  assert.match(profile, /accessibilityRole="progressbar"[\s\S]*?testID="profile-completion-progress"/);
  assert.match(profile, /accessibilityLabel=\{`Add \$\{s\.label\.toLowerCase\(\)\}`\}[\s\S]*?router\.push\('\/settings\/account' as any\)/);
  assert.match(profile, /<Text style=\{\[pc\.percent,[\s\S]*?\{pct\}%/);
  assert.match(profile, /profile-completion-add-/);

  const buyerActivity = profile.match(/\{\/\* Activity stats strip \*\/\}([\s\S]*?)\{\/\* Quick access tiles \*\/\}/)?.[1] ?? '';
  assert.equal((buyerActivity.match(/<Stat /g) ?? []).length, 4);
  assert.match(buyerActivity, /icon="heart"/);
  assert.match(buyerActivity, /icon="message-square"/);
  assert.match(buyerActivity, /icon="calendar"/);
  assert.match(buyerActivity, /icon="eye"/);
  const buyerQuickAccess = profile.match(/\{\/\* Quick access tiles \*\/\}([\s\S]*?)\{\/\* Shortcuts \*\/\}/)?.[1] ?? '';
  assert.equal((buyerQuickAccess.match(/<ActivityTile /g) ?? []).length, 3);
  assert.match(profile, /badge=\{savedIds\.length > 0 \? String\(savedIds\.length\) : undefined\}/);
  assert.match(profile, /menuGroup:\s+\{[^}]*borderRadius:\s*24/);

  assert.match(profile, /testID="profile-menu-language"/);
  assert.match(profile, /testID="profile-language-en"[\s\S]*?setLang\('en'\)/);
  assert.match(profile, /testID="profile-language-ur"[\s\S]*?setLang\('ur'\)/);
  assert.match(profile, /testID="profile-logout"[\s\S]*?handleLogout/);
  assert.match(profile, /const handleLogout = async \(\) => \{\s*await logout\(\);\s*router\.replace\('\/\(auth\)\/login'\);/);
  assert.match(profile, /testID="profile-version"[^>]*>OG Landmark v1\.0/);
});

test('signed-in role shortcuts, Buyer routes, and Admin-only destinations remain available', () => {
  const profile = read('app/(tabs)/profile.tsx');
  for (const route of [
    '/(tabs)/saved', '/my-properties', '/(tabs)/leads', '/(tabs)/projects',
    '/settings/analytics', '/(tabs)/post-ad', '/explore', '/settings/privacy', '/settings/legal?section=legal',
  ]) {
    assert.ok(profile.includes(route), `signed-in Profile is missing ${route}`);
  }
  assert.match(profile, /role === 'agent' && \([\s\S]*?Business Associate Activity[\s\S]*?Leads/);
  assert.match(profile, /role === 'developer' && \([\s\S]*?Developer Activity[\s\S]*?My Projects/);
  assert.match(profile, /role === 'admin' && <>[\s\S]*?Admin Dashboard[\s\S]*?Property Management[\s\S]*?User Management/);
});
