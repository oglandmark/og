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

test('Home removes its Buy and Rent switch and defaults browsing to Buy', () => {
  assert.doesNotMatch(home, /home-transaction-|switcher:|switchItem:|switchText:/);
  assert.match(home, /const transaction: 'Buy' \| 'Rent' = 'Buy'/);
});

test('Home top discovery structure matches the new header, search, hero, and category order', () => {
  assert.match(home, /testID="home-discovery-top"/);
  assert.match(home, /testID="home-profile-action"/);
  assert.match(home, /onPress=\{\(\) => router\.push\('\/\(tabs\)\/profile' as any\)\}/);
  assert.match(home, /testID="home-messages-action"/);
  assert.match(home, /onPress=\{\(\) => router\.push\('\/\(tabs\)\/messages' as any\)\}/);
  assert.match(home, /<NotificationBell compact \/>/);
  assert.match(home, /testID="home-search-action"[\s\S]*?router\.push\('\/explore'/);
  assert.match(home, /testID="home-filter-action"[\s\S]*?router\.push\('\/explore'/);
  assert.match(home, /source=\{HOME_HERO_IMAGE\}/);
  for (const copy of ['A Brighter Way to Home', 'Discover properties that match your goals.', 'Browse Homes']) {
    assert.ok(home.includes(copy), `hero should include the exact copy: ${copy}`);
  }
  assert.match(home, /testID="home-browse-homes"/);
  assert.match(home, /onPress=\{\(\) => router\.push\(\{[\s\S]*?propertyType: 'House'[\s\S]*?\}\)\}/);
  assert.match(home, /testID="home-property-category-shortcuts"/);
  for (const label of ['For You', 'House', 'Condo', 'Land']) {
    assert.ok(home.includes(`label: '${label}'`), `${label} chip should be present`);
  }
  for (const icon of ['grid', 'home', 'columns', 'map-pin']) {
    assert.ok(home.includes(`icon: '${icon}'`), `${icon} icon should be present on its category chip`);
  }
  assert.match(home, /propertyType: 'Apartment'/);
  assert.match(home, /propertyType: 'Plot,Agriculture Land'/);
  const top = home.slice(home.indexOf('testID="home-discovery-top"'), home.indexOf('testID="home-property-category-shortcuts"'));
  assert.ok(top.indexOf('home-profile-action') < top.indexOf('home-search-action'));
  assert.ok(top.indexOf('home-search-action') < top.indexOf('home-hero-banner'));
  assert.ok(
    home.indexOf('testID="home-property-category-shortcuts"') < home.indexOf('FEATURED PROPERTIES'),
    'the category chips should directly precede Featured Properties',
  );
});

test('Home keeps the live featured list bounded and separate from the new top section', () => {
  assert.match(home, /featuredProps = useMemo\(\(\) => allProps\.filter\(\(p\) => p\.featured\)\.slice\(0, 8\)/);
  assert.match(home, /FEATURED PROPERTIES[\s\S]*?title=\{featuredTitle\}/);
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
