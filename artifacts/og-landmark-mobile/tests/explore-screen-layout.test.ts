import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const explore = readFileSync(new URL('../app/(tabs)/explore.tsx', import.meta.url), 'utf8');
const propertyCard = readFileSync(new URL('../components/PropertyCard.tsx', import.meta.url), 'utf8');
const mapView = readFileSync(new URL('../components/ExploreMapView.tsx', import.meta.url), 'utf8');
const nativeMapView = readFileSync(new URL('../components/ExploreMapView.native.tsx', import.meta.url), 'utf8');
const nativeMapFallback = readFileSync(new URL('../components/ExpoGoMapFallback.tsx', import.meta.url), 'utf8');
const propertyModel = readFileSync(new URL('../lib/properties.ts', import.meta.url), 'utf8');

test('Explore type shortcuts filter live property types and More opens the existing filter sheet', () => {
  for (const type of ['House', 'Apartment', 'Plot', 'Commercial', 'Agriculture Land', 'Shop', 'Office']) {
    assert.ok(explore.includes(`type: '${type}'`), `missing live type shortcut: ${type}`);
  }
  assert.match(explore, /label: 'Agriculture Land', type: 'Agriculture Land'/);
  assert.doesNotMatch(explore, /label: 'Farm houses'/);
  assert.match(explore, /if \(!item\.type\) \{\s*openFilterSheet\('type'\)/);
  assert.match(explore, /propertyTypes: previous\.propertyTypes\.includes\(item\.type\)/);
  assert.match(explore, /testID="explore-quick-video-tour"/);
  assert.match(explore, /testID="explore-quick-new-today"/);
  assert.match(explore, /sortBy: 'newest'/);
  assert.doesNotMatch(explore, /testID="explore-menu"/);
  assert.doesNotMatch(explore, /<Feather name="menu"/);
  assert.match(explore, /testID="explore-save-search"/);
  assert.doesNotMatch(explore, /testID="explore-map-open"/);
});

test('Explore filter sheet uses a premium accessible layout and preserves filter actions', () => {
  assert.match(explore, /<Modal visible=\{open\} animationType="slide" transparent onRequestClose=\{onClose\}/);
  assert.match(explore, /testID="explore-filter-close"/);
  assert.match(explore, /testID="explore-filter-reset"/);
  assert.match(explore, /testID="explore-filter-apply"/);
  assert.match(explore, /Math\.max\(insets\.bottom \+ 10, 24\)/);
  assert.match(explore, /draftResultCount\} matching/);
  assert.match(explore, /accessibilityState=\{\{ expanded: Boolean\(expanded\) \}\}/);
  assert.match(explore, /sectionIcon/);
  assert.match(explore, /glassControlStyle\(colors, draftResultCount > 0 \? 'gold' : 'secondary'\)/);
});

