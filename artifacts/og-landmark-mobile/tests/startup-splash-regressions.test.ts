import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  prepareSplashHtml,
  resolveSplashAssetUri,
  STARTUP_SPLASH_ANIMATION_DURATION_MS,
  STARTUP_SPLASH_LOAD_TIMEOUT_MS,
} from '../lib/splashHtml';

const appConfig = JSON.parse(
  readFileSync(new URL('../app.json', import.meta.url), 'utf8'),
) as {
  expo: {
    plugins: unknown[];
    assetBundlePatterns?: string[];
    android?: {
      adaptiveIcon?: {
        backgroundColor?: string;
      };
    };
  };
};
const layout = readFileSync(new URL('../app/_layout.tsx', import.meta.url), 'utf8');
const startupSplash = readFileSync(
  new URL('../components/StartupSplash.tsx', import.meta.url),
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
const splashReference = readFileSync(
  new URL('../assets/splash/og-landmark-intro.html', import.meta.url),
  'utf8',
);
const colorTokens = readFileSync(new URL('../constants/colors.ts', import.meta.url), 'utf8');
const splashPlugin = appConfig.expo.plugins.find(
  (plugin): plugin is [
    string,
    {
      backgroundColor?: string;
      image?: string;
      dark?: { backgroundColor?: string; image?: string };
      android?: { drawable?: { icon?: string; darkIcon?: string } };
    },
  ] =>
    Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
);

test('startup goes directly to the complete animation without a pre-animation logo', () => {
  assert.equal(STARTUP_SPLASH_ANIMATION_DURATION_MS, 7000);
  assert.equal(STARTUP_SPLASH_LOAD_TIMEOUT_MS, 3500);
  assert.ok(splashPlugin);
  assert.equal(splashPlugin[1].backgroundColor, '#F7F2E5');
  assert.equal(splashPlugin[1].dark?.backgroundColor, '#F7F2E5');
  assert.equal(appConfig.expo.android?.adaptiveIcon?.backgroundColor, '#F7F2E5');
  assert.equal(splashPlugin[1].image, undefined);
  assert.equal(splashPlugin[1].dark?.image, undefined);
  assert.equal(splashPlugin[1].android?.drawable?.icon, './plugins/splash-transparent.xml');
  assert.equal(splashPlugin[1].android?.drawable?.darkIcon, './plugins/splash-transparent.xml');
  assert.match(layout, /splashDurationElapsed/);
  assert.match(layout, /onAnimationReady=\{handleSplashReady\}/);
  assert.doesNotMatch(layout, /SplashScreen\.hideAsync/);
  assert.match(startupSplash, /onLoadEnd=\{\(\) => reportAnimationReady\(true\)\}/);
  assert.match(startupSplash, /SplashScreen\.hideAsync/);
  assert.match(startupSplash, /const splashHtmlPromise =/);
  assert.doesNotMatch(startupSplash, /OGLandmarkLogo|NativeText|fallbackPulse|fallbackOpacity/);
  assert.doesNotMatch(startupSplash, /onLayout=\{\(\) => void hideNativeSplash\(\)\}/);
  assert.match(startupSplash, /void hideNativeSplash\(\)\.then\(\(\) => \{/);
  assert.doesNotMatch(startupSplash, /ActivityIndicator/);
  assert.doesNotMatch(startupSplash, /fallbackName/);
  assert.match(startupSplash, /readyState && readyState !== 'loading'/);
  assert.ok(appConfig.expo.assetBundlePatterns?.includes('assets/splash/*'));
  assert.match(colorTokens, /background: '#F7F2E5'/);
  assert.match(colorTokens, /teal: '#001F3F'/);
  assert.match(colorTokens, /gold: '#001F3F'/);
  assert.match(colorTokens, /splashBackground: '#F7F2E5'/);
});

test('Expo Router uses the Home tab as the only root route', () => {
  assert.equal(existsSync(new URL('../app/index.tsx', import.meta.url)), false);
  assert.ok(existsSync(new URL('../app/(tabs)/index.tsx', import.meta.url)));
  assert.match(layout, /'\(tabs\)'/);
});

test('startup splash uses the full viewport and hides Android system bars temporarily', () => {
  const preparedHtml = prepareSplashHtml(splashReference);
  assert.match(splashReference, /fonts\.googleapis\.com/);
  assert.doesNotMatch(preparedHtml, /fonts\.googleapis\.com/);
  assert.ok(preparedHtml.includes('const {W,H}=C,k=Math.min(innerWidth/W,innerHeight/H);'));
  assert.doesNotMatch(preparedHtml, /uh=RENDER\?0:56/);
  assert.match(preparedHtml, /window\.startSplashAnimation=\(\)=>/);
  assert.match(preparedHtml, /const E=new Map\(\),\$=id=>/);
  assert.match(preparedHtml, /function build\(f\)\{E\.clear\(\);/);
  assert.match(preparedHtml, /r="\$\{PT\[i\]\.r\}"/);
  assert.doesNotMatch(preparedHtml, /e\.setAttribute\('r',p\.r\);/);
  assert.doesNotMatch(startupSplash, /import \{ NavigationBar \} from 'expo-navigation-bar'/);
  assert.match(startupSplash, /import\('expo-navigation-bar'\)/);
  assert.match(startupSplash, /setVisibilityAsync\('hidden'\)/);
  assert.match(startupSplash, /setVisibilityAsync\('visible'\)/);
  assert.match(startupSplash, /\.catch\(\(\) => undefined\)/);
  assert.match(startupSplash, /hidden=\{Platform\.OS !== 'web'\}/);
});

test('an unavailable Android navigation-bar module cannot block splash startup', () => {
  assert.match(startupSplash, /void import\('expo-navigation-bar'\)[\s\S]*\.catch\(\(\) => undefined\)/);
  assert.match(startupSplash, /Unsupported device\/navigation mode must not prevent app startup/);
});

test('startup animation starts only after the native splash is hidden', () => {
  assert.match(startupSplash, /injectJavaScript\('window\.startSplashAnimation\?\.\(\); true;'\)/);
  assert.match(startupSplash, /SplashScreen\.hideAsync\(\)[\s\S]*startSplashAnimation\(\)/);
});

test('web splash assets use the active preview origin instead of localhost', () => {
  assert.equal(
    resolveSplashAssetUri(
      'http://localhost:18115/assets/splash/og-landmark-intro.html?platform=web&hash=abc123',
      'https://preview.example',
    ),
    'https://preview.example/assets/?unstable_path=.%2Fassets%2Fsplash%2Fog-landmark-intro.html&platform=web&hash=abc123',
  );
});

test('startup splash uses the supplied HTML scene and its complete animation timeline', () => {
  assert.doesNotMatch(layout, /OGLandmarkLogo/);
  assert.ok(existsSync(new URL('../assets/splash/og-landmark-intro.html', import.meta.url)));
  assert.match(splashReference, /const D=7/);
  assert.match(splashReference, /function render\(t\)/);
  assert.match(splashReference, /PT\.forEach/);
  assert.match(splashReference, /requestAnimationFrame\(loop\)/);
  assert.match(startupSplash, /og-landmark-intro\.html/);
  assert.match(startupSplash, /mediaPlaybackRequiresUserAction/);
  assert.match(startupSplash, /srcDoc: html/);
  assert.match(colorTokens, /splashTeal: '#001F3F'/);
  assert.match(colorTokens, /splashGold: '#001F3F'/);
});

test('startup splash uses cream and a monochrome navy logo', () => {
  const preparedHtml = prepareSplashHtml(splashReference);
  const preparedLogo = preparedHtml.slice(
    preparedHtml.indexOf('<g id="logo"'),
    preparedHtml.indexOf('<rect id="fl"'),
  );

  assert.ok(preparedHtml.includes(
    '<radialGradient id="bg" cx=".5" cy=".36" r=".8"><stop offset="0" stop-color="#FFFDF7"/><stop offset=".5" stop-color="#F7F2E5"/><stop offset="1" stop-color="#F7F2E5"/></radialGradient>',
  ));
  assert.ok(preparedHtml.includes('fill="#001F3F">REAL ESTATE</text>'));
  assert.ok(preparedHtml.includes(
    '<linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="30" y1="0" x2="198" y2="0"><stop offset="0" stop-color="#001F3F"/><stop offset=".5" stop-color="#001F3F"/><stop offset="1" stop-color="#001F3F"/></linearGradient>',
  ));
  assert.ok(preparedHtml.includes("wmT('wm','#001F3F','#001F3F')"));
  assert.ok(preparedHtml.includes('stroke="#001F3F" stroke-width="12"/></g>'));
  assert.doesNotMatch(preparedLogo, /#C9A55C|#19C3B1|#7FE0D4/);
  assert.ok(preparedHtml.includes(
    '<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#001F3F"/><stop offset=".55" stop-color="#001F3F"/><stop offset="1" stop-color="#001F3F"/></linearGradient>',
  ));

  const allowedColors = new Set(['F7F2E5', 'FFFDF7', '001F3F']);
  for (const match of preparedHtml.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const index = match.index ?? 0;
    if (preparedHtml[index - 1] === '&') continue;
    let color = match[0].slice(1);
    if (color.length === 3 || color.length === 4) {
      color = [...color].map((channel) => channel + channel).join('');
    }
    assert.ok(allowedColors.has(color.slice(0, 6).toUpperCase()), `Unexpected splash color ${match[0]}`);
  }
  for (const match of preparedHtml.matchAll(/rgba?\(([^)]*)\)/gi)) {
    const channels = match[1]!.split(',').slice(0, 3).map((channel) => Number.parseFloat(channel.trim()));
    const hex = channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('').toUpperCase();
    assert.ok(allowedColors.has(hex), `Unexpected splash color ${match[0]}`);
  }
});

test('shared app logo is navy on light surfaces and white-inverse on dark surfaces', () => {
  assert.match(sharedLogo, /const logoColor = inverse \? colors\.splashWhite : colors\.action/);
  assert.doesNotMatch(sharedLogo, /colors\.splashGold|colors\.splashTeal|colors\.splashMint/);
});

test('startup splash plays once and holds its final frame instead of restarting', () => {
  assert.match(splashReference, /cur=Math\.min\(D,\(now-t0\)\/1000\)/);
  assert.match(splashReference, /if\(cur<D\)requestAnimationFrame\(loop\)/);
  assert.doesNotMatch(splashReference, /\)%D/);
});

test('startup splash removes embedded audio and stays silent', () => {
  const preparedHtml = prepareSplashHtml(splashReference);
  assert.match(preparedHtml, /let snd=false/);
  assert.doesNotMatch(preparedHtml, /<audio id="au"/);
  assert.doesNotMatch(preparedHtml, /data:audio\/mpeg;base64/);
  assert.doesNotMatch(preparedHtml, /<div id="ui">/);
  assert.doesNotMatch(preparedHtml, /\$\('sd'\)\.onclick/);
  assert.doesNotMatch(preparedHtml, /\$\('rp'\)\.onclick/);
  assert.match(startupSplash, /mediaPlaybackRequiresUserAction/);
  assert.doesNotMatch(startupSplash, /allow: 'autoplay; fullscreen'/);
});

test('shared OG and roof mark loops after five focused seconds, including with iOS Reduce Motion enabled', () => {
  assert.match(sharedLogo, /useFocusEffect/);
  assert.match(sharedLogo, /withDelay\(\s*5_000/);
  assert.match(sharedLogo, /withRepeat/);
  assert.match(sharedLogo, /cancelAnimation\(timeline\)/);
  assert.doesNotMatch(sharedLogo, /useReducedMotion/);
  assert.match(sharedLogo, /withSequence\(\s*ReduceMotion\.Never/);
  assert.match(sharedLogo, /withRepeat\([\s\S]*?undefined,\s*ReduceMotion\.Never,\s*\)/);
  assert.match(sharedLogo, /withDelay\([\s\S]*?ReduceMotion\.Never,\s*\)/);
  assert.equal((sharedLogo.match(/reduceMotion: ReduceMotion\.Never/g) || []).length, 2);
  assert.match(sharedLogo, /Platform\.OS === 'web'/);
  assert.match(sharedLogo, /OG Landmark roof and OG logo/);
  assert.match(sharedLogo, /M110 100 A40 40 0 0 0 30 100/);
  assert.match(sharedLogo, /M182\.8 77\.1 A40 40 0 1 0 190 100/);
  assert.match(sharedLogo, /M60 38 L110 5 L160 38/);
  assert.match(sharedLogo, /easedProgress\(timeline\.value, 0\.5, 1\.75\)/);
  assert.match(sharedLogo, /easedProgress\(timeline\.value, 1\.25, 2\.55\)/);
  assert.match(sharedLogo, /easedProgress\(timeline\.value, 2\.45, 3\.1, true\)/);
  assert.match(sharedLogo, /withTiming\(8, \{\s*duration: 8000/);
  assert.match(sharedLogo, /strokeDashoffset/);
  assert.doesNotMatch(sharedLogo, /markPulse|scale: 1 \+ markPulse/);
});

test('Home uses the animated OG mark in its message card without the top wordmark', () => {
  assert.doesNotMatch(homeScreen, /<BrandMark showName compact \/>/);
  assert.match(homeScreen, /<BrandMark showName=\{false\} size="hero" animateOnWeb focused=\{isFocused\} \/>/);
  assert.match(brandMark, /accessibilityLabel="OG Landmark"/);
  assert.match(brandMark, /OG Landmark\s*<\/NativeText>/);
  assert.match(brandMark, /numberOfLines=\{1\}/);
  assert.match(brandMark, /adjustsFontSizeToFit=\{compact\}/);
  assert.match(brandMark, /compactTitle: \{ fontSize: 15/);
  assert.match(brandMark, /flexShrink: 0/);
});

