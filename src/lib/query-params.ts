export type RawParams = Record<string, string | string[] | undefined>;

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export const slugParam = (v: string | string[] | undefined) => (/^[a-z0-9_-]{1,120}$/i.test(one(v)) ? one(v) : "");

export function pageParam(v: string | string[] | undefined): number {
  const n = Number.parseInt(one(v), 10);
  return n >= 1 && n <= 1000 ? n : 1;
}

export function choice<T extends string>(v: string | string[] | undefined, allowed: readonly T[]): T | "" {
  const value = one(v).toUpperCase() as T;
  return allowed.includes(value) ? value : "";
}

export function href(path: string, params: Record<string, string | number>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && !(k === "page" && v === 1)) qs.set(k, String(v));
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}
