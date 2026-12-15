import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { createProductSchema, productSchema } from "@/lib/schemas";
import { JAR_SIZES, type JarSize, deriveVariant, skuFor } from "@/lib/sizes";
import { storefrontAsset } from "@/lib/storefront";
import type { z } from "zod";

const productInclude = {
  category: { select: { id: true, name: true } },
  variants: { orderBy: { priceAdjustment: "asc" } },
  _count: { select: { orderItems: true } },
} satisfies Prisma.ProductInclude;

type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: { id: string; name: string };
  price: number;
  weightGrams: number;
  burnTime: number;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  /** As stored (may be a storefront-relative path or a data URL) */
  imageUrl: string;
  /** Resolved for display in the admin */
  imageSrc: string;
  shortNotes: string;
  jarColor: string;
  waxColor: string;
  isBestseller: boolean;
  inStock: boolean;
  isArchived: boolean;
  totalStock: number;
  orderCount: number;
  variants: { id: string; label: string; jarSize: string; sku: string; price: number; burnTime: number; stockCount: number }[];
  updatedAt: string;
};

export const gramsOf = (weight: string) => {
  const n = parseInt(weight, 10);
  return Number.isFinite(n) && n > 0 ? n : 320;
};

export function toAdminProduct(p: ProductRow): AdminProduct {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    category: p.category,
    price: p.price,
    weightGrams: gramsOf(p.weight),
    burnTime: p.burnTime,
    topNotes: p.topNotes,
    heartNotes: p.heartNotes,
    baseNotes: p.baseNotes,
    imageUrl: p.imageUrl,
    imageSrc: storefrontAsset(p.imageUrl),
    shortNotes: p.shortNotes,
    jarColor: p.jarColor,
    waxColor: p.waxColor,
    isBestseller: p.isBestseller,
    inStock: p.inStock,
    isArchived: p.isArchived,
    totalStock: p.variants.reduce((n, v) => n + v.stockCount, 0),
    orderCount: p._count.orderItems,
    variants: p.variants.map((v) => ({
      id: v.id,
      label: v.label,
      jarSize: v.jarSize,
      sku: v.sku,
      price: p.price + v.priceAdjustment,
      burnTime: v.burnTime,
      stockCount: v.stockCount,
    })),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export async function listProducts(): Promise<AdminProduct[]> {
  const rows = await prisma.product.findMany({
    include: productInclude,
    orderBy: [{ isArchived: "asc" }, { category: { sortOrder: "asc" } }, { name: "asc" }],
  });
  return rows.map(toAdminProduct);
}

export async function getProduct(id: string): Promise<AdminProduct | null> {
  const row = await prisma.product.findUnique({ where: { id }, include: productInclude });
  return row ? toAdminProduct(row) : null;
}

type ProductInput = z.infer<typeof productSchema>;

function productData(d: ProductInput) {
  return {
    name: d.name,
    slug: d.slug,
    description: d.description,
    price: d.price,
    weight: `${d.weightGrams} g`,
    burnTime: d.burnTime,
    topNotes: d.topNotes,
    heartNotes: d.heartNotes,
    baseNotes: d.baseNotes,
    imageUrl: d.imageUrl,
    shortNotes: d.shortNotes,
    jarColor: d.jarColor.toUpperCase(),
    waxColor: d.waxColor.toUpperCase(),
    isBestseller: d.isBestseller,
    categoryId: d.categoryId,
  };
}

/** The Classic jar is the base product, so its displayed size follows the weight entered in the form. */
const jarSizeFor = (size: JarSize, weightGrams: number) => (size.label === "Classic" ? `${weightGrams} g` : size.jarSize);

/** Creates a candle with one variant per jar size (Petite / Classic / Grand). */
export async function createProduct(d: z.infer<typeof createProductSchema>): Promise<AdminProduct> {
  const totalStock = JAR_SIZES.reduce((n, s) => n + (d.stock[s.label] ?? 0), 0);
  const row = await prisma.product.create({
    data: {
      ...productData(d),
      // A candle with no stock in any size is sold out, whatever the toggle says.
      inStock: d.inStock && totalStock > 0,
      variants: {
        create: JAR_SIZES.map((size) => ({
          label: size.label,
          jarSize: jarSizeFor(size, d.weightGrams),
          sku: skuFor(d.slug, size),
          stockCount: d.stock[size.label] ?? 0,
          ...deriveVariant(size, d.price, d.burnTime),
        })),
      },
    },
    include: productInclude,
  });
  return toAdminProduct(row);
}

/**
 * Updates a candle. When the base price or burn time changes, every standard jar size is
 * re-derived so the storefront's variant prices stay in proportion.
 */
export async function updateProduct(id: string, d: ProductInput): Promise<AdminProduct | null> {
  return prisma.$transaction(async (tx) => {
    const current = await tx.product.findUnique({ where: { id }, include: { variants: true } });
    if (!current) return null;

    const totalStock = current.variants.reduce((n, v) => n + v.stockCount, 0);
    await tx.product.update({
      where: { id },
      data: { ...productData(d), inStock: d.inStock && totalStock > 0 && !current.isArchived },
    });

    const rederive = d.price !== current.price || d.burnTime !== current.burnTime;
    for (const v of current.variants) {
      const size = JAR_SIZES.find((s) => s.label === v.label);
      if (!size) continue;
      // The storefront shows the jar's own size, so a weight edit has to reach the Classic jar too.
      const jarSize = size.label === "Classic" ? jarSizeFor(size, d.weightGrams) : v.jarSize;
      if (rederive || jarSize !== v.jarSize) {
        await tx.productVariant.update({
          where: { id: v.id },
          data: { jarSize, ...(rederive ? deriveVariant(size, d.price, d.burnTime) : {}) },
        });
      }
    }

    const row = await tx.product.findUniqueOrThrow({ where: { id }, include: productInclude });
    return toAdminProduct(row);
  });
}

/** Quick toggles from the product table. */
export async function setProductFlags(
  id: string,
  flags: { inStock?: boolean; isBestseller?: boolean; isArchived?: boolean },
): Promise<AdminProduct | null> {
  return prisma.$transaction(async (tx) => {
    const current = await tx.product.findUnique({ where: { id }, include: { variants: { select: { stockCount: true } } } });
    if (!current) return null;
    const totalStock = current.variants.reduce((n, v) => n + v.stockCount, 0);
    const data: Prisma.ProductUpdateInput = {};
    if (flags.isBestseller !== undefined) data.isBestseller = flags.isBestseller;
    if (flags.isArchived !== undefined) {
      data.isArchived = flags.isArchived;
      // Archiving hides the candle and stops sales; restoring brings it back if it has stock.
      data.inStock = !flags.isArchived && totalStock > 0;
    }
    if (flags.inStock !== undefined) {
      if (flags.inStock && totalStock === 0) throw new ProductError("Add stock in Inventory before marking this candle in stock.");
      if (flags.inStock && (flags.isArchived ?? current.isArchived)) throw new ProductError("Restore this candle before putting it on sale.");
      data.inStock = flags.inStock;
    }
    const row = await tx.product.update({ where: { id }, data, include: productInclude });
    return toAdminProduct(row);
  });
}

export class ProductError extends Error {
  constructor(
    message: string,
    public readonly status = 422,
  ) {
    super(message);
    this.name = "ProductError";
  }
}

/**
 * Deletes a candle that has never been ordered. A candle with order history is archived
 * instead, so past receipts (OrderItem → Product/Variant) stay intact.
 */
export async function deleteOrArchiveProduct(id: string): Promise<"deleted" | "archived" | null> {
  return prisma.$transaction(async (tx) => {
    const p = await tx.product.findUnique({ where: { id }, select: { _count: { select: { orderItems: true } } } });
    if (!p) return null;
    if (p._count.orderItems > 0) {
      await tx.product.update({ where: { id }, data: { isArchived: true, inStock: false, isBestseller: false } });
      return "archived";
    }
    await tx.product.delete({ where: { id } }); // variants cascade
    return "deleted";
  });
}
