import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const home = readFileSync(new URL('../app/(tabs)/index.tsx', import.meta.url), 'utf8');
const explore = readFileSync(new URL('../app/(tabs)/explore.tsx', import.meta.url), 'utf8');

test('Home shows the complete Featured Properties title and fixes the known truncated label', () => {
  assert.match(home, /configuredFeaturedTitle\.toLowerCase\(\) === 'featured properti'/);
  assert.match(home, /'Featured Properties'/);
  assert.match(home, /title=\{featuredTitle\}/);
});

test('Home Buy and Rent labels fit on one line without clipping', () => {
  assert.match(home, /<Text\s+numberOfLines=\{1\}\s+adjustsFontSizeToFit/);
  assert.match(home, /\{item\}/);
  assert.match(home, /'Buy', 'Rent'/);
  assert.match(home, /switcher:\s+\{\s*width:\s*196,/);
});

test('Home replaces Find your property with circular photo category shortcuts', () => {
  assert.doesNotMatch(home, /BrowseDiscoveryModule|Find your property/);
  assert.match(home, /testID="home-property-category-shortcuts"/);
  for (const label of ['All', 'House', 'Apartment', 'Plots & Land', 'Agriculture Land']) {
    assert.ok(home.includes(`label: '${label}'`), `${label} shortcut should be present`);
  }
  assert.match(home, /propertyType: 'Plot'/);
  assert.match(home, /propertyType: 'Agriculture Land'/);
  assert.match(home, /categoryShortcutImageFrame: \{ width: 60, height: 60, borderRadius: 30/);
  assert.match(home, /homePropertyShortcuts\.map/);
  assert.ok(
    home.indexOf('<HomeBrandMessageCard') < home.indexOf('home-property-category-shortcuts'),
    'the branded message card should appear above category shortcuts',
  );
  assert.match(home, /colors=\{\[colors\.actionDeep, colors\.primary\]\}/);
});

test('Home removes its top search and keeps the live featured list bounded', () => {
  assert.match(home, /featuredProps = useMemo\(\(\) => allProps\.filter\(\(p\) => p\.featured\)\.slice\(0, 8\)/);
  assert.doesNotMatch(home, /searchRow|searchIconWrap|locationChip|queryRef/);
  assert.doesNotMatch(home, /Search properties|Search rentals/);
  assert.doesNotMatch(home, /const \[query,\s*setQuery\] = useState/);
});

test('Home Agent cards use a smooth loop and retain horizontal drag support', () => {
  const start = home.indexOf('function AgentCarousel');
  const end = home.indexOf('function AgentCard', start);
  assert.ok(start >= 0 && end > start);
  const carousel = home.slice(start, end);
  assert.match(carousel, /withRepeat/);
  assert.match(carousel, /Easing\.linear/);
  assert.match(carousel, /PanResponder\.create/);
  assert.match(carousel, /\[\.\.\.visibleAgents, \.\.\.visibleAgents\]/);
  assert.match(carousel, /if \(!isVisible \|\| visibleAgents\.length < 2\)/);
});

test('Home and Explore avoid duplicate loads and short public-feed polling', () => {
  assert.match(home, /const HOME_REFRESH_INTERVAL_MS = 60_000/);
  assert.match(explore, /const LIVE_REFRESH_INTERVAL_MS = 60_000/);
  assert.match(home, /managedAgentsLoadedRef\.current = true/);
  assert.match(explore, /devProjectsLoadedRef\.current = true/);
  assert.doesNotMatch(home, /setInterval\([^;]*15_000/);
  assert.doesNotMatch(explore, /setInterval\([^;]*15_000/);
});
