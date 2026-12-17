import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import colors from '../constants/colors';

function luminance(hex: string) {
  const channels = hex.replace('#', '').match(/.{2}/g)!.map((value) => parseInt(value, 16) / 255);
  const [r, g, b] = channels.map((value) => value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrastRatio(foreground: string, background: string) {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

const polishedUiSource = readFileSync(
  resolve(fileURLToPath(new URL('../components/PolishedUI.tsx', import.meta.url))),
  'utf8',
);
const tabLayoutSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/_layout.tsx', import.meta.url))),
  'utf8',
);
const homeBannerSource = readFileSync(
  resolve(fileURLToPath(new URL('../components/HomeCategoryBannerCarousel.tsx', import.meta.url))),
  'utf8',
);
const postAdSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/post-ad.tsx', import.meta.url))),
  'utf8',
);
const agentFindSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/agent/find.tsx', import.meta.url))),
  'utf8',
);
const agentVisitsSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/agent/visits.tsx', import.meta.url))),
  'utf8',
);
const listingsSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/listings.tsx', import.meta.url))),
  'utf8',
);
const developerProjectSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/developer/create-project.tsx', import.meta.url))),
  'utf8',
);
const propertyDetailSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/property/[id].tsx', import.meta.url))),
  'utf8',
);
const glassCoverageSources = [
  '../app/admin/banners.tsx',
  '../app/admin/index.tsx',
  '../app/admin/properties.tsx',
  '../app/admin/reports.tsx',
  '../app/admin/users.tsx',
  '../app/post/listing.tsx',
  '../app/property/[id].tsx',
  '../app/(tabs)/messages.tsx',
  '../app/(tabs)/post-ad.tsx',
  '../app/(tabs)/profile.tsx',
  '../components/AgentAdminInbox.tsx',
  '../components/AgentProgressPanel.tsx',
  '../components/ErrorFallback.tsx',
  '../components/ExpoGoMapFallback.tsx',
  '../components/GoogleMapCanvas.tsx',
  '../components/MapAreaRange.tsx',
  '../components/MapViewComponent.native.tsx',
  '../components/PromiseSection.tsx',
  '../components/PropertyMediaStrip.tsx',
].map((path) => readFileSync(resolve(fileURLToPath(new URL(path, import.meta.url))), 'utf8'));

function collectTsxSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? collectTsxSources(path) : entry.name.endsWith('.tsx') ? [path] : [];
  });
}

test('mobile primary actions use the requested gold with accessible navy text', () => {
  assert.equal(colors.light.primaryAction, '#D6A33A');
  assert.equal(colors.light.primaryActionForeground, '#001F3F');
  assert.ok(contrastRatio(colors.light.primaryActionForeground, colors.light.primaryAction) >= 4.5);
  assert.ok(contrastRatio(colors.light.actionForeground, colors.light.action) >= 4.5);
  assert.match(polishedUiSource, /glassControlStyle\(colors,\s*'gold'\)/);
  assert.match(polishedUiSource, /color:\s*colors\.primaryActionForeground/);
});

test('mobile theme uses navy, white and gold brand roles', () => {
  assert.equal(colors.light.background, '#F7F2E5');
  assert.equal(colors.light.card, '#FFFDF7');
  assert.equal(colors.light.secondary, '#FFFDF7');
  assert.deepEqual(
    [
      colors.light.text,
      colors.light.primary,
      colors.light.action,
      colors.light.primaryAction,
      colors.light.primaryActionForeground,
      colors.light.gold,
    ],
    ['#001F3F', '#001F3F', '#001F3F', '#D6A33A', '#001F3F', '#D6A33A'],
  );
});

test('shared button controls use solid semantic colors without glass effects', () => {
  const glassSource = readFileSync(
    resolve(fileURLToPath(new URL('../components/glassControls.ts', import.meta.url))),
    'utf8',
  );
  const authSource = readFileSync(
    resolve(fileURLToPath(new URL('../components/AuthScreenUI.tsx', import.meta.url))),
    'utf8',
  );
  assert.match(glassSource, /primaryAction/);
  assert.match(glassSource, /colors\.action/);
  assert.match(glassSource, /colors\.selectionBackground/);
  assert.doesNotMatch(glassSource, /shadowOpacity|shadowRadius|elevation/);
  assert.doesNotMatch(polishedUiSource, /glassHighlightStyle|actionGlassHighlight/);
  assert.match(authSource, /backgroundColor:\s*isNavy\s*\?\s*colors\.actionDeep\s*:\s*colors\.primaryAction/);
  assert.match(authSource, /isNavy\s*\?\s*colors\.primaryForeground\s*:\s*colors\.primaryActionForeground/);
  assert.match(authSource, /colors\.primaryAction/);
  assert.match(homeBannerSource, /glassControlStyle\(colors,\s*'gold'\)/);
  assert.match(homeBannerSource, /colors\.primaryActionForeground/);
  for (const source of glassCoverageSources) {
    assert.match(source, /glassControlStyle/);
  }
});

