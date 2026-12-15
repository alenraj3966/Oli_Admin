import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-sand px-4">
      <div className="card max-w-md p-8 text-center">
        <p className="eyebrow">404</p>
        <h1 className="mt-2 text-3xl text-crimson-deep">Page not found</h1>
        <p className="mt-2 text-sm text-muted">That page doesn’t exist in the Oli admin portal.</p>
        <Link href="/" className="btn btn-primary mt-6">Back to overview</Link>
      </div>
    </main>
  );
}
