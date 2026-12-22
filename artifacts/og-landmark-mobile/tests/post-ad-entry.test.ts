import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { POST_AD_LISTING_ROUTE, shouldOpenPostAdListing } from '../lib/postAdEntry';

const screenSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/post-ad.tsx', import.meta.url))),
  'utf8',
);
const listingSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/post/listing.tsx', import.meta.url))),
  'utf8',
);
const tabLayoutSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/_layout.tsx', import.meta.url))),
  'utf8',
);
const locationPickerSource = readFileSync(
  resolve(fileURLToPath(new URL('../components/LocationPicker.tsx', import.meta.url))),
  'utf8',
);

test('logged-in users open the listing page directly after auth finishes loading', () => {
  assert.equal(shouldOpenPostAdListing(false, true), true);
  assert.equal(POST_AD_LISTING_ROUTE, '/post/listing');
});

test('does not navigate away while auth is still hydrating or the user is signed out', () => {
  assert.equal(shouldOpenPostAdListing(true, true), false);
  assert.equal(shouldOpenPostAdListing(true, false), false);
  assert.equal(shouldOpenPostAdListing(false, false), false);
});

test('guest Post an Ad shows inclusive listing guidance and the three listing steps', () => {
  assert.match(screenSource, /testID="guest-post-ad-screen"/);
  assert.match(screenSource, /Sign in or create an account/);
  assert.match(screenSource, /testID="guest-post-ad-login"/);
  assert.match(screenSource, /testID="guest-post-ad-signup"/);
  assert.match(screenSource, /Reach the right audience/);
  assert.match(screenSource, /Earn the OG Verified badge/);
  assert.match(screenSource, /Free to get started/);
  assert.match(screenSource, /Why list with OG Landmark/);
  assert.match(screenSource, /How it works/);
  assert.match(screenSource, /Add property details/);
  assert.match(screenSource, /Publish your listing/);
  assert.match(screenSource, /publish your listing and connect with verified buyers and tenants/);
  assert.doesNotMatch(screenSource, /Seller account required/);
  assert.match(screenSource, /paddingBottom: tabBarHeight \+ 24/);
});

test('Post an Ad uses focus-based direct navigation instead of rendering a Redirect in the tab', () => {
  assert.match(screenSource, /useFocusEffect/);
  assert.match(screenSource, /router\.replace\(POST_AD_LISTING_ROUTE\)/);
  assert.doesNotMatch(screenSource, /<Redirect\b/);
});

test('signed-in Post an Ad tab taps open the listing route without selecting the tab screen', () => {
  assert.match(
    tabLayoutSource,
    /tabPress:\s*\(event\)\s*=>\s*\{\s*if \(isLoading \|\| !isLoggedIn\) return;\s*event\.preventDefault\(\);\s*router\.replace\(POST_AD_LISTING_ROUTE\);/,
  );
});

test('Post an Ad back and Android hardware back return to Homepage', () => {
  assert.match(listingSource, /const goBack = useCallback\(\(\) => router\.replace\('\/\(tabs\)'\), \[router\]\)/);
  assert.match(listingSource, /onPress=\{goBack\}/);
  assert.match(listingSource, /useFocusEffect\(useCallback\(\(\) => \{\s*if \(Platform\.OS !== 'android'\) return undefined;/);
  assert.match(listingSource, /BackHandler\.addEventListener\('hardwareBackPress', \(\) => \{\s*goBack\(\);\s*return true;/);
  assert.match(listingSource, /return \(\) => subscription\.remove\(\)/);
});

test('property listing wizard uses solid surfaces without glass overlays', () => {
  assert.doesNotMatch(listingSource, /OptionGlassSurface|colors\.glassBorder|colors\.glassOverlay|expo-linear-gradient/);
});

test('Post an Ad form uses a more breathable spacing rhythm', () => {
  assert.match(listingSource, /contentContainerStyle=\{\{ paddingHorizontal: 16, paddingTop: 16,/);
  assert.match(listingSource, /formSection:\s*\{ marginBottom: 16 \}/);
  assert.match(listingSource, /listingHeroCard:\s*\{[^}]*padding: 16, marginBottom: 14, gap: 7/);
  assert.match(listingSource, /qualityCard:\s*\{[^}]*padding: 14, marginBottom: 16, gap: 7/);
  assert.match(listingSource, /sectionHeading:\s*\{[^}]*marginBottom: 10/);
  assert.match(listingSource, /stepSub:\s*\{[^}]*marginBottom: 12/);
  assert.match(listingSource, /function WizField[\s\S]*?<View style=\{\{ marginBottom: 12 \}\}>/);
});

test('Android tab background uses the premium glass blur treatment', () => {
  const androidBackground = tabLayoutSource.match(
    /if \(Platform\.OS === 'android'\) \{([\s\S]*?)\n            \}/,
  );
  assert.ok(androidBackground, 'Android must have a dedicated tab background');
  assert.match(androidBackground[1], /<BlurView/);
  assert.match(androidBackground[1], /blurMethod="dimezisBlurView"/);
  assert.match(androidBackground[1], /backgroundColor: `\$\{colors\.background\}D9`/);
  assert.match(androidBackground[1], /colors\.actionGlassHighlight/);
  assert.match(tabLayoutSource, /borderColor: colors\.glassBorder/);
  assert.match(tabLayoutSource, /backdropFilter: 'blur\(18px\)'/);
  assert.match(tabLayoutSource, /backgroundColor: `\$\{colors\.background\}D6`/);
});

test('the listing form does not mount its native map until the user opens the location picker', () => {
  const guardedMapModal = locationPickerSource.match(/\{mapVisible && \(\s*<Modal[\s\S]*?<\/Modal>\s*\)\}/);
  assert.ok(guardedMapModal, 'the full-screen map modal must only mount while it is visible');
  assert.match(guardedMapModal[0], /<InteractiveMap/);
});

test('full-screen listing map provides branded search, GPS, pin summary, and explicit confirmation', () => {
  const fullScreenMap = locationPickerSource.match(/if \(fullScreen\) \{[\s\S]*?<\/Modal>/)?.[0] ?? '';
  assert.match(fullScreenMap, /animationType="slide"/);
  assert.match(fullScreenMap, /testID="fullscreen-location-search"/);
  assert.match(fullScreenMap, /onSelectSuggestion\(item\)/);
  assert.match(fullScreenMap, /testID="fullscreen-location-gps"/);
  assert.match(fullScreenMap, /onPress=\{\(\) => void getGPS\(\)\}/);
  assert.match(fullScreenMap, /testID="reset-fullscreen-location-pin"/);
  assert.match(fullScreenMap, /testID="cancel-fullscreen-location-map"/);
  assert.match(fullScreenMap, /accessibilityLabel="Confirm location"/);
  assert.match(fullScreenMap, /onChange\(locationToSave\.latitude, locationToSave\.longitude, locationToSave\.fullAddress\)/);
  assert.match(fullScreenMap, /if \(onDone\) onDone\(\);\s*else closeMap\(\);/);
  assert.match(fullScreenMap, /colors\.marketplaceGold/);
  assert.match(fullScreenMap, /glassControlStyle\(colors, 'action'\)/);
});

test('all navigation tabs render full labels with wrapping instead of truncating', () => {
  assert.match(tabLayoutSource, /numberOfLines=\{2\}/);
  assert.equal(
    (tabLayoutSource.match(/tabBarLabel:\s*\(\{\s*color,\s*focused\s*\}\)\s*=>\s*<FullTabLabel/g) ?? []).length,
    10,
    'buyer, professional, and profile tabs must all use the full-label component',
  );
});

test('iOS glass navigation sits lower without changing Android safe-area spacing', () => {
  assert.match(tabLayoutSource, /const isIOS = Platform\.OS === 'ios'/);
  assert.match(tabLayoutSource, /const tabBarPadTop\s*=\s*isIOS \? 12 : 6/);
  assert.match(tabLayoutSource, /const tabBarPadBottom\s*=\s*isWeb \? 30 : isIOS \? insets\.bottom : 6 \+ insets\.bottom/);
  assert.match(tabLayoutSource, /top: isIOS \? 12 : 6/);
  assert.match(tabLayoutSource, /bottom: isWeb \? 8 : isIOS \? insets\.bottom : insets\.bottom \+ 6/);
});