test('property card Call action uses an accessible gold treatment', () => {
  const propertyCardSource = readFileSync(
    resolve(fileURLToPath(new URL('../components/PropertyCard.tsx', import.meta.url))),
    'utf8',
  );
  assert.match(propertyCardSource, /ctaStyles\.callBtn[\s\S]*?glassControlStyle\(colors,\s*'action'\)/);
  assert.match(propertyCardSource, /ctaStyles\.callTxt,\s*\{\s*color:\s*colors\.actionForeground\s*\}/);
});

test('all mobile UI files with Pressable actions use the shared glass helper', () => {
  const projectRoot = fileURLToPath(new URL('..', import.meta.url));
  const sourceFiles = [
    ...collectTsxSources(join(projectRoot, 'app')),
    ...collectTsxSources(join(projectRoot, 'components')),
  ];
  const primitivePath = join(projectRoot, 'components', 'AnimatedPressable.tsx');
  const interactiveSources = sourceFiles
    .filter((path) => path !== primitivePath)
    .map((path) => ({ path, source: readFileSync(path, 'utf8') }))
    .filter(({ source }) => /<(?:Pressable|TouchableOpacity)\b/.test(source));
  assert.ok(interactiveSources.length > 0, 'expected to find mobile Pressable controls');
  for (const { path, source } of interactiveSources) {
    assert.match(source, /glassControlStyle/, `${path} should use the shared control treatment`);
  }
});

test('navy accent roles and semantic status colors stay distinct', () => {
  assert.equal(colors.light.action, '#001F3F');
  assert.equal(colors.light.teal, '#001F3F');
  assert.equal(colors.light.selectionBorder, '#001F3F');
  assert.equal(colors.light.destructive, '#b94b42');
  assert.equal(colors.light.success, '#0F766E');
  assert.equal(colors.light.warning, '#b9822b');
  assert.equal(colors.light.primaryAction, '#D6A33A');
  assert.equal(colors.light.primaryActionForeground, '#001F3F');
  assert.match(tabLayoutSource, /tabBarActiveTintColor:\s*colors\.teal/);
});

test('gold aliases resolve to the shared brand accent', () => {
  assert.equal(colors.light.gold, '#D6A33A');
  assert.equal(colors.light.goldForeground, '#001F3F');
  assert.equal(colors.light.splashGold, '#D6A33A');
});

test('selected mobile choices keep dark labels on light surfaces and clear switch states', () => {
  assert.match(postAdSource, /agriUnit === u \? colors\.selectionForeground/);
  assert.match(postAdSource, /sel \? colors\.selectionForeground : colors\.foreground/);
  assert.match(postAdSource, /sel \? colors\.selectionForeground : colors\.mutedForeground/);
  assert.match(postAdSource, /tehsil === t \? colors\.selectionForeground/);
  assert.doesNotMatch(postAdSource, /sel \? '#ffffff'/);
  assert.match(agentFindSource, /verifiedOnly \? colors\.selectionForeground/);
  assert.match(agentVisitsSource, /tab === t \? colors\.selectionForeground : colors\.border/);
  assert.match(agentVisitsSource, /tab === t \? colors\.primaryForeground : colors\.mutedForeground/);
  assert.match(listingsSource, /activeTab === t \? colors\.selectionForeground : colors\.border/);
  assert.match(listingsSource, /activeTab === t \? colors\.primaryForeground : colors\.mutedForeground/);
  assert.match(developerProjectSource, /glassControlStyle\(colors,\s*value \? 'action' : 'secondary'\)/);
  assert.match(
    propertyDetailSource,
    /<Text style=\{\[styles\.detailMapActionText,\s*\{\s*color:\s*colors\.selectionForeground\s*\}\]\}>Get Directions<\/Text>/,
  );
});
