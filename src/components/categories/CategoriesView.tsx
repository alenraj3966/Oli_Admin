"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ConfirmDialog, Modal } from "@/components/ui/Overlay";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage, syncNote } from "@/components/ui/api";
import { CATEGORY_GRADIENTS } from "@/lib/constants";
import type { AdminCategory } from "@/lib/categories";
import { plural } from "@/lib/format";

type Editing = AdminCategory | "new" | null;

export function CategoriesView({ categories }: { categories: AdminCategory[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<Editing>(null);
  const [toDelete, setToDelete] = useState<AdminCategory | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function remove(c: AdminCategory) {
    setDeleting(true);
    try {
      const r = await api<{ storefrontSynced: boolean }>(`/api/categories/${c.id}`, { method: "DELETE" });
      toast.show(`“${c.name}” deleted.${syncNote(r.storefrontSynced)}`, r.storefrontSynced ? "success" : "warning");
      setToDelete(null);
      router.refresh();
    } catch (err) {
      toast.show(errorMessage(err), "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          <Plus className="size-4" /> New category
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => (
          <article key={c.id} className="card overflow-hidden">
            <div className="relative h-28 p-5 text-ivory" style={{ background: c.gradient || CATEGORY_GRADIENTS[1].value }}>
              <div aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_59px,rgba(197,155,67,.1)_59px_60px)]" />
              <p className="relative text-[.62rem] uppercase tracking-[.3em] text-gold-light">/{c.slug}</p>
              <h2 className="relative mt-1 text-3xl">{c.name}</h2>
            </div>
            <div className="space-y-3 p-5">
              <p className="min-h-[2.5rem] text-sm text-muted">{c.blurb || "No description."}</p>
              <div className="flex items-center justify-between">
                <Link href={`/products`} className="text-sm">
                  <span className="font-serif text-2xl tabular-nums text-crimson-deep">{c.liveCount}</span>{" "}
                  <span className="text-muted">{c.liveCount === 1 ? "candle" : "candles"} live</span>
                  {c.totalCount > c.liveCount && <span className="text-xs text-muted"> · {c.totalCount - c.liveCount} archived</span>}
                </Link>
                <div className="flex gap-1">
                  <button className="icon-btn" onClick={() => setEditing(c)} aria-label={`Rename ${c.name}`} title="Rename">
                    <Pencil className="size-4" />
                  </button>
                  <button
                    className="icon-btn text-danger"
                    onClick={() => setToDelete(c)}
                    disabled={c.totalCount > 0}
                    aria-label={`Delete ${c.name}`}
                    title={c.totalCount > 0 ? `Move its ${plural(c.totalCount, "candle")} to another category first` : "Delete"}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
        {!categories.length && <p className="card p-10 text-center text-sm text-muted sm:col-span-2 xl:col-span-3">No categories yet. Create one to start adding candles.</p>}
      </div>

      {editing && (
        <CategoryForm
          key={editing === "new" ? "new" : editing.id}
          category={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(name, synced, created) => {
            toast.show(`“${name}” ${created ? "created" : "saved"}.${syncNote(synced)}`, synced ? "success" : "warning");
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this category?"
        danger
        busy={deleting}
        confirmLabel="Delete"
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove(toDelete)}
        message={<p>“{toDelete?.name}” has no candles and will be removed from the storefront’s category list.</p>}
      />
    </>
  );
}

function CategoryForm({ category, onClose, onSaved }: { category: AdminCategory | null; onClose: () => void; onSaved: (name: string, synced: boolean, created: boolean) => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [blurb, setBlurb] = useState(category?.blurb ?? "");
  const [gradient, setGradient] = useState<string>(
    CATEGORY_GRADIENTS.some((g) => g.value === category?.gradient) ? category!.gradient : CATEGORY_GRADIENTS[1].value,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Enter a name of at least 2 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ storefrontSynced: boolean }>(category ? `/api/categories/${category.id}` : "/api/categories", {
        method: category ? "PATCH" : "POST",
        body: { name: name.trim(), blurb: blurb.trim(), gradient },
      });
      onSaved(name.trim(), r.storefrontSynced, !category);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title={category ? `Rename “${category.name}”` : "New category"}
      subtitle={category ? "The link /shop?category=" + category.slug + " stays the same." : undefined}
      footer={
        <>
          {error && <p className="mr-auto text-sm text-danger" role="alert">{error}</p>}
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" type="submit" form="category-form" disabled={busy}>
            {busy && <span className="spinner" />} {category ? "Save" : "Create"}
          </button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="cf-name" className="label">Name</label>
          <input id="cf-name" className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sandal & Woody" data-autofocus />
        </div>
        <div>
          <label htmlFor="cf-blurb" className="label">Short description</label>
          <textarea id="cf-blurb" className="input" rows={2} maxLength={200} value={blurb} onChange={(e) => setBlurb(e.target.value)} placeholder="Sandalwood, cedar & khus — grounding and meditative." />
        </div>
        <fieldset>
          <legend className="label">Tile colour</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {CATEGORY_GRADIENTS.map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => setGradient(g.value)}
                aria-pressed={gradient === g.value}
                aria-label={g.name}
                title={g.name}
                className={`h-12 rounded-lg transition-shadow ${gradient === g.value ? "shadow-[0_0_0_2px_#fff,0_0_0_4px_#C59B43]" : ""}`}
                style={{ background: g.value }}
              />
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
