"use client";

import { BarChart3, Table2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BarChart, type Bar } from "@/components/dashboard/BarChart";
import type { DashboardData } from "@/lib/dashboard";
import { MONTHS, MONTHS_LONG, inr, inrCompact, plural } from "@/lib/format";

export function MonthlyAnalytics({
  year,
  years,
  months,
  topByMonth,
  currentYear,
  currentMonth,
}: Pick<DashboardData, "year" | "years" | "months" | "topByMonth"> & { currentYear: number; currentMonth: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [view, setView] = useState<"chart" | "table">("chart");
  // Default focus: this month in the current year, otherwise the whole year.
  const [month, setMonth] = useState<number | null>(year === currentYear ? currentMonth : null);
  const [prevYear, setPrevYear] = useState(year);
  if (year !== prevYear) {
    setPrevYear(year);
    setMonth(year === currentYear ? currentMonth : null);
  }

  const changeYear = (y: string) =>
    startTransition(() => router.push(`${pathname}?year=${y}`, { scroll: false }));

  const revenueBars: Bar[] = months.map((m) => ({
    key: m.month,
    label: MONTHS[m.month - 1],
    longLabel: `${MONTHS_LONG[m.month - 1]} ${year}`,
    value: m.revenue,
    detail: plural(m.orders - m.cancelled, "order"),
  }));
  const orderBars: Bar[] = months.map((m) => ({
    key: m.month,
    label: MONTHS[m.month - 1],
    longLabel: `${MONTHS_LONG[m.month - 1]} ${year}`,
    value: m.orders,
    detail: m.cancelled ? `${m.cancelled} cancelled` : undefined,
  }));

  const scope = month ? months.filter((m) => m.month === month) : months;
  const revenue = scope.reduce((n, m) => n + m.revenue, 0);
  const orders = scope.reduce((n, m) => n + m.orders, 0);
  const cancelled = scope.reduce((n, m) => n + m.cancelled, 0);
  const units = scope.reduce((n, m) => n + m.units, 0);
  const live = orders - cancelled;
  const aov = live ? revenue / live : 0;
  const scopeLabel = month ? `${MONTHS_LONG[month - 1]} ${year}` : `All of ${year}`;
  const top = month
    ? (topByMonth[month] ?? [])
    : Object.values(topByMonth)
        .flat()
        .reduce<{ name: string; units: number; revenue: number }[]>((acc, t) => {
          const hit = acc.find((a) => a.name === t.name);
          if (hit) {
            hit.units += t.units;
            hit.revenue += t.revenue;
          } else acc.push({ ...t });
          return acc;
        }, [])
        .sort((a, b) => b.units - a.units)
        .slice(0, 3);

  return (
    <section className="card">
      <div className="card-head flex-wrap">
        <div>
          <h2 className="card-title">Monthly revenue &amp; orders</h2>
          <p className="text-xs text-muted">Revenue excludes cancelled orders and failed payments · IST calendar months</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="an-year">Year</label>
          <select id="an-year" className="input h-9 w-auto py-0 text-sm" value={year} onChange={(e) => changeYear(e.target.value)}>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="an-month">Month</label>
          <select
            id="an-month"
            className="input h-9 w-auto py-0 text-sm"
            value={month ?? ""}
            onChange={(e) => setMonth(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">All months</option>
            {MONTHS_LONG.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
          <div className="flex rounded-full border border-line-strong p-0.5" role="group" aria-label="View">
            <button className={`icon-btn size-8 rounded-full ${view === "chart" ? "bg-crimson text-ivory hover:bg-crimson" : ""}`} onClick={() => setView("chart")} aria-pressed={view === "chart"} aria-label="Chart view">
              <BarChart3 className="size-4" />
            </button>
            <button className={`icon-btn size-8 rounded-full ${view === "table" ? "bg-crimson text-ivory hover:bg-crimson" : ""}`} onClick={() => setView("table")} aria-pressed={view === "table"} aria-label="Table view">
              <Table2 className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <div className={`grid gap-6 p-5 transition-opacity xl:grid-cols-[1fr_280px] ${pending ? "opacity-50" : ""}`}>
        <div className="min-w-0">
          {view === "chart" ? (
            <div className="space-y-6">
              <div>
                <p className="mb-3 text-[.68rem] font-semibold uppercase tracking-[.16em] text-muted">Revenue (₹)</p>
                <BarChart
                  label={`Monthly revenue, ${year}`}
                  bars={revenueBars}
                  format={inr}
                  axisFormat={inrCompact}
                  selected={month}
                  onSelect={(k) => setMonth((m) => (m === k ? null : k))}
                />
              </div>
              <div>
                <p className="mb-3 text-[.68rem] font-semibold uppercase tracking-[.16em] text-muted">Orders placed</p>
                <BarChart
                  label={`Monthly orders, ${year}`}
                  bars={orderBars}
                  format={(v) => plural(v, "order")}
                  axisFormat={(v) => (Number.isInteger(v) ? String(v) : "")}
                  selected={month}
                  onSelect={(k) => setMonth((m) => (m === k ? null : k))}
                  height={120}
                />
              </div>
            </div>
          ) : (
            <div className="scroll-x rounded-xl border border-line">
              <table className="table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th className="num">Revenue</th>
                    <th className="num">Orders</th>
                    <th className="num">Cancelled</th>
                    <th className="num">Units sold</th>
                    <th className="num">Avg. order</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => {
                    const l = m.orders - m.cancelled;
                    return (
                      <tr key={m.month} className={month === m.month ? "bg-sand" : ""}>
                        <td>{MONTHS_LONG[m.month - 1]}</td>
                        <td className="num">{inr(m.revenue)}</td>
                        <td className="num">{m.orders}</td>
                        <td className="num">{m.cancelled}</td>
                        <td className="num">{m.units}</td>
                        <td className="num">{l ? inr(m.revenue / l) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside className="rounded-xl border border-line-gold bg-[linear-gradient(180deg,#FDF9F2,#F6EFE2)] p-5">
          <p className="eyebrow">{scopeLabel}</p>
          <p className="mt-2 font-serif text-4xl text-crimson-deep tabular-nums">{inr(revenue)}</p>
          <p className="text-xs text-muted">booked revenue</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-[.65rem] uppercase tracking-[.14em] text-muted">Orders</dt>
              <dd className="text-lg font-medium tabular-nums">{orders}</dd>
            </div>
            <div>
              <dt className="text-[.65rem] uppercase tracking-[.14em] text-muted">Avg. order</dt>
              <dd className="text-lg font-medium tabular-nums">{aov ? inr(aov) : "—"}</dd>
            </div>
            <div>
              <dt className="text-[.65rem] uppercase tracking-[.14em] text-muted">Units sold</dt>
              <dd className="text-lg font-medium tabular-nums">{units}</dd>
            </div>
            <div>
              <dt className="text-[.65rem] uppercase tracking-[.14em] text-muted">Cancelled</dt>
              <dd className="text-lg font-medium tabular-nums">{cancelled}</dd>
            </div>
          </dl>
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[.65rem] uppercase tracking-[.14em] text-muted">Top candles</p>
            {top.length ? (
              <ol className="mt-2 space-y-2 text-sm">
                {top.map((t, i) => (
                  <li key={t.name} className="flex items-baseline gap-2">
                    <span className="font-serif text-gold-ink">{i + 1}.</span>
                    <span className="flex-1 truncate">{t.name}</span>
                    <span className="tabular-nums text-muted">{t.units}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-muted">No sales in this period.</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
