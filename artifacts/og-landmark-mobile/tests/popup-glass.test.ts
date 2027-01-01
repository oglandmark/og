import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const source = (path: string) =>
  readFileSync(resolve(fileURLToPath(new URL(path, import.meta.url))), 'utf8');

test('shared popup surface uses the Home palette with a light blue-and-gold highlight', () => {
  const popup = source('../components/PopupGlassSurface.tsx');
  assert.match(popup, /colors\.marketplaceSurface/);
  assert.match(popup, /colors\.marketplaceBorder/);
  assert.match(popup, /colors\.marketplaceNavy/);
  assert.match(popup, /colors\.marketplaceBlue/);
  assert.match(popup, /colors\.marketplaceGold/);
  assert.match(popup, /export function popupOptionStyle/);
  assert.match(popup, /<LinearGradient/);
  assert.match(popup, /borderRadius:\s*radius/);
  assert.match(popup, /borderWidth:\s*1/);
  assert.doesNotMatch(popup, /BlurView|expo-blur/);
});

test('shared popup surfaces use motion presets and respect reduced motion', () => {
  const popup = source('../components/PopupGlassSurface.tsx');
  assert.match(popup, /Animated\.View/);
  assert.match(popup, /FadeInDown/);
  assert.match(popup, /FadeInUp/);
  assert.match(popup, /useReducedMotion/);
  assert.match(popup, /motion === 'sheet'/);
  assert.match(popup, /showHandle/);
});

test('all scoped popup screens use the shared glass treatment or glass fullscreen controls', () => {
  const popupFiles = [
    '../components/VisitSchedulerModal.tsx',
    '../components/PlotMeasurementCalculator.tsx',
    '../components/LocationPicker.tsx',
    '../components/PropertyMediaStrip.tsx',
    '../components/PropertyGalleryModal.tsx',
    '../components/ErrorFallback.tsx',
    '../components/AuthScreenUI.tsx',
    '../app/admin/users.tsx',
    '../app/admin/properties.tsx',
    '../app/admin/index.tsx',
    '../app/agent/[id].tsx',
    '../app/project/[id].tsx',
    '../app/property/[id].tsx',
    '../app/(tabs)/saved.tsx',
    '../app/(tabs)/profile.tsx',
    '../app/(tabs)/explore.tsx',
    '../app/(tabs)/index.tsx',
  ];

  for (const path of popupFiles) {
    const file = source(path);
    assert.match(file, /<Modal\b/, `${path} should retain its existing modal`);
    assert.match(
      file,
      /PopupGlassSurface|glassControlStyle|glassCard|glassOverlay|popupOptionStyle|marketplaceSurface/,
      `${path} should use the shared glass surface or glass overlay controls`,
    );
  }
});

test('selectable popup and dropdown options use the Home blue and gold accents', () => {
  for (const path of [
    '../app/(tabs)/explore.tsx',
    '../app/(tabs)/post-ad.tsx',
    '../app/(tabs)/saved.tsx',
    '../components/LocationPicker.tsx',
  ]) {
    const file = source(path);
    assert.match(file, /popupOptionStyle\(colors/, `${path} should use the shared popup option style`);
    assert.match(file, /marketplaceBlue|marketplaceGold/, `${path} should use the Home palette accents`);
  }
  const inventory = source('../app/developer/inventory.tsx');
  assert.match(inventory, /PopupGlassSurface/);
  assert.match(inventory, /popupScrimColor\(colors\)/);
});

test('popup scrims use the dedicated deep-blue scrim token', () => {
  const popup = source('../components/PopupGlassSurface.tsx');
  assert.match(popup, /colors\.popupScrim/);
  assert.match(popup, /shadowColor:\s*colors\.marketplaceNavy/);
});

test('native alerts and text prompts render through the branded app dialog host', () => {
  const host = source('../components/BrandedAlertHost.tsx');
  const layout = source('../app/_layout.tsx');
  assert.match(host, /NativeAlert\.alert\s*=/);
  assert.match(host, /NativeAlert\.prompt\s*=/);
  assert.match(host, /export function showBrandedSuccessAlert/);
  assert.match(host, /variant: 'success'/);
  assert.match(host, /check-circle/);
  assert.match(host, /pendingRequests/);
  assert.match(host, /<Modal/);
  assert.match(host, /PopupGlassSurface/);
  assert.match(host, /motion="sheet"/);
  assert.match(host, /justifyContent: 'flex-end'/);
  assert.match(host, /KeyboardAvoidingView/);
  assert.match(layout, /<BrandedAlertHost\s*\/>/);
});

test('primary actions receive spring feedback without overriding reduced motion', () => {
  const pressable = source('../components/NavyGradientPressable.tsx');
  assert.match(pressable, /useReducedMotion/);
  assert.match(pressable, /withSpring/);
  assert.match(pressable, /useAnimatedStyle/);
});

test('app route groups use transitions on native and web', () => {
  for (const path of [
    '../app/_layout.tsx',
    '../app/(auth)/_layout.tsx',
    '../app/settings/_layout.tsx',
    '../app/developer/_layout.tsx',
    '../app/admin/_layout.tsx',
  ]) {
    const layout = source(path);
    assert.match(layout, /slide_from_right/);
    assert.match(layout, /Platform\.OS === 'web' \? 'fade'/);
  }
  const tabs = source('../app/(tabs)/_layout.tsx');
  assert.match(tabs, /animation: 'fade'/);
});
