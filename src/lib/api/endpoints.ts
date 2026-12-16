import { apiFetch } from "./client";
import type {
  ComparisonQuery,
  ComparisonRequest,
  Country,
  Currency,
  CurrencyPair,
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

export const createHandoff = (comparisonResultId: number) =>
  apiFetch<HandoffResponse>("handoffs", {
    method: "POST",
    body: JSON.stringify({ comparison_result: comparisonResultId }),
    cache: "no-store",
  });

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
