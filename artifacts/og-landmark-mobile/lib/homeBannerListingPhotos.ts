import type { ImageSourcePropType } from 'react-native';
import type { Property } from '@/lib/properties';

function uniqueById(properties: readonly Property[]): Property[] {
  const seen = new Set<number>();
  return properties.filter((property) => {
    if (seen.has(property.id)) return false;
    seen.add(property.id);
    return true;
  });
}

/** Interleaves the first displayed photos from Featured and Latest property cards. */
export function selectHomeBannerListingPhotos(
  featuredProperties: readonly Property[],
  latestProperties: readonly Property[],
): ImageSourcePropType[] {
  const featured = uniqueById(featuredProperties);
  const featuredIds = new Set(featured.map(({ id }) => id));
  const latest = uniqueById(latestProperties).filter(({ id }) => !featuredIds.has(id));
  const photos: ImageSourcePropType[] = [];

  for (let index = 0; index < Math.max(featured.length, latest.length); index += 1) {
    for (const property of [featured[index], latest[index]]) {
      if (!property) continue;
      const photo = property.image;
      if (photo) photos.push(photo);
    }
  }

  return photos;
}
