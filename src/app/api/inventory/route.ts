import type { NextRequest } from "next/server";
import { guardApi } from "@/lib/auth";
import { jsonError, parseJson, serverError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { inventorySchema } from "@/lib/schemas";
import { StockError, applyStockOps } from "@/lib/stock";
import { refreshStorefront } from "@/lib/storefront";

/**
 * PATCH /api/inventory
 *   { variantId, delta: +1 | -1 | n }   — atomic adjust (safe alongside live customer orders)
 *   { variantId, stockCount: n }        — set an exact count
 */
export async function PATCH(request: NextRequest) {
  const denied = await guardApi();
  if (denied) return denied;

  const { data, error } = await parseJson(request, inventorySchema);
  if (error) return error;

  try {
    const [variant] = await prisma.$transaction((tx) =>
      applyStockOps(tx, [
        "delta" in data ? { variantId: data.variantId, delta: data.delta } : { variantId: data.variantId, set: data.stockCount },
      ]),
    );
    const storefrontSynced = await refreshStorefront();
    return Response.json({
      variantId: variant.id,
      stockCount: variant.stockCount,
      productId: variant.productId,
      productInStock: variant.product.inStock,
      storefrontSynced,
    });
  } catch (err) {
    if (err instanceof StockError) return jsonError(err.status, err.message, "STOCK_ERROR");
    return serverError(err, "PATCH /api/inventory");
  }
}
