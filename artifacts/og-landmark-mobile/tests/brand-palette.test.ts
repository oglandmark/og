import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import colors from '../constants/colors';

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

test('mobile primary actions use branded blue with high-contrast white foreground', () => {
  assert.equal(colors.light.primaryAction, '#0066CC');
  assert.equal(colors.light.primaryActionForeground, '#FFFFFF');
  assert.match(polishedUiSource, /glassControlStyle\(colors,\s*'gold'\)/);
  assert.match(polishedUiSource, /color:\s*colors\.primaryActionForeground/);
});

test('mobile theme uses the six colors from the supplied palette', () => {
  assert.deepEqual(
    [
      colors.light.text,
      colors.light.primary,
      colors.light.action,
      colors.light.primaryAction,
      colors.light.actionSoft,
      colors.light.splashMint,
    ],
    ['#001F3F', '#003366', '#0047AB', '#0066CC', '#3399FF', '#66CCFF'],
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
  assert.match(authSource, /backgroundColor:\s*isNavy\s*\?\s*colors\.action\s*:\s*colors\.primaryAction/);
  assert.match(authSource, /colors\.primaryAction/);
  assert.match(homeBannerSource, /glassControlStyle\(colors,\s*'gold'\)/);
  assert.match(homeBannerSource, /colors\.primaryActionForeground/);
  for (const source of glassCoverageSources) {
    assert.match(source, /glassControlStyle/);
  }
});

test('property card Call action uses the branded blue treatment', () => {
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

test('blue brand roles and semantic destructive states stay distinct', () => {
  assert.equal(colors.light.action, '#0047AB');
  assert.equal(colors.light.teal, '#0066CC');
  assert.equal(colors.light.selectionBorder, '#3399FF');
  assert.equal(colors.light.destructive, '#b94b42');
  assert.equal(colors.light.success, '#0F766E');
  assert.equal(colors.light.warning, '#b9822b');
  assert.equal(colors.light.primaryAction, '#0066CC');
  assert.equal(colors.light.primaryActionForeground, '#FFFFFF');
  assert.match(tabLayoutSource, /tabBarActiveTintColor:\s*colors\.teal/);
});

test('compatibility highlight aliases resolve to the blue brand palette', () => {
  assert.equal(colors.light.gold, '#0066CC');
  assert.equal(colors.light.goldForeground, '#FFFFFF');
  assert.equal(colors.light.splashGold, '#66CCFF');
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
