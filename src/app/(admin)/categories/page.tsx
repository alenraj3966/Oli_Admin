import type { Metadata } from "next";
import { CategoriesView } from "@/components/categories/CategoriesView";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/categories";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireAdmin();
  const categories = await listCategories();
  return (
    <>
      <PageHeader eyebrow="Catalogue" title="Scent categories" description="The scent families customers browse by on the storefront." />
      <CategoriesView categories={categories} />
    </>
  );
}
