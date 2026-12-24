import assert from 'node:assert/strict';
import test from 'node:test';
import { formatPropertyCoordinates, getPropertyCoordinates } from '../lib/propertyCoordinates';

test('structured location coordinates stay authoritative across consumers', () => {
  const coordinates = getPropertyCoordinates({
    lat: 30.8077123,
    lng: 73.4561988,
    location: { latitude: 30.8, longitude: 73.4 },
  });

  assert.deepEqual(coordinates, { latitude: 30.8, longitude: 73.4 });
  assert.equal(formatPropertyCoordinates(coordinates!), '30.8000000, 73.4000000');
});

test('legacy top-level coordinates fill in only when no complete structured pair exists', () => {
  assert.deepEqual(
    getPropertyCoordinates({
      lat: 30.8077123,
      lng: 73.4561988,
      location: { latitude: 30.8 },
    }),
    { latitude: 30.8077123, longitude: 73.4561988 },
  );
});

test('nested location coordinates are used when top-level values are missing', () => {
  assert.deepEqual(
    getPropertyCoordinates({ location: { latitude: 30.8077123, longitude: 73.4561988 } }),
    { latitude: 30.8077123, longitude: 73.4561988 },
  );
});

test('invalid and null-island coordinate pairs are not treated as a pin', () => {
  assert.equal(getPropertyCoordinates({ lat: 0, lng: 0 }), null);
  assert.equal(getPropertyCoordinates({ lat: 91, lng: 73 }), null);
  assert.equal(getPropertyCoordinates({ lat: 30, lng: null }), null);
  assert.equal(getPropertyCoordinates({
    coordinatesProvided: false,
    lat: 30.8094,
    lng: 73.4537,
  }), null);
});

test('map data and edit forms use the same coordinate resolver as property details', async () => {
  const { readFile } = await import('node:fs/promises');
  const [propertyModel, listingStore, detailModel, webExplore, nativeExplore] = await Promise.all([
    readFile(new URL('../lib/properties.ts', import.meta.url), 'utf8'),
    readFile(new URL('../lib/listingsStore.ts', import.meta.url), 'utf8'),
    readFile(new URL('../lib/propertyDetailPresentation.ts', import.meta.url), 'utf8'),
    readFile(new URL('../components/ExploreMapView.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../components/ExploreMapView.native.tsx', import.meta.url), 'utf8'),
  ]);

  assert.match(propertyModel, /const coordinates = getPropertyCoordinates\(ap\)/);
  assert.match(listingStore, /const coordinates = getPropertyCoordinates\(p\)/);
  assert.match(detailModel, /return getPropertyCoordinates\(property\)/);
  assert.match(webExplore, /getPropertyCoordinates\(property\)/);
  assert.match(nativeExplore, /getPropertyCoordinates\(\{/);
});
