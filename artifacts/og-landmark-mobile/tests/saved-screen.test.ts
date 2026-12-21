import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Property } from '../lib/properties';
import { filterAndSortSavedProperties, toggleComparisonSelection } from '../lib/savedScreen';

const screen = readFileSync(new URL('../app/(tabs)/saved.tsx', import.meta.url), 'utf8');
const property = (id: number, type: string, price: number, area: number): Property => ({
  id, type, price, area, areaUnit: 'Marla', title: `Listing ${id}`, status: 'For Sale',
  bedrooms: 2, bathrooms: 1, city: 'Okara', address: '', lat: 0, lng: 0,
  description: '', image: 0, gallery: [], agent: '', agentTitle: '', score: 0,
});
const shortlist = [
  property(10, 'House', 8_000_000, 5),
  property(11, 'Apartment', 12_000_000, 3),
  property(12, 'Plot', 4_000_000, 10),
  property(13, 'Commercial', 15_000_000, 8),
];
const typeVariations = [
  'House', 'Villa', 'Duplex', 'Townhouse', 'Studio',
  'Apartment', 'Flat', 'Condo',
  'Plot', 'Agriculture Land', 'Farm',
  'Commercial', 'Shop', 'Office', 'Plaza', 'Building', 'Warehouse', 'Showroom', 'Hotel',
].map((type, index) => property(100 + index, type, index + 1, index + 1));

test('saved shortlist category filters operate on actual property types', () => {
  assert.deepEqual(filterAndSortSavedProperties(shortlist, 'Houses', 'recent').map(({ id }) => id), [10]);
  assert.deepEqual(filterAndSortSavedProperties(shortlist, 'Plots', 'recent').map(({ id }) => id), [12]);
  assert.deepEqual(filterAndSortSavedProperties(shortlist, 'Commercial', 'recent').map(({ id }) => id), [13]);
  assert.deepEqual(
    filterAndSortSavedProperties(typeVariations.slice(0, 5), 'Houses', 'recent').map(({ type }) => type),
    ['Studio', 'Townhouse', 'Duplex', 'Villa', 'House'],
  );
  assert.deepEqual(
    filterAndSortSavedProperties(typeVariations.slice(5, 8), 'Apartments', 'recent').map(({ type }) => type),
    ['Condo', 'Flat', 'Apartment'],
  );
  assert.deepEqual(
    filterAndSortSavedProperties(typeVariations.slice(8, 11), 'Plots', 'recent').map(({ type }) => type),
    ['Farm', 'Agriculture Land', 'Plot'],
  );
  assert.deepEqual(
    filterAndSortSavedProperties(typeVariations.slice(11), 'Commercial', 'recent').map(({ type }) => type),
    ['Hotel', 'Showroom', 'Warehouse', 'Building', 'Plaza', 'Office', 'Shop', 'Commercial'],
  );
});

test('saved shortlist sorts by actual price and area, retaining recent order by default', () => {
  assert.deepEqual(filterAndSortSavedProperties(shortlist, 'All', 'recent').map(({ id }) => id), [13, 12, 11, 10]);
  assert.deepEqual(filterAndSortSavedProperties(shortlist, 'All', 'price-low').map(({ id }) => id), [12, 10, 11, 13]);
  assert.deepEqual(filterAndSortSavedProperties(shortlist, 'All', 'price-high').map(({ id }) => id), [13, 11, 10, 12]);
  assert.deepEqual(filterAndSortSavedProperties(shortlist, 'All', 'area-large').map(({ id }) => id), [12, 13, 10, 11]);
});

test('comparison selection toggles IDs and stops at three saved properties', () => {
  const three = [10, 11, 12];
  assert.deepEqual(toggleComparisonSelection(three, 11), [10, 12]);
  assert.deepEqual(toggleComparisonSelection(three, 13), three);
  assert.deepEqual(toggleComparisonSelection([10, 12], 13), [10, 12, 13]);
});

test('saved screen keeps PropertyCard actions and local comparison interactions wired', () => {
  const propertyCard = readFileSync(new URL('../components/PropertyCard.tsx', import.meta.url), 'utf8');
  assert.match(screen, /<PropertyCard property=\{property\} compact savedPresentation \/>/);
  assert.match(propertyCard, /savedPresentation\?: boolean/);
  assert.match(propertyCard, /!exploreCompact && !savedPresentation/);
  assert.match(screen, /testID=\{`view-saved-property-\$\{property\.id\}`\}/);
  assert.match(screen, /router\.push\(`\/property\/\$\{property\.id\}`\)/);
  assert.match(screen, /testID=\{`compare-property-\$\{property\.id\}`\}/);
  assert.match(screen, /testID="open-property-comparison"/);
  assert.match(screen, /toggleComparisonSelection\(current, id\)/);
  assert.doesNotMatch(screen, /comparisonAPI|comparePropertiesAPI/);
});

test('saved PropertyCard variant uses listing type, verified state, and photo price without generic controls', () => {
  const propertyCard = readFileSync(new URL('../components/PropertyCard.tsx', import.meta.url), 'utf8');
  assert.match(propertyCard, /exploreCompact \|\| savedPresentation \? property\.type : property\.status/);
  assert.match(propertyCard, /\(exploreCompact \|\| savedPresentation\) && property\.verified === true/);
  assert.match(propertyCard, /\(exploreCompact \|\| savedPresentation\) && \(/);
  assert.match(propertyCard, /styles\.savedPriceOverlay/);
  assert.match(propertyCard, /showGalleryArrows && !savedPresentation/);
  assert.match(propertyCard, /showImageCounter && !savedPresentation/);
  assert.match(propertyCard, /!exploreCompact && !savedPresentation && videoVisitPlacement === 'top'/);
  assert.match(propertyCard, /!exploreCompact && !savedPresentation && \(/);
  assert.match(propertyCard, /!savedPresentation && videoVisitPlacement === 'featured-row'/);
  assert.match(propertyCard, /!exploreCompact && !savedPresentation && <View style=\{\[ctaStyles\.row/);
  assert.match(propertyCard, /testID=\{`save-property-\$\{property\.id\}`\}/);
  assert.match(propertyCard, /router\.push\(`\/property\/\$\{property\.id\}`\)/);
});

test('empty-state Explore actions use the supported propertyType route params', () => {
  assert.match(screen, /router\.push\(\{ pathname: '\/explore', params: \{ propertyType \} \}\)/);
  assert.match(screen, /'House'\]/);
  assert.match(screen, /'Apartment'\]/);
  assert.match(screen, /'Plot'\]/);
  assert.match(screen, /'Commercial'\]/);
  assert.match(screen, /testID=\{`saved-empty-explore-\$\{label\.toLowerCase\(\)\}`\}/);
  assert.match(screen, /testID="saved-empty-explore-all"/);
});

test('guest empty Favorites uses the Log In blue gradient and CTA shadow', () => {
  assert.match(screen, /const \{ isLoggedIn \} = useAuth\(\)/);
  assert.match(screen, /isLoggedIn \? \([\s\S]*?NavyGradientSurface/);
  assert.match(screen, /primaryCtaShadowStyle\(colors\)/);
  assert.match(screen, /isLoggedIn \? \([\s\S]*?glassControlStyle\(colors,\s*'action'\)/);
  assert.match(screen, /isLoggedIn \? \([\s\S]*?backgroundColor: colors\.marketplaceNavy/);
});
