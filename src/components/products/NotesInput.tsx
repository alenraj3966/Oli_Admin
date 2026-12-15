"use client";

import { X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

/** Tag-style input for fragrance notes: type and press Enter or comma to add. */
export function NotesInput({ id, value, onChange, placeholder }: { id: string; value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");

  const commit = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const next = [...value];
    for (const p of parts) if (!next.some((n) => n.toLowerCase() === p.toLowerCase()) && next.length < 8) next.push(p.slice(0, 60));
    onChange(next);
    setDraft("");
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit(draft);
    } else if (e.key === "Backspace" && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-[10px] border border-line-strong bg-ivory px-2 py-1.5 focus-within:border-gold focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(197,155,67,.22)]">
      {value.map((n) => (
        <span key={n} className="inline-flex items-center gap-1 rounded-full bg-sandalwood px-2.5 py-0.5 text-xs text-ink">
          {n}
          <button type="button" className="text-muted hover:text-crimson" onClick={() => onChange(value.filter((x) => x !== n))} aria-label={`Remove ${n}`}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        className="min-w-[120px] flex-1 bg-transparent px-1 text-sm outline-none"
        value={draft}
        placeholder={value.length ? "" : placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => commit(draft)}
        disabled={value.length >= 8}
      />
    </div>
  );
}