test('Explore map preview reuses the real map component and keeps full-map navigation', () => {
  assert.match(explore, /<ExploreMapView\s+compactPreview/);
  assert.match(explore, /testID="explore-open-full-map"/);
  assert.match(explore, /setViewMode\('map'\);\s*openMapScreen\(\)/);
  assert.match(mapView, /compactPreview\?: boolean/);
  assert.match(mapView, /compactPreview && s\.compactPreview/);
  assert.match(nativeMapView, /compactPreview\?: boolean/);
  assert.match(nativeMapView, /compactPreview && styles\.compactPreview/);
  assert.match(nativeMapView, /showModeControl=\{!compactPreview\}/);
  assert.match(nativeMapView, /showZoomControls=\{!compactPreview\}/);
  assert.match(nativeMapView, /showAreaRadius=\{!compactPreview\}/);
  assert.match(nativeMapView, /!fullScreen && !compactPreview/);
  assert.match(nativeMapView, /darkPriceMarkers=\{compactPreview\}/);
  assert.match(explore, /previewMapWrap: \{ height: 154, borderRadius: 15/);
  assert.match(explore, /previewMapShadow:/);
  assert.match(mapView, /compactPreview: \{\s*height: 154/);
  assert.match(nativeMapView, /compactPreview: \{ height: 154, borderRadius: 14/);
  assert.match(mapView, /compactPreview \|\| mapSearchStyle \? palette\.marketplaceNavy/);
  assert.match(mapView, /\$\{compactPreview \|\| mapSearchStyle \? '' : 'PKR '\}/);
  assert.match(nativeMapFallback, /darkPriceMarkers\?: boolean/);
  assert.match(nativeMapFallback, /darkPriceMarkers = false/);
  assert.match(nativeMapFallback, /props\.showModeControl !== false/);
  assert.match(nativeMapFallback, /props\.showZoomControls !== false/);
  assert.match(nativeMapFallback, /showAreaRadius = true/);
  assert.match(nativeMapFallback, /showAreaRadius === false/);
  assert.match(mapView, /React\.useEffect\(\(\) => \{\s*if \(typeof URL\.createObjectURL/);
  assert.match(mapView, /src=\{blobUrl \?\? 'about:blank'\}/);
  assert.ok(mapView.includes('zoomControl:${!compactPreview}'));
  assert.match(mapView, /compactPreview \? '\.leaflet-overlay-pane path\.leaflet-interactive\{display:none!important;\}'/);
  assert.match(mapView, /L\.circle\(map\.getCenter\(\)/);
});

test('Explore-only cards retain real listing actions and render only supplied verified state', () => {
  assert.match(explore, /exploreCompact/);
  assert.match(propertyCard, /testID=\{`save-property-\$\{property\.id\}`\}/);
  assert.match(propertyCard, /testID=\{`share-property-\$\{property\.id\}`\}/);
  assert.match(propertyCard, /\{!exploreCompact && !savedPresentation && \([\s\S]*?testID=\{`share-property-/);
  assert.match(propertyCard, /testID=\{`video-visit-property-\$\{property\.id\}`\}/);
  assert.match(propertyCard, /property\.verified === true/);
  assert.match(propertyCard, /\{!exploreCompact && !savedPresentation && \([\s\S]*?testID=\{`share-property-/);
  assert.match(propertyModel, /verified:\s+ap\.verified === true \|\| \(ap\.tags \?\? \[\]\)\.some/);
  assert.match(explore, /if \(f\.verifiedOnly && !p\.verified\) return false/);
  assert.match(explore, /TRENDING_SEARCHES\.map/);
  assert.match(explore, /setQuery\(term\)/);
  assert.doesNotMatch(explore, /numColumns=\{2\}/);
  assert.doesNotMatch(explore, /columnWrapperStyle/);
  assert.match(explore, /showImageCounter=\{false\}/);
  assert.match(propertyCard, /exploreCompactImageWrap: \{ height: 176 \}/);
  assert.match(propertyCard, /getCompletePropertyAddress\(property\)/);
  assert.match(propertyCard, /\{completeAddress\}/);
  assert.doesNotMatch(propertyCard, /<View style=\{styles\.exploreLocation\}>\s*<Feather name="map-pin"/);
  assert.match(propertyCard, /getExplorePropertyFacts\(/);
  assert.match(propertyCard, /\{exploreFacts\.map\(\(fact\) =>/);
  assert.match(propertyModel, /ap\.address\?\.trim\(\) \|\| ap\.location\?\.streetAddress\?\.trim\(\)/);
  assert.match(propertyModel, /ap\.location\?\.address\?\.trim\(\) \|\| ap\.location\?\.streetAddress/);
  assert.match(explore, /typeTile: \{ width: '23\.5%', height: 42/);
  assert.match(explore, /filterStatusDot:/);
  assert.match(explore, /sortBtn:\s*\{ flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1/);
  assert.match(explore, /const highlighted = selected \|\| \(item\.type === 'House'/);
  assert.match(explore, /purposeRow:\s*\{ flexDirection: 'row', gap: 4, marginBottom: 7/);
  assert.match(explore, /backgroundColor: selected \? colors\.marketplaceBlue : 'transparent'/);
});
