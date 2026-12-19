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

function opaqueHexBase(color: string) {
  let hex = color.slice(1);
  if (hex.length === 3 || hex.length === 4) {
    hex = [...hex].map((channel) => channel + channel).join('');
  }
  return hex.slice(0, 6).toUpperCase();
}

function rgbBase(color: string) {
  const channels = color.split(',').slice(0, 3).map((channel) => Number.parseFloat(channel.trim()));
  if (channels.length !== 3 || channels.some((channel) => !Number.isFinite(channel))) return null;
  return channels
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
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

function collectMobileSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return collectMobileSourceFiles(path);
    return entry.name.endsWith('.ts') || entry.name.endsWith('.tsx') ? [path] : [];
  });
}

test('mobile primary actions use navy with accessible creamy-white text', () => {
  assert.equal(colors.light.primaryAction, '#001F3F');
  assert.equal(colors.light.primaryActionForeground, '#FFFDF7');
  assert.equal(colors.light.goldForeground, '#FFFDF7');
  assert.ok(contrastRatio(colors.light.primaryActionForeground, colors.light.primaryAction) >= 4.5);
  assert.ok(contrastRatio(colors.light.actionForeground, colors.light.action) >= 4.5);
  assert.match(polishedUiSource, /glassControlStyle\(colors,\s*'gold'\)/);
  assert.match(polishedUiSource, /color:\s*colors\.primaryActionForeground/);
});

test('mobile pages and splash use distinct background colors', () => {
  assert.equal(colors.light.background, '#F8F9FB');
  assert.equal(colors.light.surfaceTint, '#F8F9FB');
  assert.equal(colors.light.card, '#FFFDF7');
  assert.equal(colors.light.secondary, '#FFFDF7');
  assert.equal(colors.light.splashBackground, '#004D91');
  assert.equal(colors.light.splashGradientMid, '#013D7C');
  assert.equal(colors.light.splashGradientBottom, '#011748');
  assert.deepEqual(
    [
      colors.light.text,
      colors.light.primary,
      colors.light.action,
      colors.light.primaryAction,
      colors.light.primaryActionForeground,
      colors.light.gold,
    ],
    ['#001F3F', '#001F3F', '#001F3F', '#001F3F', '#FFFDF7', '#001F3F'],
  );
});

test('mobile UI source uses only approved canvas, card, splash, and brand colors', () => {
  const projectRoot = fileURLToPath(new URL('..', import.meta.url));
  const sourceFiles = ['app', 'components', 'lib', 'constants']
    .flatMap((directory) => collectMobileSourceFiles(join(projectRoot, directory)))
    .filter((path) => !path.endsWith('/lib/splashHtml.ts'));
  const allowedBases = new Set([
    'F8F9FB',
    '004D91',
    '013D7C',
    '011748',
    'F7F2E5',
    'FFFDF7',
    '001F3F',
  ]);

  for (const path of sourceFiles) {
    const source = readFileSync(path, 'utf8');
    for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      const index = match.index ?? 0;
      if (source[index - 1] === '&') continue;
      assert.ok(
        allowedBases.has(opaqueHexBase(match[0])),
        `Unexpected color ${match[0]} in ${path}`,
      );
    }
    for (const match of source.matchAll(/rgba?\(([^)]*)\)/gi)) {
      const base = rgbBase(match[1]!);
      assert.ok(base && allowedBases.has(base), `Unexpected color ${match[0]} in ${path}`);
    }
  }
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

test('property card Call action uses an accessible navy treatment', () => {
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

test('accent and status roles stay within the three-color palette', () => {
  assert.equal(colors.light.action, '#001F3F');
  assert.equal(colors.light.teal, '#001F3F');
  assert.equal(colors.light.selectionBorder, '#001F3F');
  assert.equal(colors.light.destructive, '#001F3F');
  assert.equal(colors.light.success, '#001F3F');
  assert.equal(colors.light.warning, '#001F3F');
  assert.equal(colors.light.primaryAction, '#001F3F');
  assert.equal(colors.light.primaryActionForeground, '#FFFDF7');
  assert.match(tabLayoutSource, /tabBarActiveTintColor:\s*colors\.teal/);
});

test('legacy gold aliases resolve to navy and creamy white', () => {
  assert.equal(colors.light.gold, '#001F3F');
  assert.equal(colors.light.goldForeground, '#FFFDF7');
  assert.equal(colors.light.splashGold, '#001F3F');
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
