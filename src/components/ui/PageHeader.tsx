import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-1 text-4xl text-crimson-deep">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Small jar glyph in the product's own jar and wax colours, used when there is no photo. */
export function JarGlyph({ jarColor, waxColor, size = 40 }: { jarColor: string; waxColor: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#F6EFE2" />
      <path d="M20 6c2.4 3.2 3.4 5 3.4 6.8a3.4 3.4 0 0 1-6.8 0c0-1.8 1-3.6 3.4-6.8z" fill="#C59B43" />
      <rect x="11" y="16" width="18" height="18" rx="3.5" fill={jarColor} />
      <rect x="11" y="16" width="18" height="4.5" rx="2" fill={waxColor} />
      <rect x="11" y="24" width="18" height="2" fill="#C59B43" opacity=".8" />
    </svg>
  );
}
