import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import colors from '../constants/colors';

const routeLayout = readFileSync(
  new URL('../app/(tabs)/_layout.tsx', import.meta.url),
  'utf8',
);
const sharedLogo = readFileSync(
  new URL('../components/OGLandmarkLogo.tsx', import.meta.url),
  'utf8',
);
const brandMark = readFileSync(
  new URL('../components/BrandMark.tsx', import.meta.url),
  'utf8',
);
const homeScreen = readFileSync(
  new URL('../app/(tabs)/index.tsx', import.meta.url),
  'utf8',
);
const appConfig = JSON.parse(
  readFileSync(new URL('../app.json', import.meta.url), 'utf8'),
) as {
  expo: {
    assetBundlePatterns?: string[];
    android?: {
      adaptiveIcon?: { backgroundColor?: string };
    };
    androidStatusBar?: {
      barStyle?: string;
      backgroundColor?: string;
    };
    plugins: unknown[];
  };
};
const layout = readFileSync(new URL('../app/_layout.tsx', import.meta.url), 'utf8');
const startupSplash = readFileSync(
  new URL('../components/StartupSplash.tsx', import.meta.url),
  'utf8',
);
const animatedReveal = readFileSync(
  new URL('../components/AnimatedReveal.tsx', import.meta.url),
  'utf8',
);
const splashPlugin = appConfig.expo.plugins.find(
  (plugin): plugin is [
    string,
    { backgroundColor?: string; image?: string; dark?: { backgroundColor?: string; image?: string } },
  ] =>
    Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
);

test('static splash releases the native screen and stays visible for three seconds', () => {
  assert.ok(splashPlugin);
  assert.match(startupSplash, /onLayout=\{handleRootLayout\}/);
  assert.match(startupSplash, /onLoadEnd=\{handleLogoLoadEnd\}/);
  assert.match(startupSplash, /SplashScreen\.hideAsync/);
  assert.match(layout, /splashReady/);
  assert.match(layout, /onSplashReady=\{handleSplashReady\}/);
  assert.match(layout, /STARTUP_SPLASH_DURATION_MS = 3_000/);
  assert.match(layout, /if \(!splashReady\) return;/);
  assert.match(layout, /setSplashDurationElapsed\(true\)/);
  assert.match(layout, /STARTUP_SPLASH_DURATION_MS/);
  assert.match(layout, /!splashDurationElapsed/);
  assert.doesNotMatch(startupSplash, /WebView|iframe|requestAnimationFrame|withRepeat|withTiming/);
  assert.doesNotMatch(startupSplash, /fetch\(|setTimeout\(/);
});

test('Home reveal uses worklet-safe Reanimated easing', () => {
  assert.match(
    animatedReveal,
    /import Animated,\s*\{[\s\S]*\bEasing\b[\s\S]*\}\s*from 'react-native-reanimated'/,
  );
  assert.doesNotMatch(
    animatedReveal,
    /import\s*\{[^}]*\bEasing\b[^}]*\}\s*from 'react-native'/,
  );
});

test('Expo Router keeps Home as the only root route', () => {
  assert.equal(existsSync(new URL('../app/index.tsx', import.meta.url)), false);
  assert.ok(existsSync(new URL('../app/(tabs)/index.tsx', import.meta.url)));
  assert.match(routeLayout, /Tabs/);
  assert.match(layout, /'\(tabs\)'/);
});

test('splash uses the reference blue gradient across the entire screen', () => {
  assert.equal(colors.light.splashBackground, '#004D91');
  assert.equal(colors.light.splashGradientTop, '#004D91');
  assert.equal(colors.light.splashGradientMid, '#013D7C');
  assert.equal(colors.light.splashGradientBottom, '#011748');
  assert.match(startupSplash, /colors=\{\[colors\.splashGradientTop, colors\.splashGradientMid, colors\.splashGradientBottom\]\}/);
  assert.doesNotMatch(startupSplash, /borderRadius|styles\.panel/);
  assert.match(startupSplash, /og-landmark-official-full-white\.png/);
  assert.match(startupSplash, /accessibilityLabel="OG Landmark logo"/);
  assert.match(startupSplash, /StatusBar style="light"/);
  assert.match(startupSplash, /<Svg/);
});

