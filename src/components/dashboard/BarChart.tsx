"use client";

import { useId, useState } from "react";

export type Bar = { key: number; label: string; longLabel: string; value: number; detail?: string };

/** Rounds up to a "nice" axis maximum (1, 2, 2.5, 5 × 10ⁿ). */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return step * exp;
}

/**
 * Single-series column chart, one bar per month. Thin columns with 4px rounded data-ends
 * anchored to the baseline, a recessive grid, a hover/focus tooltip on each bar, and the
 * selected month labelled directly.
 */
export function BarChart({
  bars,
  format,
  axisFormat,
  selected,
  onSelect,
  height = 190,
  label,
}: {
  bars: Bar[];
  format: (v: number) => string;
  axisFormat: (v: number) => string;
  selected: number | null;
  onSelect: (key: number) => void;
  height?: number;
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const tipId = useId();
  const max = niceMax(Math.max(...bars.map((b) => b.value)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const active = hover ?? null;
  const activeBar = bars.find((b) => b.key === active);
  const activeIndex = bars.findIndex((b) => b.key === active);

  return (
    <div className="relative" role="group" aria-label={label}>
      <div className="flex" style={{ height }}>
        {/* Y axis */}
        <div className="relative w-14 shrink-0 text-right text-[.68rem] tabular-nums text-muted">
          {ticks.map((t) => (
            <span key={t} className="absolute right-2 leading-none" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
              {axisFormat(t)}
            </span>
          ))}
        </div>
        {/* Plot */}
        <div className="relative flex-1 border-b border-line-strong">
          {ticks.slice(1).map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden />
          ))}
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}>
            {bars.map((b, i) => {
              const pct = (b.value / max) * 100;
              const isSel = selected === b.key;
              const isHover = hover === b.key;
              return (
                <button
                  key={b.key}
                  type="button"
                  className="group relative flex h-full items-end justify-center px-[18%] outline-none"
                  onPointerEnter={() => setHover(b.key)}
                  onPointerLeave={() => setHover((h) => (h === b.key ? null : h))}
                  onFocus={() => setHover(b.key)}
                  onBlur={() => setHover((h) => (h === b.key ? null : h))}
                  onClick={() => onSelect(b.key)}
                  aria-label={`${b.longLabel}: ${format(b.value)}${b.detail ? `, ${b.detail}` : ""}`}
                  aria-pressed={isSel}
                  aria-describedby={isHover ? tipId : undefined}
                >
                  {isSel && b.value > 0 && (
                    <span
                      className={`absolute hidden whitespace-nowrap text-[.7rem] sm:block font-semibold tabular-nums text-ink ${
                        i === 0 ? "left-0" : i === bars.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"
                      }`}
                      style={{ bottom: `calc(${pct}% + 6px)` }}
                    >
                      {format(b.value)}
                    </span>
                  )}
                  <span
                    className={`block w-full max-w-9 rounded-t-[4px] transition-[height,background-color,box-shadow] duration-500 ${
                      isSel ? "bg-crimson-deep shadow-[0_0_0_2px_#fff,0_0_0_4px_#C59B43]" : isHover ? "bg-[#A3343A]" : "bg-crimson"
                    } group-focus-visible:shadow-[0_0_0_2px_#fff,0_0_0_4px_#C59B43]`}
                    style={{ height: b.value > 0 ? `max(${pct}%, 3px)` : 0 }}
                  />
                </button>
              );
            })}
          </div>
          {activeBar && (
            <div
              id={tipId}
              role="tooltip"
              className="pointer-events-none absolute z-10 min-w-[140px] -translate-x-1/2 rounded-lg border border-line-gold bg-white px-3 py-2 text-xs shadow-luxe"
              style={{
                // Keep the tooltip inside the plot near the first/last month.
                left: `clamp(72px, ${((activeIndex + 0.5) / bars.length) * 100}%, calc(100% - 72px))`,
                bottom: `calc(${Math.min(88, (activeBar.value / max) * 100)}% + 14px)`,
              }}
            >
              <p className="text-sm font-semibold tabular-nums text-ink">{format(activeBar.value)}</p>
              <p className="text-muted">{activeBar.longLabel}</p>
              {activeBar.detail && <p className="mt-0.5 text-muted">{activeBar.detail}</p>}
            </div>
          )}
        </div>
      </div>
      {/* X axis */}
      <div className="ml-14 grid text-center text-[.68rem] uppercase tracking-wider text-muted" style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}>
        {bars.map((b) => (
          <span key={b.key} className={`pt-2 ${selected === b.key ? "font-semibold text-crimson" : ""}`}>
            <span className="hidden sm:inline">{b.label}</span>
            <span className="sm:hidden" aria-hidden>{b.label.charAt(0)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
