import type { Metadata } from "next";
import { AlertTriangle, ArrowRight, IndianRupee, PackageOpen, ShoppingBag } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { MonthlyAnalytics } from "@/components/dashboard/MonthlyAnalytics";
import { OrderStatusBadge, PaymentBadge, StockBadge } from "@/components/ui/Badges";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { getDashboard } from "@/lib/dashboard";
import { formatDateTime, inr, istParts, plural } from "@/lib/format";

export const metadata: Metadata = { title: "Overview" };

function Kpi({ label, value, sub, icon, href, tone = "crimson" }: { label: string; value: string; sub: ReactNode; icon: ReactNode; href: string; tone?: "crimson" | "gold" | "warning" }) {
  const ring = tone === "gold" ? "bg-[#FBF3DF] text-gold-ink" : tone === "warning" ? "bg-warning-bg text-warning" : "bg-crimson/10 text-crimson";
  return (
    <Link href={href} className="card group flex items-start gap-4 p-5 transition-shadow hover:shadow-luxe">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${ring}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[.66rem] font-semibold uppercase tracking-[.16em] text-muted">{label}</p>
        <p className="mt-1 font-serif text-[2rem] leading-none text-crimson-deep tabular-nums">{value}</p>
        <p className="mt-1.5 text-xs text-muted">{sub}</p>
      </div>
    </Link>
  );
}

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  await requireAdmin();
  const { year: rawYear } = await searchParams;
  const requested = Number(Array.isArray(rawYear) ? rawYear[0] : rawYear);
  const data = await getDashboard(Number.isInteger(requested) ? requested : null);
  const now = istParts(new Date());
  const { kpis } = data;

  return (
    <>
      <PageHeader eyebrow="Executive overview" title="Good day at the atelier" description="Live figures from the storefront database — every order and stock change appears here instantly." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total revenue" value={inr(kpis.revenue)} sub="All time · excl. cancelled & failed" icon={<IndianRupee className="size-5" />} href="/orders" />
        <Kpi
          label="Total orders"
          value={kpis.orders.toLocaleString("en-IN")}
          sub={kpis.cancelledOrders ? `${kpis.cancelledOrders} cancelled` : "No cancellations"}
          icon={<ShoppingBag className="size-5" />}
          href="/orders"
          tone="gold"
        />
        <Kpi
          label="Pending to ship"
          value={kpis.pendingToShip.toLocaleString("en-IN")}
          sub={kpis.pendingToShip ? "Processing — pack & dispatch" : "All caught up"}
          icon={<PackageOpen className="size-5" />}
          href="/orders?status=PROCESSING"
        />
        <Kpi
          label="Low-stock alerts"
          value={kpis.lowStock.toLocaleString("en-IN")}
          sub={`Jar sizes ≤ ${LOW_STOCK_THRESHOLD} · ${kpis.outOfStock} sold out`}
          icon={<AlertTriangle className="size-5" />}
          href="/inventory?low=1"
          tone="warning"
        />
      </div>

      <div className="mt-6">
        <MonthlyAnalytics
          year={data.year}
          years={data.years}
          months={data.months}
          topByMonth={data.topByMonth}
          currentYear={now.year}
          currentMonth={now.month}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card overflow-hidden">
          <div className="card-head">
            <h2 className="card-title">Recent orders</h2>
            <Link href="/orders" className="btn btn-ghost btn-sm">
              All orders <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {data.recentOrders.length ? (
            <div className="scroll-x">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/orders?open=${o.id}`} className="font-medium text-crimson hover:underline">
                          {o.orderNumber}
                        </Link>
                        <p className="text-xs text-muted">{formatDateTime(o.createdAt)}</p>
                      </td>
                      <td>
                        {o.customerName}
                        <p className="text-xs text-muted">{o.city}</p>
                      </td>
                      <td><OrderStatusBadge status={o.orderStatus} /></td>
                      <td><PaymentBadge status={o.paymentStatus} /></td>
                      <td className="num font-medium">{inr(o.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-8 text-center text-sm text-muted">No orders yet. They’ll appear here the moment a customer checks out.</p>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="card-head">
            <h2 className="card-title">Needs restock</h2>
            <Link href="/inventory?low=1" className="btn btn-ghost btn-sm">
              Inventory <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {data.lowStockVariants.length ? (
            <ul className="divide-y divide-line">
              {data.lowStockVariants.map((v) => (
                <li key={v.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{v.productName}</p>
                    <p className="text-xs text-muted">
                      {v.label} · {v.jarSize}
                    </p>
                  </div>
                  <span className="w-10 text-right font-serif text-xl tabular-nums text-crimson-deep">{v.stockCount}</span>
                  <StockBadge count={v.stockCount} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-8 text-center text-sm text-muted">Every jar size has more than {plural(LOW_STOCK_THRESHOLD, "candle")} in stock.</p>
          )}
        </section>
      </div>
    </>
  );
}
