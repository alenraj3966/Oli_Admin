"use client";

import {
  Boxes,
  ChevronsLeft,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  ShoppingBag,
  Tags,
  Users,
  X,
  Flame,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/orders", label: "Orders", icon: ShoppingBag },
  { href: "/products", label: "Candles", icon: Flame },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/customers", label: "Customers", icon: Users },
] as const;

const COLLAPSE_KEY = "oli-admin:sidebar-collapsed";
const listeners = new Set<() => void>();
const collapseStore = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  get: () => localStorage.getItem(COLLAPSE_KEY) === "1",
  set(v: boolean) {
    localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
    listeners.forEach((l) => l());
  },
};

export function AdminShell({ email, storefrontUrl, children }: { email: string; storefrontUrl: string | null; children: ReactNode }) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(collapseStore.subscribe, collapseStore.get, () => false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Close the mobile drawer whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  async function signOut() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    // Full reload on purpose: discards the client router cache of protected pages.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));

  const sidebar = (compact: boolean) => (
    <div className="flex h-full flex-col bg-[linear-gradient(180deg,#631216_0%,#4A0D10_100%)] text-ivory">
      <div className={`flex h-[72px] items-center border-b border-gold/20 ${compact ? "justify-center px-2" : "justify-between px-5"}`}>
        <Link href="/" className="leading-none" aria-label="Oli Admin home">
          {compact ? (
            <span className="font-serif text-2xl font-semibold text-gold-light">O</span>
          ) : (
            <>
              <span className="block font-serif text-[1.7rem] font-semibold tracking-[.3em] text-ivory">OLI</span>
              <span className="text-[.55rem] uppercase tracking-[.38em] text-gold-light">Admin Portal</span>
            </>
          )}
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              title={compact ? label : undefined}
              aria-current={active ? "page" : undefined}
              className={`group relative flex h-11 items-center gap-3 rounded-xl text-sm tracking-wide transition-colors ${
                compact ? "justify-center" : "px-3.5"
              } ${active ? "bg-ivory text-crimson shadow-[0_8px_20px_-12px_rgba(0,0,0,.6)]" : "text-ivory/75 hover:bg-white/10 hover:text-ivory"}`}
            >
              {active && <span className="absolute -left-3 top-2 bottom-2 w-1 rounded-r bg-gold" aria-hidden />}
              <Icon className={`size-[18px] shrink-0 ${active ? "text-crimson" : "text-gold-light"}`} aria-hidden />
              {!compact && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-gold/20 p-3">
        {storefrontUrl && (
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noreferrer"
            title={compact ? "Open storefront" : undefined}
            className={`flex h-10 items-center gap-3 rounded-xl text-sm text-ivory/70 hover:bg-white/10 hover:text-ivory ${compact ? "justify-center" : "px-3.5"}`}
          >
            <ExternalLink className="size-4 text-gold-light" aria-hidden />
            {!compact && "View storefront"}
          </a>
        )}
        <button
          onClick={signOut}
          disabled={signingOut}
          title={compact ? "Sign out" : undefined}
          className={`flex h-10 w-full items-center gap-3 rounded-xl text-sm text-ivory/70 hover:bg-white/10 hover:text-ivory ${compact ? "justify-center" : "px-3.5"}`}
        >
          {signingOut ? <span className="spinner text-gold-light" /> : <LogOut className="size-4 text-gold-light" aria-hidden />}
          {!compact && "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden border-r border-crimson-night transition-[width] duration-300 lg:block ${collapsed ? "w-[76px]" : "w-64"}`}
      >
        {sidebar(collapsed)}
        <button
          onClick={() => collapseStore.set(!collapsed)}
          className="absolute -right-3.5 top-[58px] grid size-7 place-items-center rounded-full border border-line-gold bg-ivory text-crimson shadow-luxe hover:bg-sand"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronsLeft className={`size-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-crimson-night/50" onClick={() => setMobileOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 w-72 animate-rise">
            {sidebar(false)}
            <button className="absolute right-3 top-5 grid size-8 place-items-center rounded-lg text-ivory hover:bg-white/10" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}

      <div className={`transition-[padding] duration-300 ${collapsed ? "lg:pl-[76px]" : "lg:pl-64"}`}>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-ivory/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button className="icon-btn lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <span className="font-serif text-xl font-semibold tracking-[.28em] text-crimson lg:hidden">OLI</span>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-right text-xs leading-tight text-muted sm:block">
              Signed in as
              <br />
              <span className="font-medium text-ink">{email}</span>
            </span>
            <span className="grid size-9 place-items-center rounded-full bg-crimson font-serif text-lg text-gold-light" aria-hidden>
              {email.charAt(0).toUpperCase()}
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
