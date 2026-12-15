/**
 * Jar sizes, mirrored from the storefront's src/lib/sizes.ts — keep the two in sync.
 * A new candle gets one variant per size; variant price and burn time derive from the
 * base (Classic) product exactly as the storefront seed does.
 */
export type JarSize = {
  label: "Petite" | "Classic" | "Grand";
  jarSize: string;
  priceMultiplier: number;
  burnMultiplier: number;
  skuSuffix: string;
};

export const JAR_SIZES: readonly JarSize[] = [
  { label: "Petite", jarSize: "180 g", priceMultiplier: 0.62, burnMultiplier: 0.58, skuSuffix: "P180" },
  { label: "Classic", jarSize: "320 g", priceMultiplier: 1, burnMultiplier: 1, skuSuffix: "C320" },
  { label: "Grand", jarSize: "550 g", priceMultiplier: 1.55, burnMultiplier: 1.6, skuSuffix: "G550" },
];

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** Variant pricing for a base price/burn time, matching the storefront seed. */
export function deriveVariant(size: JarSize, basePrice: number, baseBurnTime: number) {
  // The Classic jar IS the base product: never round its price or burn time.
  if (size.priceMultiplier === 1 && size.burnMultiplier === 1) return { priceAdjustment: 0, burnTime: baseBurnTime };
  return {
    priceAdjustment: roundTo(basePrice * size.priceMultiplier, 50) - basePrice,
    burnTime: Math.max(1, roundTo(baseBurnTime * size.burnMultiplier, 5)),
  };
}

export const skuFor = (slug: string, size: JarSize) => `OL-${slug.toUpperCase()}-${size.skuSuffix}`;
