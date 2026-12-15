import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export class StockError extends Error {
  constructor(
    message: string,
    public readonly status = 409,
  ) {
    super(message);
    this.name = "StockError";
  }
}

export type StockOp = { variantId: string; delta?: number; set?: number };

type Tx = Prisma.TransactionClient;

async function stockTotals(tx: Tx, productIds: string[]) {
  const rows = await tx.productVariant.groupBy({
    by: ["productId"],
    where: { productId: { in: productIds } },
    _sum: { stockCount: true },
  });
  return new Map(rows.map((r) => [r.productId, r._sum.stockCount ?? 0]));
}

/**
 * Applies stock changes inside a transaction and keeps Product.inStock consistent with the
 * storefront's rule: a candle is sold out once every jar size hits zero, and comes back
 * automatically when a sold-out candle is restocked. A candle the admin switched off while
 * it still had stock stays off.
 *
 * Deltas are applied atomically (`increment`/conditional `decrement`), so a customer order
 * placed at the same moment is never overwritten.
 */
export async function applyStockOps(tx: Tx, ops: StockOp[]) {
  const variants = await tx.productVariant.findMany({
    where: { id: { in: ops.map((o) => o.variantId) } },
    select: { id: true, productId: true, label: true },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  const missing = ops.find((o) => !byId.has(o.variantId));
  if (missing) throw new StockError("One of these jar sizes no longer exists.", 404);

  const productIds = [...new Set(variants.map((v) => v.productId))];
  const before = await stockTotals(tx, productIds);

  for (const op of ops) {
    if (op.set !== undefined) {
      await tx.productVariant.update({ where: { id: op.variantId }, data: { stockCount: op.set } });
    } else if (op.delta && op.delta > 0) {
      await tx.productVariant.update({ where: { id: op.variantId }, data: { stockCount: { increment: op.delta } } });
    } else if (op.delta && op.delta < 0) {
      const res = await tx.productVariant.updateMany({
        where: { id: op.variantId, stockCount: { gte: -op.delta } },
        data: { stockCount: { decrement: -op.delta } },
      });
      if (res.count !== 1) throw new StockError(`Not enough ${byId.get(op.variantId)!.label} jars in stock to remove ${-op.delta}.`);
    }
  }

  const after = await stockTotals(tx, productIds);
  const soldOut = productIds.filter((id) => (after.get(id) ?? 0) === 0);
  const restocked = productIds.filter((id) => (before.get(id) ?? 0) === 0 && (after.get(id) ?? 0) > 0);
  if (soldOut.length) {
    await tx.product.updateMany({ where: { id: { in: soldOut } }, data: { inStock: false } });
  }
  if (restocked.length) {
    await tx.product.updateMany({ where: { id: { in: restocked }, isArchived: false }, data: { inStock: true } });
  }

  return tx.productVariant.findMany({
    where: { id: { in: ops.map((o) => o.variantId) } },
    select: { id: true, stockCount: true, productId: true, product: { select: { inStock: true } } },
  });
}
