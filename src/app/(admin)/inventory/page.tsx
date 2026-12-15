import type { Metadata } from "next";
import { InventoryView, type InventoryRow } from "@/components/inventory/InventoryView";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { storefrontAsset } from "@/lib/storefront";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage({ searchParams }: PageProps<"/inventory">) {
  await requireAdmin();
  const { low } = await searchParams;
  const variants = await prisma.productVariant.findMany({
    where: { product: { isArchived: false } },
    orderBy: [{ product: { category: { sortOrder: "asc" } } }, { product: { name: "asc" } }, { priceAdjustment: "asc" }],
    select: {
      id: true,
      label: true,
      jarSize: true,
      sku: true,
      stockCount: true,
      priceAdjustment: true,
      product: {
        select: {
          id: true,
          name: true,
          price: true,
          inStock: true,
          imageUrl: true,
          jarColor: true,
          waxColor: true,
          category: { select: { id: true, name: true } },
        },
      },
    },
  });

  const rows: InventoryRow[] = variants.map((v) => ({
    variantId: v.id,
    label: v.label,
    jarSize: v.jarSize,
    sku: v.sku,
    stockCount: v.stockCount,
    price: v.product.price + v.priceAdjustment,
    productId: v.product.id,
    productName: v.product.name,
    productInStock: v.product.inStock,
    imageSrc: storefrontAsset(v.product.imageUrl),
    jarColor: v.product.jarColor,
    waxColor: v.product.waxColor,
    category: v.product.category,
  }));

  return (
    <>
      <PageHeader
        eyebrow="Stock control"
        title="Inventory"
        description="Every jar size of every candle. Changes save instantly and the storefront picks them up straight away."
      />
      <InventoryView rows={rows} initialLowOnly={low === "1"} />
    </>
  );
}
