"use client";

import { Archive, ArchiveRestore, ExternalLink, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ProductForm } from "@/components/products/ProductForm";
import { BestsellerBadge, StockBadge } from "@/components/ui/Badges";
import { ConfirmDialog } from "@/components/ui/Overlay";
import { JarGlyph } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage, syncNote } from "@/components/ui/api";
import { ORIGIN_TAG } from "@/lib/constants";
import { inr, plural } from "@/lib/format";
import type { AdminProduct } from "@/lib/products";

export type CategoryOption = { id: string; name: string };

export function ProductThumb({ p, size = 48 }: { p: Pick<AdminProduct, "imageSrc" | "jarColor" | "waxColor" | "name">; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (!p.imageSrc || broken) return <JarGlyph jarColor={p.jarColor} waxColor={p.waxColor} size={size} />;
  return (
    <img
      src={p.imageSrc}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setBroken(true)}
      className="shrink-0 rounded-[10px] border border-line bg-sand object-cover"
      style={{ width: size, height: size }}
    />
  );
}

export function ProductsView({ products, categories, storefrontUrl }: { products: AdminProduct[]; categories: CategoryOption[]; storefrontUrl: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("ALL");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null);
  const [toDelete, setToDelete] = useState<AdminProduct | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Optimistic overrides for quick toggles, cleared when the server list changes.
  const [overrides, setOverrides] = useState<Record<string, AdminProduct>>({});
  const [lastProducts, setLastProducts] = useState(products);
  if (products !== lastProducts) {
    setLastProducts(products);
    setOverrides({});
  }

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return products
      .map((p) => overrides[p.id] ?? p)
      .filter((p) => (showArchived ? true : !p.isArchived))
      .filter((p) => category === "ALL" || p.category.id === category)
      .filter(
        (p) =>
          !needle ||
          p.name.toLowerCase().includes(needle) ||
          p.slug.includes(needle) ||
          [...p.topNotes, ...p.heartNotes, ...p.baseNotes].some((n) => n.toLowerCase().includes(needle)),
      );
  }, [products, overrides, q, category, showArchived]);

  const archivedCount = products.filter((p) => p.isArchived).length;

  async function patch(p: AdminProduct, body: Partial<Pick<AdminProduct, "inStock" | "isBestseller" | "isArchived">>, okMessage: string) {
    setBusyId(p.id);
    setOverrides((o) => ({ ...o, [p.id]: { ...p, ...body } }));
    try {
      const r = await api<{ product: AdminProduct; storefrontSynced: boolean }>(`/api/products/${p.id}`, { method: "PATCH", body });
      setOverrides((o) => ({ ...o, [p.id]: r.product }));
      toast.show(okMessage + syncNote(r.storefrontSynced), r.storefrontSynced ? "success" : "warning");
      router.refresh();
    } catch (err) {
      setOverrides((o) => {
        const next = { ...o };
        delete next[p.id];
        return next;
      });
      toast.show(errorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(p: AdminProduct) {
    setBusyId(p.id);
    try {
      const r = await api<{ result: "deleted" | "archived"; storefrontSynced: boolean }>(`/api/products/${p.id}`, { method: "DELETE" });
      toast.show(
        (r.result === "deleted"
          ? `${p.name} deleted.`
          : `${p.name} has order history, so it was archived instead: hidden from the storefront, past orders intact.`) + syncNote(r.storefrontSynced),
        r.storefrontSynced ? "success" : "warning",
      );
      setToDelete(null);
      router.refresh();
    } catch (err) {
      toast.show(errorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="card mb-4 flex flex-wrap items-center gap-2 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" className="input h-10 pl-9" placeholder="Search candles or notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search candles" />
        </div>
        <label className="sr-only" htmlFor="p-cat">Category</label>
        <select id="p-cat" className="input h-10 w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="ALL">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        {archivedCount > 0 && (
          <label className="flex h-10 items-center gap-2 rounded-full border border-line-strong bg-white px-3 text-xs uppercase tracking-wider text-muted">
            <Switch checked={showArchived} onChange={setShowArchived} label="Show archived candles" />
            Archived ({archivedCount})
          </label>
        )}
        <button className="btn btn-primary h-10" onClick={() => setEditing("new")} disabled={!categories.length} title={categories.length ? undefined : "Create a category first"}>
          <Plus className="size-4" /> Add candle
        </button>
      </div>

      <section className="card overflow-hidden">
        <div className="scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>Candle</th>
                <th>Category</th>
                <th className="num">Burn time</th>
                <th className="num">Price</th>
                <th className="num">Stock</th>
                <th>On sale</th>
                <th>Bestseller</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className={p.isArchived ? "opacity-60" : ""}>
                  <td>
                    <div className="flex items-center gap-3">
                      <ProductThumb p={p} />
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{p.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {p.isBestseller && <BestsellerBadge />}
                          {p.isArchived ? <span className="badge badge-neutral">Archived</span> : <span className="badge badge-neutral">{ORIGIN_TAG}</span>}
                          {p.shortNotes && <span className="text-xs text-muted">{p.shortNotes}</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">{p.category.name}</td>
                  <td className="num whitespace-nowrap">{p.burnTime} hrs</td>
                  <td className="num whitespace-nowrap font-medium">
                    {inr(p.price)}
                    <p className="text-xs font-normal text-muted">{p.weightGrams} g Classic</p>
                  </td>
                  <td className="num">
                    <p className="font-medium tabular-nums">{p.totalStock}</p>
                    <StockBadge count={p.totalStock} />
                  </td>
                  <td>
                    <Switch
                      checked={p.inStock}
                      disabled={busyId === p.id || p.isArchived}
                      label={p.inStock ? `Take ${p.name} off sale` : `Put ${p.name} on sale`}
                      onChange={(v) => patch(p, { inStock: v }, v ? `${p.name} is on sale.` : `${p.name} is now shown as sold out.`)}
                    />
                  </td>
                  <td>
                    <Switch
                      checked={p.isBestseller}
                      disabled={busyId === p.id || p.isArchived}
                      label={p.isBestseller ? `Remove ${p.name} from bestsellers` : `Mark ${p.name} as bestseller`}
                      onChange={(v) => patch(p, { isBestseller: v }, v ? `${p.name} is now a bestseller.` : `${p.name} removed from bestsellers.`)}
                    />
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      {storefrontUrl && !p.isArchived && (
                        <a className="icon-btn" href={`${storefrontUrl}/shop/${p.slug}`} target="_blank" rel="noreferrer" aria-label={`View ${p.name} on storefront`} title="View on storefront">
                          <ExternalLink className="size-4" />
                        </a>
                      )}
                      <button className="icon-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} title="Edit">
                        <Pencil className="size-4" />
                      </button>
                      {p.isArchived ? (
                        <button className="icon-btn" disabled={busyId === p.id} onClick={() => patch(p, { isArchived: false }, `${p.name} restored.`)} aria-label={`Restore ${p.name}`} title="Restore">
                          <ArchiveRestore className="size-4" />
                        </button>
                      ) : (
                        <button className="icon-btn" disabled={busyId === p.id} onClick={() => patch(p, { isArchived: true }, `${p.name} archived and hidden from the storefront.`)} aria-label={`Archive ${p.name}`} title="Archive (hide from storefront)">
                          <Archive className="size-4" />
                        </button>
                      )}
                      <button className="icon-btn text-danger" disabled={busyId === p.id} onClick={() => setToDelete(p)} aria-label={`Delete ${p.name}`} title="Delete">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p className="p-10 text-center text-sm text-muted">{products.length ? "No candles match your search." : "No candles yet. Add your first one."}</p>
          )}
        </div>
        <div className="border-t border-line bg-sand/60 px-5 py-3 text-sm text-muted">{plural(rows.length, "candle")} shown</div>
      </section>

      {editing && (
        <ProductForm
          key={editing === "new" ? "new" : editing.id}
          product={editing === "new" ? null : editing}
          categories={categories}
          storefrontUrl={storefrontUrl}
          onClose={() => setEditing(null)}
          onSaved={(saved, synced, created) => {
            toast.show(`${saved.name} ${created ? "added" : "saved"}.${syncNote(synced)}`, synced ? "success" : "warning");
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        title={toDelete?.orderCount ? "Archive this candle?" : "Delete this candle?"}
        danger
        busy={!!toDelete && busyId === toDelete.id}
        confirmLabel={toDelete?.orderCount ? "Archive" : "Delete permanently"}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove(toDelete)}
        message={
          toDelete?.orderCount ? (
            <p>
              <b>{toDelete.name}</b> appears in {plural(toDelete.orderCount, "order line")}, so it can’t be deleted without breaking those receipts. It will be
              <b> archived</b> instead: hidden from the storefront and no longer purchasable. You can restore it later.
            </p>
          ) : (
            <p>
              <b>{toDelete?.name}</b> and its jar sizes will be removed permanently. It has never been ordered, so no receipts are affected.
            </p>
          )
        }
      />
    </>
  );
}
