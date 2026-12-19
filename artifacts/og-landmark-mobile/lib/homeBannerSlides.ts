import type { BannerSlide } from '@/lib/api';

export const HOME_BANNER_CATEGORIES = ['homes', 'commercial', 'agriculture', 'plots', 'projects'] as const;
export type HomeBannerCategory = typeof HOME_BANNER_CATEGORIES[number];

export function selectHomeBannerRecords(records: BannerSlide[]): BannerSlide[] {
  return records
    .filter((banner) => banner.active && HOME_BANNER_CATEGORIES.includes((banner.category ?? '').toLowerCase() as HomeBannerCategory))
    .sort((a, b) => a.order - b.order)
    .slice(0, 5);
}
