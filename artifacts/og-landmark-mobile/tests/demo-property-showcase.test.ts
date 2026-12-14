import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const mobileRoot = resolve(import.meta.dirname, '..');
const readMobileFile = (...segments: string[]) =>
  readFileSync(resolve(mobileRoot, ...segments), 'utf8');

test('demo showcase uses all eight original static generated images and remains read-only', () => {
  const showcase = readMobileFile('components', 'DemoPropertyShowcase.tsx');
  const imageNames = [
    'demo-house-generated.jpg',
    'demo-apartment-generated.jpg',
    'demo-plot-generated.jpg',
    'demo-commercial-generated.jpg',
    'demo-agriculture-generated.jpg',
    'demo-farmhouse-generated.jpg',
    'demo-industrial-generated.jpg',
    'demo-project-generated.jpg',
  ];

  for (const imageName of imageNames) {
    assert.ok(showcase.includes(`require('@/assets/images/${imageName}')`), `${imageName} is bundled statically`);
  }
  assert.equal((showcase.match(/\bid: '/g) ?? []).length, 8);
  assert.match(showcase, /Fictional examples only/);
  assert.match(showcase, /ILLUSTRATIVE PRICE/);
  assert.match(showcase, /Preview only · Not for sale/);
  assert.match(showcase, /DEMO PREVIEW · FICTIONAL/);
  assert.doesNotMatch(showcase, /Pressable|Linking|useRouter|toggleSaved/);
});

test('Home keeps all demo examples in one separate sample section', () => {
  const home = readMobileFile('app', '(tabs)', 'index.tsx');
  const showcase = readMobileFile('components', 'DemoPropertyShowcase.tsx');

  assert.match(home, /<DemoPropertyShowcase placement="home"\s*\/>/);
  assert.equal((home.match(/<DemoPropertyShowcase\b/g) ?? []).length, 1);
  assert.doesNotMatch(home, /placement="featured"|placement="latest"/);
  assert.match(showcase, /home: \{ title: 'Sample property categories', count: '8' \}/);
});

test('Explore stacks demo cards vertically in a separate unfiltered preview', () => {
  const explore = readMobileFile('app', '(tabs)', 'explore.tsx');
  const showcase = readMobileFile('components', 'DemoPropertyShowcase.tsx');

  assert.match(explore, /<DemoPropertyShowcase placement="explore" layout="vertical"\s*\/>/);
  assert.match(explore, /viewMode === 'list'[\s\S]*?filters\.sortBy === 'recommended'[\s\S]*?!searchedPlace[\s\S]*?!mapAreaSearch[\s\S]*?!mapBoundsFilter/);
  assert.match(showcase, /cardLayout === 'vertical' \? \(\s*<View style=\{styles\.verticalCards\}/);
  assert.match(showcase, /verticalCard: \{\s*width: '100%',\s*marginRight: 0/);
  assert.match(explore, /data=\{isProjectsMode \? \[\] : \(viewMode === 'list' \? visibleProperties : \[\]\)\}/);
  assert.match(explore, /`\$\{filteredProperties\.length\} properties`/);
  assert.match(explore, /properties=\{filteredProperties\.map/);
  assert.doesNotMatch(explore, /visibleProperties\.concat|filteredProperties\.concat|setAllProperties\([^)]*DemoPropertyShowcase/);
});
