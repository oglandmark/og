import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import colors from '../constants/colors';

const layout = readFileSync(new URL('../app/_layout.tsx', import.meta.url), 'utf8');
const onboarding = readFileSync(new URL('../app/onboarding.tsx', import.meta.url), 'utf8');
const appConfig = JSON.parse(
  readFileSync(new URL('../app.json', import.meta.url), 'utf8'),
) as { expo: { plugins: unknown[] } };
const storage = readFileSync(new URL('../lib/onboarding.ts', import.meta.url), 'utf8');
const home = readFileSync(new URL('../app/(tabs)/index.tsx', import.meta.url), 'utf8');

function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const channels = hex.slice(1).match(/.{2}/g)!.map((channel) => parseInt(channel, 16) / 255);
    const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('first launch shows three onboarding screens after the three-second splash', () => {
  assert.match(layout, /splashReady/);
  assert.match(layout, /onSplashReady=\{handleSplashReady\}/);
  assert.match(layout, /STARTUP_SPLASH_DURATION_MS = 3_000/);
  assert.match(layout, /splashDurationElapsed/);
  assert.match(layout, /getOnboardingCompletion\(\)/);
  assert.match(layout, /!hasCompletedOnboarding[\s\S]*?router\.replace\('\/onboarding'\)/);
  assert.match(onboarding, /markOnboardingComplete\(\)/);
  assert.match(onboarding, /slides\.map/);
  assert.match(onboarding, /key: 'homes'/);
  assert.match(onboarding, /key: 'commercial'/);
  assert.match(onboarding, /key: 'agriculture'/);
  assert.match(onboarding, /assets\/images\/onboarding\/home-pdf\.png/);
  assert.match(onboarding, /assets\/images\/onboarding\/commercial-pdf\.png/);
  assert.match(onboarding, /assets\/images\/onboarding\/agriculture-pdf\.png/);
  assert.doesNotMatch(onboarding, /key: 'community'/);
  for (const copy of [
    'Welcome to Your', 'Perfect Home', 'Villas, houses and apartments you will love, all verified.',
    'Verified homes', 'Houses · Villas · Flats', 'Start Your Visit',
    'Grow with Your', 'Perfect Space', 'Shops, offices and plazas in prime business locations.',
    'Prime locations', 'Shops · Offices · Plazas', 'Next',
    'Invest in Your', 'Perfect Land', 'Farmland and plots with clear papers, ready to grow.',
    'Clear ownership', 'Farmland · Plots · Orchards', 'Get Started',
    'Villas, houses and apartments you will', 'love, all verified.',
    'Shops, offices and plazas in prime', 'business locations.',
    'Farmland and plots with clear papers,', 'ready to grow.',
  ]) assert.ok(onboarding.includes(copy), `Missing onboarding reference copy: ${copy}`);
  assert.match(onboarding, /headline\[isUrdu \? 'ur' : 'en'\]\[0\]\}\{'\\n'\}/);
  assert.match(onboarding, /descriptionLines\.en\.join\('\\n'\)/);
});

