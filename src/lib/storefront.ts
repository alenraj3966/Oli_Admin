import "server-only";

/**
 * The storefront caches catalogue reads ("use cache" + cacheTag). After the admin changes
 * candles, categories or stock in the shared database, ping the storefront so those
 * caches expire and customers see the change on their next request.
 *
 * Returns true when the storefront confirmed, false if it is not configured or unreachable
 * (the database change itself has already been committed either way).
 */
export async function refreshStorefront(): Promise<boolean> {
  const base = process.env.STOREFRONT_URL?.replace(/\/+$/, "");
  const secret = process.env.REVALIDATE_SECRET;
  if (!base || !secret) return false;
  try {
    const res = await fetch(`${base}/api/revalidate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) console.warn(`[storefront] revalidate responded ${res.status}`);
    return res.ok;
  } catch (err) {
    console.warn("[storefront] revalidate failed:", err instanceof Error ? err.message : err);
    return false;
  }
}

/** Absolute URL for a product image stored as a storefront-relative path (e.g. /images/candles/x.svg). */
export function storefrontAsset(url: string): string {
  if (!url || !url.startsWith("/") || url.startsWith("//")) return url;
  const base = process.env.STOREFRONT_URL?.replace(/\/+$/, "");
  return base ? base + url : url;
}
