"use client";

import { ChevronLeft, ChevronRight, Download, Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { OrderDrawer } from "@/components/orders/OrderDrawer";
import { OrderStatusBadge, PaymentBadge } from "@/components/ui/Badges";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUSES, PAYMENT_STATUS_LABEL, type OrderStatus } from "@/lib/constants";
import { formatDateTime, inr, plural } from "@/lib/format";
import type { OrderFilters, OrderRow } from "@/lib/orders";

type Props = {
  orders: OrderRow[];
  total: number;
  page: number;
  pages: number;
  filters: OrderFilters;
  counts: Record<OrderStatus, number>;
  initialOpenId: string | null;
  defaultMonth: string;
};

function toQuery(f: OrderFilters, page = 1) {
  const q = new URLSearchParams();
  if (f.status !== "ALL") q.set("status", f.status);
  if (f.payment !== "ALL") q.set("payment", f.payment);
  if (f.q) q.set("q", f.q);
  if (f.month) q.set("month", f.month);
  if (page > 1) q.set("page", String(page));
  return q.toString();
}

export function OrdersView({ orders, total, page, pages, filters, counts, initialOpenId, defaultMonth }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(filters.q);
  const [openId, setOpenId] = useState<string | null>(initialOpenId);

  const go = (next: Partial<OrderFilters>, nextPage = 1) => {
    const qs = toQuery({ ...filters, ...next }, nextPage);
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    go({ q: search.trim() });
  };

  const allCount = Object.values(counts).reduce((a, b) => a + b, 0);
  const hasFilters = filters.status !== "ALL" || filters.payment !== "ALL" || filters.q || filters.month;
  const exportQs = toQuery({ ...filters, month: filters.month || defaultMonth });

  const closeDrawer = () => {
    setOpenId(null);
    // Drop ?open= from the URL (e.g. when arriving from the dashboard).
    if (initialOpenId) router.replace(toQuery(filters, page) ? `${pathname}?${toQuery(filters, page)}` : pathname, { scroll: false });
  };

  return (
    <>
      {/* Filters: one row above the content they scope */}
      <div className="card mb-4 space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={submitSearch} className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              className="input h-10 pl-9"
              placeholder="Search order no., customer name, email or phone"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search orders"
            />
          </form>
          <label className="sr-only" htmlFor="f-payment">Payment status</label>
          <select id="f-payment" className="input h-10 w-auto" value={filters.payment} onChange={(e) => go({ payment: e.target.value as OrderFilters["payment"] })}>
            <option value="ALL">All payments</option>
            {PAYMENT_STATUSES.map((p) => (
              <option key={p} value={p}>Payment: {PAYMENT_STATUS_LABEL[p]}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="f-month">Month</label>
          <input id="f-month" type="month" className="input h-10 w-auto" value={filters.month} onChange={(e) => go({ month: e.target.value })} title="Filter by month (IST)" />
          {hasFilters && (
            <button
              className="btn btn-ghost h-10"
              onClick={() => {
                setSearch("");
                go({ status: "ALL", payment: "ALL", q: "", month: "" });
              }}
            >
              <X className="size-3.5" /> Clear
            </button>
          )}
          <a className="btn btn-gold h-10" href={`/api/orders/export?${exportQs}`} download title="Downloads the selected month (this month if none is chosen) with the other filters applied">
            <Download className="size-4" /> Export CSV
          </a>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Order status">
          <button className="chip" aria-pressed={filters.status === "ALL"} onClick={() => go({ status: "ALL" })}>
            All <span className="count">{allCount}</span>
          </button>
          {ORDER_STATUSES.map((s) => (
            <button key={s} className="chip" aria-pressed={filters.status === s} onClick={() => go({ status: s })}>
              {ORDER_STATUS_LABEL[s]} <span className="count">{counts[s]}</span>
            </button>
          ))}
        </div>
      </div>

      <section className={`card overflow-hidden transition-opacity ${pending ? "opacity-60" : ""}`}>
        <div className="scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th className="num">Items</th>
                <th>Payment</th>
                <th>Status</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr
                  key={o.id}
                  className="cursor-pointer"
                  onClick={() => setOpenId(o.id)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpenId(o.id))}
                  tabIndex={0}
                  aria-label={`Open order ${o.orderNumber}`}
                >
                  <td>
                    <span className="font-medium text-crimson">{o.orderNumber}</span>
                    <p className="text-xs text-muted">{formatDateTime(o.createdAt)}</p>
                  </td>
                  <td>
                    {o.customerName}
                    <p className="text-xs text-muted">
                      +91 {o.customerPhone} · {o.city}
                    </p>
                  </td>
                  <td className="num">{o.itemCount}</td>
                  <td>
                    <PaymentBadge status={o.paymentStatus} />
                    <p className="mt-1 text-xs text-muted">{PAYMENT_METHOD_LABEL[o.paymentMethod]}</p>
                  </td>
                  <td><OrderStatusBadge status={o.orderStatus} /></td>
                  <td className="num font-medium">{inr(o.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!orders.length && (
            <p className="p-10 text-center text-sm text-muted">{hasFilters ? "No orders match these filters." : "No orders yet."}</p>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line bg-sand/60 px-5 py-3 text-sm text-muted">
          <span>{plural(total, "order")}</span>
          {pages > 1 && (
            <div className="flex items-center gap-1">
              <button className="icon-btn" disabled={page <= 1} onClick={() => go({}, page - 1)} aria-label="Previous page">
                <ChevronLeft className="size-4" />
              </button>
              <span className="tabular-nums">
                Page {page} of {pages}
              </span>
              <button className="icon-btn" disabled={page >= pages} onClick={() => go({}, page + 1)} aria-label="Next page">
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
        </div>
      </section>

      <OrderDrawer orderId={openId} onClose={closeDrawer} onChanged={() => router.refresh()} />
    </>
  );
}
