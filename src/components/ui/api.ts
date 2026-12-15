"use client";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

/** JSON fetch for the admin API. An expired session sends the admin back to the login screen. */
export async function api<T>(url: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method ?? "GET",
      headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError("Network error — check your connection and try again.", 0);
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (res.status === 401) {
    // Full reload on purpose: discards the client router cache of protected pages.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    throw new ApiRequestError(data.error ?? "Session expired", 401, data.code);
  }
  if (!res.ok) throw new ApiRequestError(data.error ?? `Request failed (${res.status})`, res.status, data.code);
  return data as T;
}

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong.");

/** Appends a note when the storefront refresh call failed. Its pages read live data, so the edit still shows on the next page load. */
export function syncNote(storefrontSynced: boolean | null | undefined) {
  return storefrontSynced === false ? " The storefront refresh call failed; check STOREFRONT_URL and REVALIDATE_SECRET." : "";
}
