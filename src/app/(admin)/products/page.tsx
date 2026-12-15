import type { Metadata } from "next";
import { ProductsView } from "@/components/products/ProductsView";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/categories";
import { listProducts } from "@/lib/products";

export const metadata: Metadata = { title: "Candles" };

export default async function ProductsPage() {
  await requireAdmin();
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);
  return (
    <>
      <PageHeader eyebrow="Catalogue" title="Candles" description="Add, edit and retire candles. Changes go live on the storefront as soon as you save." />
      <ProductsView
        products={products}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        storefrontUrl={process.env.STOREFRONT_URL?.replace(/\/+$/, "") || null}
      />
    </>
  );
}
