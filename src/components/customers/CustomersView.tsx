"use client";

import { ArrowDown, ArrowUp, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Customer } from "@/lib/customers";
import { formatDate, inr, plural } from "@/lib/format";

type SortKey = "lastOrderAt" | "totalSpend" | "totalOrders" | "name";

export function CustomersView({ customers }: { customers: Customer[] }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "lastOrderAt", dir: -1 });

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    return customers
      .filter(
        (c) =>
          !needle ||
          c.name.toLowerCase().includes(needle) ||
          c.email.toLowerCase().includes(needle) ||
          c.city.toLowerCase().includes(needle) ||
          (digits.length >= 3 && c.phone.includes(digits)),
      )
      .sort((a, b) => {
        const av = a[sort.key];
        const bv = b[sort.key];
        return (typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv))) * sort.dir;
      });
  }, [customers, q, sort]);

  const totalSpend = customers.reduce((n, c) => n + c.totalSpend, 0);
  const repeat = customers.filter((c) => c.totalOrders - c.cancelledOrders > 1).length;

  const th = (k: SortKey, children: string, num?: boolean) => {
    const active = sort.key === k;
    return (
      <th key={k} className={num ? "num" : ""} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
        <button
          className={`inline-flex items-center gap-1 uppercase ${active ? "text-crimson" : ""}`}
          onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? ((s.dir * -1) as 1 | -1) : k === "name" ? 1 : -1 }))}
        >
          {children}
          {active && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
        </button>
      </th>
    );
  };

  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Customers", value: customers.length.toLocaleString("en-IN") },
          { label: "Repeat customers", value: repeat.toLocaleString("en-IN") },
          { label: "Lifetime spend", value: inr(totalSpend) },
        ].map((s) => (
          <div key={s.label} className="card px-5 py-4">
            <p className="text-[.66rem] font-semibold uppercase tracking-[.16em] text-muted">{s.label}</p>
            <p className="mt-1 font-serif text-3xl tabular-nums text-crimson-deep">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="card mb-4 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" className="input h-10 pl-9" placeholder="Search name, email, phone or city" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" />
        </div>
      </div>

      <section className="card overflow-hidden">
        <div className="scroll-x">
          <table className="table">
            <thead>
              <tr>
                {th("name", "Customer")}
                <th>Contact</th>
                <th>City</th>
                {th("totalOrders", "Orders", true)}
                {th("totalSpend", "Total spend", true)}
                {th("lastOrderAt", "Last order")}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.key}>
                  <td>
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sandalwood font-serif text-lg text-crimson" aria-hidden>
                        {c.name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="font-medium">{c.name}</p>
                        <p className="text-xs text-muted">Since {formatDate(c.firstOrderAt)}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <a href={`mailto:${c.email}`} className="block break-all hover:text-crimson">{c.email}</a>
                    <a href={`tel:+91${c.phone}`} className="text-xs text-muted hover:text-crimson">+91 {c.phone}</a>
                  </td>
                  <td className="whitespace-nowrap">
                    {c.city}
                    <p className="text-xs text-muted">{c.state}</p>
                  </td>
                  <td className="num">
                    {c.totalOrders}
                    {c.cancelledOrders > 0 && <p className="text-xs text-muted">{c.cancelledOrders} cancelled</p>}
                  </td>
                  <td className="num font-medium">{inr(c.totalSpend)}</td>
                  <td className="whitespace-nowrap">
                    {formatDate(c.lastOrderAt)}
                    <Link href={`/orders?q=${encodeURIComponent(c.email)}`} className="block text-xs text-crimson hover:underline">
                      {c.lastOrderNumber} · all orders
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="p-10 text-center text-sm text-muted">{customers.length ? "No customers match your search." : "No customers yet."}</p>}
        </div>
        <div className="border-t border-line bg-sand/60 px-5 py-3 text-sm text-muted">{plural(rows.length, "customer")} shown</div>
      </section>
    </>
  );
}
