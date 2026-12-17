import { apiFetch, apiUrl } from "./client";
import type {
  ComparisonQuery,
  ComparisonRequest,
  Country,
  Currency,
  CurrencyPair,
  DirectoryFilters,
  DirectoryInstitution,
  DirectoryInstitutionDetail,
  Paginated,
  HandoffRequest,
  HandoffResponse,
  Quotation,
} from "./types";

// Reference data changes rarely; an hour of server-side caching is safe.
const REFERENCE_DATA = { next: { revalidate: 3600 } };

export const getCurrencies = () => apiFetch<Currency[]>("currencies", REFERENCE_DATA);
export const getCurrencyPairs = () => apiFetch<CurrencyPair[]>("currency-pairs", REFERENCE_DATA);
export const getCountries = () => apiFetch<Country[]>("countries", REFERENCE_DATA);

/** Latest CURRENT quotation per source for one pair. */
export const getCurrentRates = (pair: string) =>
  apiFetch<Quotation[]>(`rates/current?pair=${encodeURIComponent(pair)}`, { next: { revalidate: 60 } });

/** Persisted search — every call is a new, timestamped comparison. */
export const searchComparison = (request: ComparisonRequest) =>
  apiFetch<ComparisonQuery>("comparisons/search", {
    method: "POST",
    body: JSON.stringify(request),
    cache: "no-store",
  });

export const getComparison = (id: string) =>
  apiFetch<ComparisonQuery>(`comparisons/${encodeURIComponent(id)}`, { cache: "no-store" });

export const createHandoff = (request: HandoffRequest) =>
  apiFetch<HandoffResponse>("handoffs", {
    method: "POST",
    body: JSON.stringify(request),
    cache: "no-store",
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The same-origin redirect link for a handoff. The /backend proxy passes the
 * backend's 302 straight to the browser, so the visit is recorded and the
 * browser lands on the provider's approved URL. Null for a malformed
 * reference — never build a link from one.
 */
export const handoffRedirectUrl = (reference: string): string | null =>
  UUID.test(reference) ? apiUrl(`handoffs/${reference}/redirect`) : null;

export type ContactMessage = {
  name: string;
  email: string;
  phone_number?: string;
  msg_subject: string;
  message: string;
  /** Honeypot; always empty from real visitors. */
  website?: string;
};

export function submitContactMessage(body: ContactMessage) {
  return apiFetch<{ status: "received" }>("config/contact/submit", {
    method: "POST",
    body: JSON.stringify(body),
    cache: "no-store",
  });
}

// --- Institution directory ---------------------------------------------------

export type DirectoryQuery = { search?: string; country?: string; type?: string; currency?: string; page?: number };

/** Profiles change rarely; five minutes keeps the directory cheap to serve. */
export function getDirectory(query: DirectoryQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "" && !(key === "page" && value === 1)) params.set(key, String(value));
  }
  const qs = params.toString();
  return apiFetch<Paginated<DirectoryInstitution>>(`directory/institutions${qs ? `?${qs}` : ""}`, { next: { revalidate: 300 } });
}

export const getDirectoryFilters = () => apiFetch<DirectoryFilters>("directory/filters", { next: { revalidate: 300 } });

/**
 * Includes current rates, so it is cached for a minute only. Every rate
 * carries its own timestamp and validity, and the page re-checks expiry in
 * the browser, so caching can never make a rate look current.
 */
export const getInstitution = (slug: string) =>
  apiFetch<DirectoryInstitutionDetail>(`directory/institutions/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } });
