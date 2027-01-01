export function formatInquiryPrice(price: number | null | undefined): string {
  if (typeof price !== 'number' || !Number.isFinite(price)) return 'Price unavailable';
  if (price >= 10_000_000) return `PKR ${(price / 10_000_000).toFixed(1)} Crore`;
  if (price >= 100_000) return `PKR ${(price / 100_000).toFixed(0)} Lac`;
  return `PKR ${price.toLocaleString()}`;
}
