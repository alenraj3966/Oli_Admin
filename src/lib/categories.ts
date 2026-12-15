import "server-only";
import { prisma } from "@/lib/prisma";

export type AdminCategory = {
  id: string;
  name: string;
  slug: string;
  blurb: string;
  gradient: string;
  sortOrder: number;
  /** Candles shown on the storefront */
  liveCount: number;
  /** All candles, archived included */
  totalCount: number;
};

export async function listCategories(): Promise<AdminCategory[]> {
  const [rows, live] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } }),
    prisma.product.groupBy({ by: ["categoryId"], where: { isArchived: false }, _count: { _all: true } }),
  ]);
  const liveBy = new Map(live.map((r) => [r.categoryId, r._count._all]));
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    blurb: c.blurb,
    gradient: c.gradient,
    sortOrder: c.sortOrder,
    liveCount: liveBy.get(c.id) ?? 0,
    totalCount: c._count.products,
  }));
}
