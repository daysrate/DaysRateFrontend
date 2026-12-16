import type { DirectoryParams } from "@/components/institutions/directory-filters";

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Normalise directory URL params; anything malformed is dropped, not passed on. */
export function parseDirectoryParams(raw: Raw): DirectoryParams & { page: number } {
  const upper = (v: string) => v.trim().toUpperCase();
  const country = upper(first(raw.country));
  const type = upper(first(raw.type));
  const currency = upper(first(raw.currency));
  const page = Number.parseInt(first(raw.page), 10);
  return {
    search: first(raw.search).trim().slice(0, 100),
    country: /^[A-Z]{2}$/.test(country) ? country : "",
    type: /^[A-Z_]{2,40}$/.test(type) ? type : "",
    currency: /^[A-Z]{3}$/.test(currency) ? currency : "",
    page: Number.isFinite(page) && page >= 1 && page <= 1000 ? page : 1,
  };
}

export function directoryHref(params: Partial<DirectoryParams> & { page?: number }): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && !(key === "page" && value === 1)) qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `/institutions?${s}` : "/institutions";
}
