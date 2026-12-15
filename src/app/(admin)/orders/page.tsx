import type { Metadata } from "next";
import { OrdersView } from "@/components/orders/OrdersView";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUSES } from "@/lib/constants";
import { istParts } from "@/lib/format";
import { listOrders, orderWhere, parseOrderFilters } from "@/lib/orders";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: PageProps<"/orders">) {
  await requireAdmin();
  const params = await searchParams;
  const filters = parseOrderFilters(params);
  const pageRaw = Number(Array.isArray(params.page) ? params.page[0] : params.page);
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const open = typeof params.open === "string" ? params.open : null;

  const [result, grouped] = await Promise.all([
    listOrders(filters, page),
    // Counts per status for the chips, under every other active filter.
    prisma.order.groupBy({ by: ["orderStatus"], where: orderWhere({ ...filters, status: "ALL" }), _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<(typeof ORDER_STATUSES)[number], number>;
  for (const g of grouped) counts[g.orderStatus] = g._count._all;
  const now = istParts(new Date());

  return (
    <>
      <PageHeader eyebrow="Fulfilment" title="Orders" description="Every storefront checkout lands here in real time. Open an order to ship, deliver or cancel it." />
      <OrdersView
        orders={result.orders}
        total={result.total}
        page={Math.min(page, result.pages)}
        pages={result.pages}
        filters={filters}
        counts={counts}
        initialOpenId={open}
        defaultMonth={`${now.year}-${String(now.month).padStart(2, "0")}`}
      />
    </>
  );
}
