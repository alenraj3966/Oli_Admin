"use client";

import { RotateCcw } from "lucide-react";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const db = /DATABASE_URL|connect|ECONN|P10\d\d/i.test(error.message);
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-2 text-3xl text-crimson-deep">{db ? "Can’t reach the database" : "This page couldn’t load"}</h1>
      <p className="mt-3 text-sm text-muted">
        {db
          ? "Check that DATABASE_URL points at the storefront’s PostgreSQL database and that it’s reachable."
          : "Please try again. If it keeps happening, check the server logs."}
        {error.digest && <span className="mt-2 block font-mono text-xs">Ref: {error.digest}</span>}
      </p>
      <button className="btn btn-primary mt-6" onClick={reset}>
        <RotateCcw className="size-4" /> Try again
      </button>
    </div>
  );
}
