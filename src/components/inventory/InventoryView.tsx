"use client";

import { Minus, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { ProductThumb } from "@/components/products/ProductsView";
import { StockBadge } from "@/components/ui/Badges";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/components/ui/api";
import { LOW_STOCK_THRESHOLD, stockLevel } from "@/lib/constants";
import { inr, plural } from "@/lib/format";

export type InventoryRow = {
  variantId: string;
  label: string;
  jarSize: string;
  sku: string;
  stockCount: number;
  price: number;
  productId: string;
  productName: string;
  productInStock: boolean;
  imageSrc: string;
  jarColor: string;
  waxColor: string;
  category: { id: string; name: string };
};

type Saved = { variantId: string; stockCount: number; productId: string; productInStock: boolean; storefrontSynced: boolean };

export function InventoryView({ rows, initialLowOnly }: { rows: InventoryRow[]; initialLowOnly: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("ALL");
  const [lowOnly, setLowOnly] = useState(initialLowOnly);
  // Live values, overriding the server snapshot after each save.
  const [stock, setStock] = useState<Record<string, number>>({});
  const [onSale, setOnSale] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const warnedSync = useRef(false);
  const [lastRows, setLastRows] = useState(rows);
  if (rows !== lastRows) {
    setLastRows(rows);
    setStock({});
    setOnSale({});
  }

  const countOf = (r: InventoryRow) => stock[r.variantId] ?? r.stockCount;
  const categories = useMemo(() => [...new Map(rows.map((r) => [r.category.id, r.category])).values()], [rows]);

  const visible = rows.filter((r) => {
    if (lowOnly && countOf(r) > LOW_STOCK_THRESHOLD) return false;
    if (category !== "ALL" && r.category.id !== category) return false;
    const needle = q.trim().toLowerCase();
    return !needle || r.productName.toLowerCase().includes(needle) || r.sku.toLowerCase().includes(needle) || r.label.toLowerCase().includes(needle);
  });

  const lowCount = rows.filter((r) => stockLevel(countOf(r)) === "low").length;
  const outCount = rows.filter((r) => stockLevel(countOf(r)) === "out").length;
  const units = rows.reduce((n, r) => n + countOf(r), 0);

  async function save(r: InventoryRow, body: { delta: number } | { stockCount: number }) {
    const before = countOf(r);
    const optimistic = "delta" in body ? Math.max(0, before + body.delta) : body.stockCount;
    setStock((s) => ({ ...s, [r.variantId]: optimistic }));
    setSaving((s) => ({ ...s, [r.variantId]: true }));
    try {
      const res = await api<Saved>("/api/inventory", { method: "PATCH", body: { variantId: r.variantId, ...body } });
      setStock((s) => ({ ...s, [r.variantId]: res.stockCount }));
      setOnSale((s) => ({ ...s, [res.productId]: res.productInStock }));
      if (!res.storefrontSynced && !warnedSync.current) {
        warnedSync.current = true;
        toast.show("Stock saved. The storefront refresh call failed; check STOREFRONT_URL and REVALIDATE_SECRET.", "warning");
      }
    } catch (err) {
      setStock((s) => ({ ...s, [r.variantId]: before }));
      toast.show(errorMessage(err), "error");
      router.refresh();
    } finally {
      setSaving((s) => ({ ...s, [r.variantId]: false }));
    }
  }

  function commitDraft(r: InventoryRow) {
    const raw = drafts[r.variantId];
    if (raw === undefined) return;
    setDrafts((d) => {
      const n = { ...d };
      delete n[r.variantId];
      return n;
    });
    const n = Number(raw);
    if (!/^\d+$/.test(raw.trim()) || n > 100_000) {
      toast.show("Enter a whole number from 0 to 100,000.", "error");
      return;
    }
    if (n !== countOf(r)) save(r, { stockCount: n });
  }

  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Units in stock", value: units.toLocaleString("en-IN"), tone: "text-crimson-deep" },
          { label: `Low stock (1–${LOW_STOCK_THRESHOLD})`, value: lowCount, tone: "text-warning" },
          { label: "Out of stock", value: outCount, tone: "text-danger" },
        ].map((s) => (
          <div key={s.label} className="card px-5 py-4">
            <p className="text-[.66rem] font-semibold uppercase tracking-[.16em] text-muted">{s.label}</p>
            <p className={`mt-1 font-serif text-3xl tabular-nums ${s.tone}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="card mb-4 flex flex-wrap items-center gap-2 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" className="input h-10 pl-9" placeholder="Search candle, size or SKU" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search inventory" />
        </div>
        <label className="sr-only" htmlFor="inv-cat">Category</label>
        <select id="inv-cat" className="input h-10 w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="ALL">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <label className="flex h-10 items-center gap-2 rounded-full border border-line-strong bg-white px-3 text-xs uppercase tracking-wider text-muted">
          <Switch checked={lowOnly} onChange={setLowOnly} label="Low stock only" />
          Low stock only
        </label>
      </div>

      <section className="card overflow-hidden">
        <div className="scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>Candle</th>
                <th>Jar size</th>
                <th>SKU</th>
                <th className="num">Price</th>
                <th>Status</th>
                <th className="text-center">Stock</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r, i) => {
                const count = countOf(r);
                const firstOfProduct = i === 0 || visible[i - 1].productId !== r.productId;
                const productOnSale = onSale[r.productId] ?? r.productInStock;
                const busy = !!saving[r.variantId];
                return (
                  <tr key={r.variantId} className={firstOfProduct && i > 0 ? "[&>td]:border-t-line-strong" : ""}>
                    <td>
                      {firstOfProduct ? (
                        <div className="flex items-center gap-3">
                          <ProductThumb p={{ imageSrc: r.imageSrc, jarColor: r.jarColor, waxColor: r.waxColor, name: r.productName }} size={40} />
                          <div className="min-w-0">
                            <p className="font-medium">{r.productName}</p>
                            <p className="text-xs text-muted">
                              {r.category.name}
                              {!productOnSale && <span className="badge badge-neutral ml-2">Off sale</span>}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="sr-only">{r.productName}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {r.label} <span className="text-muted">· {r.jarSize}</span>
                    </td>
                    <td className="font-mono text-xs text-muted">{r.sku}</td>
                    <td className="num">{inr(r.price)}</td>
                    <td><StockBadge count={count} /></td>
                    <td>
                      <div className="mx-auto flex w-max items-center gap-1.5">
                        <button className="icon-btn border border-line-strong" onClick={() => save(r, { delta: -1 })} disabled={busy || count <= 0} aria-label={`Remove one ${r.label} ${r.productName}`}>
                          <Minus className="size-4" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          className={`input h-9 w-20 text-center font-medium tabular-nums ${busy ? "opacity-60" : ""}`}
                          value={drafts[r.variantId] ?? String(count)}
                          onChange={(e) => setDrafts((d) => ({ ...d, [r.variantId]: e.target.value.replace(/[^\d]/g, "") }))}
                          onBlur={() => commitDraft(r)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                            if (e.key === "Escape") {
                              setDrafts((d) => {
                                const n = { ...d };
                                delete n[r.variantId];
                                return n;
                              });
                            }
                          }}
                          aria-label={`Stock for ${r.productName}, ${r.label}`}
                        />
                        <button className="icon-btn border border-line-strong" onClick={() => save(r, { delta: 1 })} disabled={busy} aria-label={`Add one ${r.label} ${r.productName}`}>
                          <Plus className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!visible.length && (
            <p className="p-10 text-center text-sm text-muted">
              {lowOnly ? `Nothing at or below ${LOW_STOCK_THRESHOLD}. Every jar size is well stocked.` : "No jar sizes match your search."}
            </p>
          )}
        </div>
        <div className="border-t border-line bg-sand/60 px-5 py-3 text-sm text-muted">{plural(visible.length, "jar size")} shown</div>
      </section>
    </>
  );
}
