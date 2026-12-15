"use client";

import { ImageOff, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { MAX_IMAGE_DATA_URL } from "@/lib/constants";

const MAX_EDGE = 1200;
/** Aim for ~300 KB per photo; a busier image may exceed this, up to MAX_IMAGE_DATA_URL. */
const TARGET_DATA_URL = 400_000;

/** Downscales an image file in the browser and returns a compact data URL (WebP, JPEG fallback). */
async function fileToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let url = "";
  for (const quality of [0.85, 0.72, 0.6]) {
    url = canvas.toDataURL("image/webp", quality);
    if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= TARGET_DATA_URL) return url;
  }
  if (url.length <= MAX_IMAGE_DATA_URL) return url;
  throw new Error("That image is too large even after compression. Try a smaller photo.");
}

export function ImageField({ value, onChange, storefrontUrl }: { value: string; onChange: (v: string) => void; storefrontUrl: string | null }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brokenFor, setBrokenFor] = useState<string | null>(null);

  const isData = value.startsWith("data:");
  const preview = value.startsWith("/") && !value.startsWith("//") && storefrontUrl ? storefrontUrl + value : value;
  const broken = brokenFor === preview;

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      setError("Use a PNG, JPEG, WebP or GIF image.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onChange(await fileToDataUrl(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t read that image.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
      <div className="relative grid aspect-square place-items-center overflow-hidden rounded-xl border border-line-gold bg-sand">
        {value && !broken ? (
          <img src={preview} alt="Candle preview" className="size-full object-cover" onError={() => setBrokenFor(preview)} />
        ) : (
          <div className="flex flex-col items-center gap-1 p-3 text-center text-xs text-muted">
            <ImageOff className="size-6" aria-hidden />
            {broken ? "Couldn’t load this image" : "No image"}
          </div>
        )}
        {busy && <div className="absolute inset-0 grid place-items-center bg-ivory/70"><span className="spinner text-crimson" /></div>}
      </div>
      <div className="space-y-2">
        <label htmlFor="pf-image" className="label">Image URL</label>
        <div className="flex gap-2">
          <input
            id="pf-image"
            className="input"
            placeholder="https://… or /images/candles/name.svg"
            value={isData ? "Uploaded image (stored with the candle)" : value}
            readOnly={isData}
            onChange={(e) => onChange(e.target.value.trim())}
          />
          {value && (
            <button type="button" className="icon-btn shrink-0 self-center" onClick={() => onChange("")} aria-label="Remove image">
              <X className="size-4" />
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
          <Upload className="size-3.5" /> Upload photo
        </button>
        {error && <p className="field-error">{error}</p>}
        <p className="hint">
          Uploads are resized to {MAX_EDGE}px and saved in the shared database, so the storefront can show them. You can also paste a direct https:// image link.
          With no image, the storefront draws the candle from its jar and wax colours.
        </p>
      </div>
    </div>
  );
}
