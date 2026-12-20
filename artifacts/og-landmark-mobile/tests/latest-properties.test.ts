import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { selectLatestProperties } from '../lib/latestProperties';

const home = readFileSync(new URL('../app/(tabs)/index.tsx', import.meta.url), 'utf8');
const propertyCard = readFileSync(new URL('../components/PropertyCard.tsx', import.meta.url), 'utf8');
const properties = [
  { id: 1, createdAt: '2026-01-01T00:00:00Z' },
  { id: 2, createdAt: '2026-03-01T00:00:00Z' },
  { id: 3, createdAt: '2026-03-01T00:00:00Z' },
  { id: 4, isDemo: true },
];

test('mobile Latest uses the newest live listings, with id as a stable tie-breaker', () => {
  assert.deepEqual(
    selectLatestProperties(properties).map(({ id }) => id),
    [3, 2, 1],
  );
});

test('bundled listings remain the Latest fallback only when live listings are unavailable', () => {
  assert.deepEqual(
    selectLatestProperties(properties, true).map(({ id }) => id),
    [4],
  );
});

test('mobile Latest is limited to six properties', () => {
  const many = Array.from({ length: 9 }, (_, id) => ({ id, createdAt: `2026-03-${String(id + 1).padStart(2, '0')}T00:00:00Z` }));
  assert.equal(selectLatestProperties(many).length, 6);
});

test('section titles can wrap instead of clipping beside the View all button', () => {
  assert.match(home, /sectionHeaderContent/);
  assert.match(home, /numberOfLines=\{2\} style=\{\[s\.sectionTitle/);
});

test('Latest cards use a compact PropertyCard and retain Video visit behavior', () => {
  assert.match(home, /<PropertyCard[\s\S]*?property=\{p\}[\s\S]*?homeCompact[\s\S]*?videoVisitPlacement="featured-row"/);
  assert.match(propertyCard, /styles\.featuredActionsOverlay/);
  assert.match(propertyCard, /styles\.videoTourButtonInFeaturedRow/);
  assert.doesNotMatch(propertyCard, /videoVisitPlacement === 'featured-row' && \(property\.featured \|\| hasVideo\) && \(\s*<View style=\{\[styles\.featuredActionRow/);
  assert.match(propertyCard, /accessibilityLabel=\{`Play video visit for \$\{property\.title\}`\}/);
  assert.match(propertyCard, /Linking\.openURL\(`sms:\$\{PUBLIC_CONTACT_PHONE\}`\)/);
  assert.match(propertyCard, /Linking\.openURL\(`tel:\$\{PUBLIC_CONTACT_PHONE_E164\}`\)/);
  assert.match(propertyCard, /publicWhatsAppUrl\(`I am interested in \$\{property\.title\}`\)/);
});

test('Home Latest cards hide gallery arrows and photo counts', () => {
  assert.match(home, /homeCompact[\s\S]*?showGalleryArrows=\{false\}[\s\S]*?showImageCounter=\{false\}[\s\S]*?videoVisitPlacement="featured-row"/);
  assert.match(propertyCard, /images\.length > 1 && showGalleryArrows/);
  assert.match(propertyCard, /images\.length > 1 && showImageCounter/);
  assert.match(propertyCard, /onPanResponderRelease/);
  assert.match(propertyCard, /homeCompactCard: \{ width: 174/);
});
