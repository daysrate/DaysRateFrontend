export class PortalError extends Error {
  constructor(
    public readonly status: number,
    public readonly data: Record<string, unknown>,
    message: string,
  ) {
    super(message);
  }
  /** First backend message for a field. */
  field(name: string): string | undefined {
    const v = this.data[name];
    if (Array.isArray(v) && v.length) return String(v[0]);
    return typeof v === "string" ? v : undefined;
  }
}

function describe(status: number, data: Record<string, unknown>): string {
  if (typeof data.detail === "string") return data.detail;
  for (const v of Object.values(data)) {
    if (Array.isArray(v) && v.length) return String(v[0]);
    if (typeof v === "string") return v;
  }
  if (status === 429) return "Too many requests. Please try again in a moment.";
  if (status === 404) return "That wasn't found, or you don't have access to it.";
  if (status === 403) return "You don't have permission to do that.";
  return `Something went wrong (${status}). Please try again.`;
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

/** Call the signed-in proxy. A lapsed session sends the browser through /api/auth/refresh and back. */
export const portal = <T,>(method: Method, path: string, body?: unknown) => request<T>("/api/portal", method, path, body);

/** The same, for a customer's own watchlist and rate alerts. */
export const me = <T,>(method: Method, path: string, body?: unknown) => request<T>("/api/me", method, path, body);

/** The same, for staff screens (platform-admin APIs). The backend decides who may do what. */
export const internal = <T,>(method: Method, path: string, body?: unknown) => request<T>("/api/internal", method, path, body);

async function request<T>(prefix: string, method: Method, path: string, body?: unknown): Promise<T> {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const response = await fetch(`${prefix}/${path.replace(/^\/+|\/+$/g, "")}`, {
    method,
    headers: body === undefined || isForm ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new PortalError(0, {}, "We couldn't reach Days Rate. Check your connection and try again.");

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (response.status === 401 && typeof window !== "undefined") {
    window.location.assign(`/api/auth/refresh?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    throw new PortalError(401, {}, "Your session expired. Reloading…");
  }
  if (!response.ok) {
    const obj = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : Array.isArray(data) && data.length ? { detail: String(data[0]) } : {};
    throw new PortalError(response.status, obj, describe(response.status, obj));
  }
  return data as T;
}

export type Page<T> = { results: T[] } | T[];
export const rows = <T,>(page: Page<T> | undefined): T[] => (Array.isArray(page) ? page : (page?.results ?? []));
