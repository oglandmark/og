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

test('Home distributes four clearly labeled demos under Featured and four under Latest', () => {
  const home = readMobileFile('app', '(tabs)', 'index.tsx');
  const showcase = readMobileFile('components', 'DemoPropertyShowcase.tsx');

  assert.match(home, /<DemoPropertyShowcase placement="featured"\s*\/>/);
  assert.match(home, /<DemoPropertyShowcase placement="latest"\s*\/>/);
  assert.equal((home.match(/<DemoPropertyShowcase\b/g) ?? []).length, 2);
  assert.doesNotMatch(home, /<DemoPropertyShowcase\s*\/>/);
  assert.match(showcase, /featured: \['houses', 'apartments', 'plots', 'commercial'\]/);
  assert.match(showcase, /latest: \['agriculture', 'farmhouses', 'industrial', 'projects'\]/);
  assert.match(showcase, /Featured examples · not listings/);
  assert.match(showcase, /Latest examples · not listings/);
});

test('Explore shows a separate full preview only on the unfiltered list view, outside live results', () => {
  const explore = readMobileFile('app', '(tabs)', 'explore.tsx');

  assert.match(explore, /<DemoPropertyShowcase placement="explore"\s*\/>/);
  assert.match(explore, /viewMode === 'list'[\s\S]*?filters\.sortBy === 'recommended'[\s\S]*?!searchedPlace[\s\S]*?!mapAreaSearch[\s\S]*?!mapBoundsFilter/);
  assert.match(explore, /data=\{isProjectsMode \? \[\] : \(viewMode === 'list' \? visibleProperties : \[\]\)\}/);
  assert.match(explore, /`\$\{filteredProperties\.length\} properties`/);
  assert.match(explore, /properties=\{filteredProperties\.map/);
  assert.doesNotMatch(explore, /visibleProperties\.concat|filteredProperties\.concat|setAllProperties\([^)]*DemoPropertyShowcase/);
});
