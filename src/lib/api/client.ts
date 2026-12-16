export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** A stable machine-readable code from the backend, when it sends one. */
  get code(): string | undefined {
    if (this.body && typeof this.body === "object" && "code" in this.body) {
      return String((this.body as { code: unknown }).code);
    }
    return undefined;
  }
}

/**
 * Browser calls go through the same-origin /backend rewrite; server
 * components call the Django API directly (API_BASE_URL is server-only).
 */
export function apiUrl(path: string): string {
  const clean = path.replace(/^\/+|\/+$/g, "");
  if (typeof window === "undefined") {
    const base = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";
    const [pathname, query] = clean.split("?");
    return `${base}/api/v1/${pathname}/${query ? `?${query}` : ""}`;
  }
  return `${window.location.origin}/backend/${clean}`;
}

function messageFrom(status: number, body: unknown): string {
  if (body && typeof body === "object") {
    if ("detail" in body) return String((body as { detail: unknown }).detail);
    const first = Object.values(body as Record<string, unknown>)[0];
    if (Array.isArray(first) && first.length) return String(first[0]);
  }
  if (Array.isArray(body) && body.length) return String(body[0]);
  return `Request failed (${status})`;
}

export async function apiFetch<T>(path: string, init: RequestInit & { next?: NextFetchRequestConfig } = {}): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  const text = await response.text();
  const body = text ? safeJson(text) : null;
  if (!response.ok) throw new ApiError(response.status, body, messageFrom(response.status, body));
  return body as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
