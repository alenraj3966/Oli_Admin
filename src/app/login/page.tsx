import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const raw = Array.isArray(next) ? next[0] : next;
  // Only same-site relative paths, never "//evil.com" or absolute URLs.
  const redirectTo = raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : "/";

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-[radial-gradient(120%_90%_at_80%_10%,#A3262D_0%,#8B1E24_30%,#631216_70%,#4A0D10_100%)] px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_119px,rgba(197,155,67,.07)_119px_120px)]"
      />
      <div className="relative w-full max-w-md animate-rise">
        <div className="rounded-[22px] border border-line-gold bg-ivory p-8 shadow-[0_40px_80px_-30px_rgba(0,0,0,.6)] sm:p-10">
          <div className="text-center">
            <p className="font-serif text-5xl font-semibold tracking-[.32em] text-crimson" style={{ paddingLeft: ".32em" }}>
              OLI
            </p>
            <p className="mt-1 text-[.62rem] uppercase tracking-[.42em] text-gold-ink">Maison de Bougies</p>
            <div className="mx-auto my-6 flex items-center gap-3 text-gold">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold" />
              <span className="text-[.65rem] uppercase tracking-[.3em]">Admin Portal</span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold" />
            </div>
          </div>
          <LoginForm redirectTo={redirectTo} />
        </div>
        <p className="mt-5 text-center text-xs text-gold-light/80">Private area · Authorised staff only</p>
      </div>
    </main>
  );
}
