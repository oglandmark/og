import type { BannerSlide } from '@/lib/api';

export const HOME_BANNER_CATEGORIES = ['homes', 'commercial', 'agriculture', 'plots', 'projects'] as const;
export type HomeBannerCategory = typeof HOME_BANNER_CATEGORIES[number];
export const HOME_BANNER_SLIDE_LIMIT = 5;

export function selectHomeBannerRecords(records: BannerSlide[]): BannerSlide[] {
  return records
    .filter((banner) => banner.active && HOME_BANNER_CATEGORIES.includes((banner.category ?? '').toLowerCase() as HomeBannerCategory))
    .sort((a, b) => a.order - b.order)
    .slice(0, HOME_BANNER_SLIDE_LIMIT);
}

export function repeatHomeBannerSlides<T extends { id: string | number }>(
  slides: readonly T[],
): Array<Omit<T, 'id'> & { id: string | number }> {
  if (slides.length === 0) return [];

  return Array.from({ length: HOME_BANNER_SLIDE_LIMIT }, (_, index) => {
    const slide = slides[index % slides.length]!;
    return index < slides.length
      ? slide
      : { ...slide, id: `${slide.id}-repeat-${index + 1}` };
  });
}
