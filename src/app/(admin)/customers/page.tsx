import type { Metadata } from "next";
import { CustomersView } from "@/components/customers/CustomersView";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { listCustomers } from "@/lib/customers";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage() {
  await requireAdmin();
  const customers = await listCustomers();
  return (
    <>
      <PageHeader eyebrow="Clientele" title="Customers" description="Built from storefront orders and grouped by email address. Spend excludes cancelled orders and failed payments." />
      <CustomersView customers={customers} />
    </>
  );
}
