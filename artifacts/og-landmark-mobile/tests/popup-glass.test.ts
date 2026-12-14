import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const source = (path: string) =>
  readFileSync(resolve(fileURLToPath(new URL(path, import.meta.url))), 'utf8');

test('shared popup surface uses semantic glass tokens and a readable static highlight', () => {
  const popup = source('../components/PopupGlassSurface.tsx');
  assert.match(popup, /colors\.glassCard/);
  assert.match(popup, /colors\.glassBorder/);
  assert.match(popup, /<LinearGradient/);
  assert.match(popup, /colors\.glassOverlay/);
  assert.match(popup, /borderWidth:\s*1/);
  assert.doesNotMatch(popup, /BlurView|expo-blur/);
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
    '../app/(tabs)/profile.tsx',
    '../app/(tabs)/explore.tsx',
    '../app/(tabs)/index.tsx',
  ];

  for (const path of popupFiles) {
    const file = source(path);
    assert.match(file, /<Modal\b/, `${path} should retain its existing modal`);
    assert.match(
      file,
      /PopupGlassSurface|glassControlStyle|glassCard|glassOverlay/,
      `${path} should use the shared glass surface or glass overlay controls`,
    );
  }
});

test('popup scrims use the dedicated deep-blue scrim token', () => {
  const popup = source('../components/PopupGlassSurface.tsx');
  assert.match(popup, /colors\.popupScrim/);
  assert.match(popup, /shadowColor:\s*colors\.shadow/);
});
