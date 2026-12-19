import assert from 'node:assert/strict';
import test from 'node:test';
import type { Property } from '../lib/properties';
import { selectHomeBannerListingPhotos } from '../lib/homeBannerListingPhotos';

function property(id: number, image: string): Property {
  return {
    id,
    type: 'House',
    image: { uri: image },
    gallery: [],
    isDemo: false,
  } as unknown as Property;
}

test('banner photos alternate Featured and Latest cards and deduplicate shared listings', () => {
  const featured = [
    property(1, 'featured-1.jpg'),
    property(2, 'featured-2.jpg'),
  ];
  const latest = [
    property(1, 'featured-1.jpg'),
    property(3, 'latest-1.jpg'),
    property(4, 'latest-2.jpg'),
  ];

  assert.deepEqual(
    selectHomeBannerListingPhotos(featured, latest),
    [
      { uri: 'featured-1.jpg' },
      { uri: 'latest-1.jpg' },
      { uri: 'featured-2.jpg' },
      { uri: 'latest-2.jpg' },
    ],
  );
});

test('banner photos use the first image that property cards display', () => {
  const listing = {
    ...property(5, 'cover.jpg'),
    gallery: [{ uri: 'gallery.jpg' }],
  };

  assert.deepEqual(
    selectHomeBannerListingPhotos([listing], []),
    [{ uri: 'cover.jpg' }],
  );
});
