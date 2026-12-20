import type { Property } from '@/lib/properties';

export type SavedCategory = 'All' | 'Houses' | 'Apartments' | 'Plots' | 'Commercial';
export type SavedSort = 'recent' | 'price-low' | 'price-high' | 'area-large';

const categoryTypes: Record<Exclude<SavedCategory, 'All'>, string[]> = {
  Houses: ['house', 'villa', 'duplex', 'townhouse', 'studio'],
  Apartments: ['apartment', 'flat', 'condo'],
  Plots: ['plot', 'agriculture land', 'farm'],
  Commercial: ['commercial', 'shop', 'office', 'plaza', 'building', 'warehouse', 'showroom', 'hotel'],
};

export function filterAndSortSavedProperties(
  properties: readonly Property[],
  category: SavedCategory,
  sort: SavedSort,
): Property[] {
  const filtered = category === 'All'
    ? [...properties]
    : properties.filter((property) => {
        const type = property.type.trim().toLowerCase();
        return categoryTypes[category].some((candidate) => type.includes(candidate));
      });

  if (sort === 'price-low') return filtered.sort((a, b) => a.price - b.price);
  if (sort === 'price-high') return filtered.sort((a, b) => b.price - a.price);
  if (sort === 'area-large') return filtered.sort((a, b) => b.area - a.area);
  return filtered.reverse();
}

export function toggleComparisonSelection(selectedIds: readonly number[], id: number): number[] {
  if (selectedIds.includes(id)) return selectedIds.filter((selectedId) => selectedId !== id);
  if (selectedIds.length >= 3) return [...selectedIds];
  return [...selectedIds, id];
}

export function formatSavedPrice(price: number): string {
  if (price >= 10_000_000) return `PKR ${(price / 10_000_000).toFixed(2).replace(/\.?0+$/, '')} Cr`;
  if (price >= 100_000) return `PKR ${(price / 100_000).toFixed(1).replace(/\.0$/, '')} Lac`;
  return `PKR ${new Intl.NumberFormat('en-PK').format(price)}`;
}
