"use client";

import { Leaf, Link2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { ImageField } from "@/components/products/ImageField";
import { NotesInput } from "@/components/products/NotesInput";
import type { CategoryOption } from "@/components/products/ProductsView";
import { StockBadge } from "@/components/ui/Badges";
import { Modal } from "@/components/ui/Overlay";
import { JarGlyph } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { api, errorMessage } from "@/components/ui/api";
import { ORIGIN_TAG } from "@/lib/constants";
import { inr, slugify } from "@/lib/format";
import type { AdminProduct } from "@/lib/products";
import { JAR_SIZES, deriveVariant } from "@/lib/sizes";

type FormState = {
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  price: string;
  weightGrams: string;
  burnTime: string;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  imageUrl: string;
  shortNotes: string;
  jarColor: string;
  waxColor: string;
  isBestseller: boolean;
  inStock: boolean;
  stock: Record<string, string>;
};

function initialState(p: AdminProduct | null, categories: CategoryOption[]): FormState {
  return {
    name: p?.name ?? "",
    slug: p?.slug ?? "",
    description: p?.description ?? "",
    categoryId: p?.category.id ?? categories[0]?.id ?? "",
    price: p ? String(p.price) : "",
    weightGrams: p ? String(p.weightGrams) : "320",
    burnTime: p ? String(p.burnTime) : "55",
    topNotes: p?.topNotes ?? [],
    heartNotes: p?.heartNotes ?? [],
    baseNotes: p?.baseNotes ?? [],
    imageUrl: p?.imageUrl ?? "",
    shortNotes: p?.shortNotes ?? "",
    jarColor: p?.jarColor ?? "#8B1E24",
    waxColor: p?.waxColor ?? "#EFE2C8",
    isBestseller: p?.isBestseller ?? false,
    inStock: p?.inStock ?? true,
    stock: Object.fromEntries(JAR_SIZES.map((s) => [s.label, "10"])),
  };
}

function Field({ id, label, hint, error, children, className = "" }: { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="hint">{hint}</p> : null}
    </div>
  );
}

