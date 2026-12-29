export type PostResult = { ok: boolean; status: number; data: Record<string, unknown> };

/** POST JSON or FormData from the browser; never throws on HTTP errors. */
export async function post(url: string, body: Record<string, string> | FormData): Promise<PostResult> {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: isForm ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: isForm ? body : JSON.stringify(body),
    });
    const text = await response.text();
    let data: Record<string, unknown> = {};
    try {
      const parsed = text ? JSON.parse(text) : {};
      data = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      data = {};
    }
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}

/** First backend message for a field, from either { field: ["msg"] } or { detail }. */
export function fieldError(data: Record<string, unknown>, field: string): string | undefined {
  const value = data[field];
  if (Array.isArray(value) && value.length) return String(value[0]);
  return typeof value === "string" ? value : undefined;
}
