import { apiFetch, apiUrl } from "./client";
import type {
  AcademyArticle,
  AcademyArticleDetail,
  AcademyCategory,
  AcademyCourse,
  AcademyCourseDetail,
  ComparisonQuery,
  ComparisonRequest,
  Country,
  Currency,
  CurrencyPair,
  DirectoryFilters,
  DirectoryInstitution,
  DirectoryInstitutionDetail,
  HistoricalRates,
  MarketMethodology,
  MarketPair,
  MarketReport,
  MarketReportDetail,
  MarketSummary,
  Paginated,
  ProviderComparison,
  Quiz,
  QuizResult,
  RegionalInsights,
  HandoffRequest,
  HandoffResponse,
  Quotation,
} from "./types";

// Reference data changes rarely; an hour of server-side caching is safe.
const REFERENCE_DATA = { next: { revalidate: 3600 } };

export const getCurrencies = () => apiFetch<Currency[]>("currencies", REFERENCE_DATA);
export const getCurrencyPairs = () => apiFetch<CurrencyPair[]>("currency-pairs", REFERENCE_DATA);
export const getCountries = () => apiFetch<Country[]>("countries", REFERENCE_DATA);

/** Latest CURRENT quotation per source for one pair, optionally only one type of provider. */
export const getCurrentRates = (pair: string, institutionType?: string) =>
  apiFetch<Quotation[]>(
    `rates/current?pair=${encodeURIComponent(pair)}${institutionType ? `&institution_type=${encodeURIComponent(institutionType)}` : ""}`,
    { next: { revalidate: 60 } },
  );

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
export const getDirectory = (query: DirectoryQuery) =>
  apiFetch<Paginated<DirectoryInstitution>>(withQuery("directory/institutions", query), { next: { revalidate: 300 } });

function withQuery(path: string, query: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "" && !(key === "page" && value === 1)) params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export const getDirectoryFilters = () => apiFetch<DirectoryFilters>("directory/filters", { next: { revalidate: 300 } });

/**
 * Includes current rates, so it is cached for a minute only. Every rate
 * carries its own timestamp and validity, and the page re-checks expiry in
 * the browser, so caching can never make a rate look current.
 */
export const getInstitution = (slug: string) =>
  apiFetch<DirectoryInstitutionDetail>(`directory/institutions/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } });

// --- Academy -------------------------------------------------------------------

const ACADEMY = { next: { revalidate: 300 } };

export type AcademyQuery = { search?: string; category?: string; type?: string; tag?: string; page?: number };

export const getAcademyCategories = () => apiFetch<AcademyCategory[]>("academy/categories", ACADEMY);
export const getAcademyArticles = (query: AcademyQuery) =>
  apiFetch<Paginated<AcademyArticle>>(withQuery("academy/articles", query), ACADEMY);
export const getAcademyArticle = (slug: string) =>
  apiFetch<AcademyArticleDetail>(`academy/articles/${encodeURIComponent(slug)}`, ACADEMY);
export const getAcademyCourses = (query: { page?: number } = {}) =>
  apiFetch<Paginated<AcademyCourse>>(withQuery("academy/courses", query), ACADEMY);
export const getAcademyCourse = (slug: string) =>
  apiFetch<AcademyCourseDetail>(`academy/courses/${encodeURIComponent(slug)}`, ACADEMY);
export const getQuiz = (id: number) => apiFetch<Quiz>(`academy/quizzes/${id}`, { cache: "no-store" });
/** Scored by the backend and not stored: the website has no accounts. */
export const checkQuiz = (id: number, answers: Record<number, number[]>) =>
  apiFetch<QuizResult>(`academy/quizzes/${id}/check`, { method: "POST", body: JSON.stringify({ answers }), cache: "no-store" });

// --- Market insights -------------------------------------------------------------

/** Daily figures; each response says when its newest rate arrived. */
const MARKET = { next: { revalidate: 300 } };

export type MarketQuery = { pair?: string; rate_type?: string; from?: string; to?: string; institution_type?: string };

export const getMarketPairs = () => apiFetch<MarketPair[]>("market-intelligence/pairs", MARKET);
export const getHistoricalRates = (q: MarketQuery) => apiFetch<HistoricalRates>(withQuery("market-intelligence/historical-rates", q), MARKET);
export const getMarketSummary = (q: MarketQuery) => apiFetch<MarketSummary>(withQuery("market-intelligence/market-summary", q), MARKET);
export const getProviderComparison = (q: MarketQuery) =>
  apiFetch<ProviderComparison>(withQuery("market-intelligence/provider-comparison", q), MARKET);
export const getRegionalInsights = (q: MarketQuery) =>
  apiFetch<RegionalInsights>(withQuery("market-intelligence/regional-insights", q), MARKET);
export const getMethodology = () => apiFetch<MarketMethodology>("market-intelligence/methodology", MARKET);
export const getMarketReports = (q: { kind?: string; pair?: string; page?: number; page_size?: number }) =>
  apiFetch<Paginated<MarketReport>>(withQuery("market-intelligence/reports", q), MARKET);
export const getMarketReport = (slug: string) =>
  apiFetch<MarketReportDetail>(`market-intelligence/reports/${encodeURIComponent(slug)}`, MARKET);

export type DataProductListing = { code: string; name: string; description: string; kind: string };
export const getDataCatalogue = () => apiFetch<DataProductListing[]>("data-products", { next: { revalidate: 300 } });