export function ProductForm({
  product,
  categories,
  onClose,
  onSaved,
  storefrontUrl = null,
}: {
  product: AdminProduct | null;
  categories: CategoryOption[];
  onClose: () => void;
  onSaved: (p: AdminProduct, storefrontSynced: boolean, created: boolean) => void;
  storefrontUrl?: string | null;
}) {
  const isNew = !product;
  const [f, setF] = useState<FormState>(() => initialState(product, categories));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const price = Number(f.price);
  const burn = Number(f.burnTime);
  const priceOk = Number.isInteger(price) && price > 0;
  const burnOk = Number.isInteger(burn) && burn > 0;

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Enter the candle’s name.";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.slug)) e.slug = "Lowercase letters, numbers and hyphens only.";
    if (f.description.trim().length < 10) e.description = "Write at least a sentence.";
    if (!f.categoryId) e.categoryId = "Choose a category.";
    if (!priceOk) e.price = "Whole rupees, more than 0.";
    if (!Number.isInteger(Number(f.weightGrams)) || Number(f.weightGrams) < 10) e.weightGrams = "Grams, at least 10.";
    if (!burnOk) e.burnTime = "Whole hours, more than 0.";
    if (!/^#[0-9a-fA-F]{6}$/.test(f.jarColor)) e.jarColor = "Hex colour like #8B1E24.";
    if (!/^#[0-9a-fA-F]{6}$/.test(f.waxColor)) e.waxColor = "Hex colour like #EFE2C8.";
    if (isNew) for (const s of JAR_SIZES) if (!/^\d+$/.test(f.stock[s.label] ?? "")) e[`stock.${s.label}`] = "0 or more";
    return e;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length) {
      setError("Please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    setError(null);
    const body = {
      name: f.name.trim(),
      slug: f.slug,
      description: f.description.trim(),
      categoryId: f.categoryId,
      price,
      weightGrams: Number(f.weightGrams),
      burnTime: burn,
      topNotes: f.topNotes,
      heartNotes: f.heartNotes,
      baseNotes: f.baseNotes,
      imageUrl: f.imageUrl,
      shortNotes: f.shortNotes.trim(),
      jarColor: f.jarColor,
      waxColor: f.waxColor,
      isBestseller: f.isBestseller,
      inStock: f.inStock,
      ...(isNew ? { stock: Object.fromEntries(JAR_SIZES.map((s) => [s.label, Number(f.stock[s.label])])) } : {}),
    };
    try {
      const r = await api<{ product: AdminProduct; storefrontSynced: boolean }>(isNew ? "/api/products" : `/api/products/${product.id}`, {
        method: isNew ? "POST" : "PUT",
        body,
      });
      onSaved(r.product, r.storefrontSynced, isNew);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      onClose={busy ? () => {} : onClose}
      title={isNew ? "Add a candle" : `Edit ${product.name}`}
      subtitle={isNew ? "It goes live on the storefront when you save." : "Changes go live on the storefront when you save."}
      footer={
        <>
          {error && <p className="mr-auto text-sm text-danger" role="alert">{error}</p>}
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="product-form" className="btn btn-primary" disabled={busy}>
            {busy && <span className="spinner" />}
            {isNew ? "Add candle" : "Save changes"}
          </button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="space-y-7" noValidate>
        {/* Basics */}
        <section className="grid gap-4 sm:grid-cols-2">
          <Field id="pf-name" label="Candle name" error={fieldErrors.name}>
            <input
              id="pf-name"
              className="input"
              value={f.name}
              maxLength={120}
              onChange={(e) => {
                const name = e.target.value;
                setF((s) => ({ ...s, name, slug: slugTouched ? s.slug : slugify(name) }));
              }}
              data-autofocus
            />
          </Field>
          <Field
            id="pf-slug"
            label="Slug"
            error={fieldErrors.slug}
            hint={
              <span className="inline-flex items-center gap-1">
                <Link2 className="size-3" /> /shop/{f.slug || "…"}
                {!isNew && f.slug !== product.slug && <b className="text-warning"> · old links will stop working</b>}
              </span>
            }
          >
            <input
              id="pf-slug"
              className="input font-mono text-sm"
              value={f.slug}
              maxLength={96}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
              }}
              onBlur={() => set("slug", slugify(f.slug))}
            />
          </Field>
          <Field id="pf-cat" label="Category" error={fieldErrors.categoryId}>
            <select id="pf-cat" className="input" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <div>
            <span className="label">Origin</span>
            <div className="flex h-[42px] items-center gap-2 rounded-[10px] border border-dashed border-line-gold bg-[#FBF3DF] px-3 text-sm text-gold-ink">
              <Leaf className="size-4" aria-hidden /> {ORIGIN_TAG}
              <span className="ml-auto text-xs text-muted">fixed for every candle</span>
            </div>
          </div>
          <Field id="pf-desc" label="Description" error={fieldErrors.description} className="sm:col-span-2">
            <textarea id="pf-desc" className="input" rows={4} maxLength={4000} value={f.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </section>

        {/* Pricing & specs */}
        <section>
          <h3 className="eyebrow mb-3">Classic jar · price &amp; specs</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="pf-price" label="Price (₹)" error={fieldErrors.price}>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">₹</span>
                <input id="pf-price" type="number" inputMode="numeric" min={1} step={1} className="input pl-7" value={f.price} onChange={(e) => set("price", e.target.value)} />
              </div>
            </Field>
            <Field id="pf-weight" label="Weight (g)" error={fieldErrors.weightGrams}>
              <input id="pf-weight" type="number" inputMode="numeric" min={10} step={1} className="input" value={f.weightGrams} onChange={(e) => set("weightGrams", e.target.value)} />
            </Field>
            <Field id="pf-burn" label="Burn time (hours)" error={fieldErrors.burnTime}>
              <input id="pf-burn" type="number" inputMode="numeric" min={1} step={1} className="input" value={f.burnTime} onChange={(e) => set("burnTime", e.target.value)} />
            </Field>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-line">
            <table className="table text-sm">
              <thead>
                <tr>
                  <th>Jar size</th>
                  <th className="num">Price</th>
                  <th className="num">Burn time</th>
                  <th className="num">{isNew ? "Initial stock" : "Stock"}</th>
                </tr>
              </thead>
              <tbody>
                {JAR_SIZES.map((s) => {
                  const d = priceOk && burnOk ? deriveVariant(s, price, burn) : null;
                  const existing = product?.variants.find((v) => v.label === s.label);
                  return (
                    <tr key={s.label}>
                      <td>
                        {s.label} <span className="text-muted">· {s.label === "Classic" && Number(f.weightGrams) > 0 ? `${Number(f.weightGrams)} g` : s.jarSize}</span>
                      </td>
                      <td className="num">{d ? inr(price + d.priceAdjustment) : "—"}</td>
                      <td className="num">{d ? `${d.burnTime} hrs` : "—"}</td>
                      <td className="num">
                        {isNew ? (
                          <input
                            type="number"
                            min={0}
                            step={1}
                            inputMode="numeric"
                            aria-label={`Initial stock, ${s.label}`}
                            className={`input ml-auto h-9 w-24 text-right ${fieldErrors[`stock.${s.label}`] ? "border-danger" : ""}`}
                            value={f.stock[s.label]}
                            onChange={(e) => set("stock", { ...f.stock, [s.label]: e.target.value })}
                          />
                        ) : existing ? (
                          <span className="inline-flex items-center gap-2">
                            <span className="tabular-nums">{existing.stockCount}</span>
                            <StockBadge count={existing.stockCount} />
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="hint">
            Petite and Grand prices follow the Classic price, as on the storefront.
            {!isNew && (
              <>
                {" "}Adjust stock in <Link href="/inventory" className="text-crimson underline">Inventory</Link>.
              </>
            )}
          </p>
        </section>

        {/* Fragrance pyramid */}
        <section>
          <h3 className="eyebrow mb-3">Fragrance pyramid</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="pf-top" label="Top notes" hint="First 15 minutes">
              <NotesInput id="pf-top" value={f.topNotes} onChange={(v) => set("topNotes", v)} placeholder="Bergamot, Pink Pepper" />
            </Field>
            <Field id="pf-heart" label="Heart notes" hint="The soul of the scent">
              <NotesInput id="pf-heart" value={f.heartNotes} onChange={(v) => set("heartNotes", v)} placeholder="Damask Rose, Saffron" />
            </Field>
            <Field id="pf-base" label="Base notes" hint="Lingers for hours">
              <NotesInput id="pf-base" value={f.baseNotes} onChange={(v) => set("baseNotes", v)} placeholder="Sandalwood, Amber" />
            </Field>
          </div>
        </section>

        {/* Look */}
        <section>
          <h3 className="eyebrow mb-3">Storefront look</h3>
          <div className="grid gap-4 sm:grid-cols-[auto_1fr_1fr_1fr] sm:items-end">
            <JarGlyph jarColor={/^#[0-9a-fA-F]{6}$/.test(f.jarColor) ? f.jarColor : "#8B1E24"} waxColor={/^#[0-9a-fA-F]{6}$/.test(f.waxColor) ? f.waxColor : "#EFE2C8"} size={64} />
            <Field id="pf-short" label="Jar label">
              <input id="pf-short" className="input" maxLength={40} placeholder="Sandal · Oud" value={f.shortNotes} onChange={(e) => set("shortNotes", e.target.value)} />
            </Field>
            {(["jarColor", "waxColor"] as const).map((k) => (
              <Field key={k} id={`pf-${k}`} label={k === "jarColor" ? "Jar colour" : "Wax colour"} error={fieldErrors[k]}>
                <div className="flex gap-2">
                  <input
                    type="color"
                    aria-label={k === "jarColor" ? "Pick jar colour" : "Pick wax colour"}
                    className="h-[42px] w-12 shrink-0 cursor-pointer rounded-[10px] border border-line-strong bg-ivory p-1"
                    value={/^#[0-9a-fA-F]{6}$/.test(f[k]) ? f[k] : "#000000"}
                    onChange={(e) => set(k, e.target.value.toUpperCase())}
                  />
                  <input id={`pf-${k}`} className="input font-mono text-sm uppercase" maxLength={7} value={f[k]} onChange={(e) => set(k, e.target.value)} />
                </div>
              </Field>
            ))}
          </div>
        </section>

        {/* Image */}
        <section>
          <h3 className="eyebrow mb-3">Image</h3>
          <ImageField value={f.imageUrl} onChange={(v) => set("imageUrl", v)} storefrontUrl={storefrontUrl} />
        </section>

        {/* Flags */}
        <section className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-4 rounded-xl border border-line bg-white p-4">
            <span>
              <span className="block font-medium">Bestseller</span>
              <span className="text-xs text-muted">Featured first on the storefront</span>
            </span>
            <Switch checked={f.isBestseller} onChange={(v) => set("isBestseller", v)} label="Bestseller" />
          </label>
          <label className="flex items-center justify-between gap-4 rounded-xl border border-line bg-white p-4">
            <span>
              <span className="block font-medium">On sale (in stock)</span>
              <span className="text-xs text-muted">Off shows the candle as sold out. It turns off automatically when all jar sizes reach 0.</span>
            </span>
            <Switch checked={f.inStock} onChange={(v) => set("inStock", v)} label="On sale" />
          </label>
        </section>
      </form>
    </Modal>
  );
}