test('onboarding uses the current navy and gold brand tokens', () => {
  assert.match(onboarding, /BrandMark compact/);
  assert.match(onboarding, /colors\.marketplaceNavy/);
  assert.match(onboarding, /colors\.marketplaceLightBlue/);
  assert.match(onboarding, /styles\.root, \{ backgroundColor: colors\.marketplaceLightBlue, paddingTop: topInset \}/);
  assert.match(onboarding, /colors\.marketplaceSurface/);
  assert.match(onboarding, /colors\.authHeroTop/);
  assert.match(onboarding, /colors\.authHeroLower/);
  assert.match(onboarding, /colors\.authHeroBottom/);
  assert.match(onboarding, /colors\.splashWhite/);
  assert.match(onboarding, /shadowColor: colors\.shadow/);
  assert.match(onboarding, /statusIcon: 'briefcase'/);
  assert.doesNotMatch(onboarding, /chevron-right/);
  assert.match(onboarding, /BrandMark compact showName=\{false\} focused=\{false\} markSize=\{34\}/);
  assert.match(onboarding, /OG LANDMARK<\/Text>/);
  assert.match(onboarding, /brandWordmark:[\s\S]*fontFamily: 'Inter_700Bold'/);
  assert.match(onboarding, /fontSize: 17,[\s\S]*letterSpacing: 0\.35/);
  assert.equal((onboarding.match(/<NavyGradientPressable/g) ?? []).length, 3);
  assert.doesNotMatch(onboarding, /<Pressable\b/);
  assert.doesNotMatch(onboarding, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(onboarding, /#132A43|rgba\(6, 19, 37/);
});

test('Android onboarding shows its navy gradient behind light system navigation buttons', () => {
  const navigationBarPlugin = appConfig.expo.plugins.find(
    (plugin): plugin is [string, { enforceContrast?: boolean }] =>
      Array.isArray(plugin)
      && plugin[0] === 'expo-navigation-bar'
      && typeof plugin[1] === 'object'
      && plugin[1] !== null,
  );
  assert.equal(navigationBarPlugin?.[1].enforceContrast, false);
  assert.match(onboarding, /Platform\.OS === 'android' && <NavigationBar style="dark" \/>/);
});

test('onboarding slide snapping uses the measured preview viewport width', () => {
  assert.match(onboarding, /layoutMeasurement\.width \|\| pageWidth/);
  assert.match(onboarding, /scrollTo\(\{ x: index \* pageWidth/);
  assert.match(onboarding, /width: pageWidth/);
});

test('Home defaults to Buy and exposes live listing modes', () => {
  assert.doesNotMatch(home, /home-transaction-|switcher:|switchItem:|switchText:/);
  assert.match(home, /useState<'Buy' \| 'Rent' \| 'Plots' \| 'Commercial'>\('Buy'\)/);
  assert.match(home, /testID=\{`home-mode-\$\{mode\.toLowerCase\(\)\}`\}/);
  assert.match(home, /const modeProps = useMemo\(\(\) => allProps\.filter/);
  assert.equal(colors.light.selectionBackground, '#E9F0F9');
  assert.ok(contrastRatio(colors.light.selectionForeground, colors.light.selectionBackground) >= 4.5);
  assert.ok(contrastRatio(colors.light.mutedForeground, colors.light.secondary) >= 4.5);
});

test('onboarding sizes to the safe-area viewport and keeps controls on the wave footer', () => {
  assert.match(onboarding, /pageHeight = Math\.max\(1, height - topInset\)/);
  assert.match(onboarding, /contentHeight = Math\.max\(1, height - topInset - bottomInset\)/);
  assert.match(onboarding, /paddingTop: topInset/);
  assert.doesNotMatch(onboarding, /paddingBottom: bottomInset/);
  assert.match(onboarding, /styles\.header[\s\S]*?styles\.skipButton/);
  assert.match(onboarding, /styles\.footer[\s\S]*?styles\.progressDots[\s\S]*?styles\.continueButton/);
  assert.match(onboarding, /styles\.artwork/);
  assert.match(onboarding, /styles\.copy/);
  assert.match(onboarding, /top: pageHeight \* \(compact \? 0\.10 : 0\.11\)/);
  assert.match(onboarding, /top: pageHeight \* \(compact \? 0\.46 : 0\.47\)/);
  assert.match(onboarding, /width: '170%'/);
  assert.match(onboarding, /left: '-35%'/);
  assert.match(onboarding, /top: '-1\.5%'/);
  assert.match(onboarding, /bottom: pageHeight \* \(compact \? 0\.18 : 0\.19\)/);
  assert.match(onboarding, /bottom: bottomInset \+ 14/);
  assert.match(onboarding, /left: 27,\s*right: 27/);
  assert.match(onboarding, /minHeight: 60/);
  assert.match(onboarding, /minHeight: 42/);
  assert.match(onboarding, /fontSize: 13, lineHeight: 17/);
});

test('onboarding logo header stays below the safe area on all three slides', () => {
  assert.match(onboarding, /paddingTop: topInset/);
  assert.match(onboarding, /<View style=\{styles\.header\}>/);
  assert.doesNotMatch(onboarding, /headerLifted|marginTop:\s*-\d/);
});

test('legacy onboarding controls still complete and route back to Home', () => {
  assert.match(onboarding, /markOnboardingComplete\(\)/);
  assert.match(onboarding, /completeOnboarding/);
  assert.match(storage, /AsyncStorage\.setItem\(ONBOARDING_COMPLETED_KEY, 'true'\)/);
  assert.match(onboarding, /router\.replace\('\/\(tabs\)'\)/);
  assert.ok(existsSync(new URL('../app/(tabs)/index.tsx', import.meta.url)));
});

test('local preview reset clears onboarding only behind the dev web query flag', () => {
  assert.match(storage, /if \(!__DEV__ \|\| Platform\.OS !== 'web' \|\| typeof window === 'undefined'\)/);
  assert.match(storage, /resetOnboardingPreview/);
  assert.match(storage, /AsyncStorage\.removeItem\(ONBOARDING_COMPLETED_KEY\)/);
  assert.match(storage, /window\.history\.replaceState/);
});

test('onboarding is allowed until complete and is redirected to Home afterward', () => {
  assert.match(layout, /const inOnboarding = segments\[0\] === 'onboarding'/);
  assert.match(layout, /if \(inOnboarding\) \{[\s\S]*?if \(hasCompletedOnboarding\)[\s\S]*?router\.replace\('\/\(tabs\)'\)/);
  assert.match(layout, /startupRouteHandled\.current/);
});

test('web RTL direction is set with supported dir props, not invalid style keys', () => {
  assert.match(layout, /dir: isRTL \? 'rtl' : 'ltr'/);
  assert.match(onboarding, /dir: 'ltr'/);
  assert.doesNotMatch(`${layout}\n${onboarding}`, /\bdirection\s*:/);
});