test('native splash uses full-screen blue and the approved navy app icon', () => {
  assert.equal(splashPlugin?.[1].backgroundColor, '#004D91');
  assert.equal(splashPlugin?.[1].dark?.backgroundColor, '#004D91');
  assert.equal(splashPlugin?.[1].image, undefined);
  assert.equal(splashPlugin?.[1].dark?.image, undefined);
  assert.equal(appConfig.expo.androidStatusBar?.barStyle, 'light-content');
  assert.equal(appConfig.expo.androidStatusBar?.backgroundColor, '#004D91');
  assert.equal(appConfig.expo.android?.adaptiveIcon?.backgroundColor, '#001F3F');
  assert.equal(appConfig.expo.assetBundlePatterns?.includes('assets/splash/*'), false);
  assert.equal(existsSync(new URL('../assets/splash/og-landmark-intro.html', import.meta.url)), false);
  assert.equal(existsSync(new URL('../lib/splashHtml.ts', import.meta.url)), false);
});

test('Android navigation bar remains hidden only while the splash is visible', () => {
  assert.match(startupSplash, /void import\('expo-navigation-bar'\)/);
  assert.match(startupSplash, /setVisibilityAsync\('hidden'\)/);
  assert.match(startupSplash, /setVisibilityAsync\('visible'\)/);
  assert.match(startupSplash, /\.catch\(\(\) => undefined\)/);
});

test('the static splash change leaves other official-logo animations intact', () => {
  assert.match(sharedLogo, /source=\{inverse \? LIGHT_MARK : NAVY_MARK\}/);
  assert.match(sharedLogo, /useFocusEffect/);
  assert.match(sharedLogo, /withDelay\(\s*5_000/);
  assert.match(sharedLogo, /withRepeat/);
  assert.match(sharedLogo, /cancelAnimation\(scale\)/);
  assert.match(sharedLogo, /Official OG Landmark logo mark/);
  assert.match(sharedLogo, /og-landmark-official-mark-navy\.png/);
  assert.match(sharedLogo, /og-landmark-official-mark-white\.png/);
  assert.match(brandMark, /source=\{inverse \? LIGHT_WORDMARK : NAVY_WORDMARK\}/);
  assert.match(brandMark, /accessibilityLabel="OG Landmark wordmark"/);
  assert.match(brandMark, /og-landmark-official-wordmark-navy\.png/);
  assert.match(brandMark, /og-landmark-official-wordmark-white\.png/);
  assert.match(brandMark, /flexShrink: 1/);
  assert.match(homeScreen, /testID="home-hero-banner"[\s\S]*?HomeCategoryBannerCarousel/);
  assert.doesNotMatch(homeScreen, /HOME_BRAND_MESSAGE_INTERVAL_MS|home-brand-message-card/);
});

test('shared logo keeps official colors and uses an app-themed shadow surface', () => {
  assert.match(sharedLogo, /source=\{inverse \? LIGHT_MARK : NAVY_MARK\}/);
  assert.doesNotMatch(sharedLogo, /tintColor/);
  assert.match(brandMark, /source=\{inverse \? LIGHT_WORDMARK : NAVY_WORDMARK\}/);
  assert.doesNotMatch(brandMark, /tintColor/);
  assert.match(brandMark, /backgroundColor: inverse \? colors\.marketplaceDrawerHeroGlass : colors\.marketplaceSurface/);
  assert.match(brandMark, /primaryCtaShadowStyle\(colors\)/);
  assert.match(brandMark, /elevated = false/);
  assert.match(homeScreen, /<BrandMark compact elevated \/>/);
});
