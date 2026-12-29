// Shapes mirror DaysRateBackend serializers. Decimal values arrive as
// strings and stay strings: the frontend formats them, never does FX maths.

export type Currency = {
  code: string;
  name: string;
  symbol: string;
  minor_units: number;
  is_active: boolean;
};

export type CurrencyPair = {
  id: number;
  base: string;
  quote: string;
  is_active: boolean;
  display_order: number;
};

export type Country = {
  /** What the institution and branch APIs take as `country`. */
  id?: number;
  iso_code: string;
  name: string;
  default_currency: string | null;
};

export const DELIVERY_METHODS = ["BANK_DEPOSIT", "MOBILE_WALLET", "CASH_PICKUP", "BRANCH"] as const;
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

export const SORT_OPTIONS = ["net_payout", "total_fees", "delivery_time", "rate"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export type QuoteType = "INDICATIVE" | "EXECUTABLE";

export type Quotation = {
  id: number;
  pair: string;
  source: number;
  source_name: string;
  /** The provider's type, e.g. "BANK"; null for a reference feed. */
  institution_type?: string | null;
  institution_type_label?: string | null;
  buy_rate: string | null;
  sell_rate: string | null;
  mid_rate: string | null;
  fixed_fee?: string | null;
  variable_fee_bps?: number | null;
  delivery_method?: DeliveryMethod | "";
  estimated_delivery_minutes?: number | null;
  quote_type: QuoteType;
  rate_timestamp: string;
  status: string;
};

export type ResultInstitution = {
  name: string;
  slug: string;
  logo: string | null;
  verified: boolean;
  /** Institution type code and its display label, e.g. "BANK" / "Bank". */
  type?: string;
  type_label?: string;
};

export type ComparisonResult = {
  id: number;
  rank: number;
  provider_name: string;
  provider_verified: boolean;
  institution: ResultInstitution | null;
  exchange_rate: string | null;
  net_payout: string;
  fixed_fee: string;
  variable_fee: string;
  total_fees: string;
  spread_bps: number | null;
  delivery_method: DeliveryMethod;
  estimated_delivery_minutes: number | null;
  min_amount: string | null;
  max_amount: string | null;
  rate_source: string;
  source_type: string;
  last_updated: string;
  valid_until: string;
  quote_type: QuoteType;
  handoff_available: boolean;
  /** Paid placement. Not sent by the API yet; when true the card is labelled "Sponsored". */
  is_sponsored?: boolean;
  calculation_breakdown: Record<string, string | number | null>;
};

export type ExclusionCode =
  | "stale"
  | "no_current_quote"
  | "not_eligible"
  | "outside_limits"
  | "delivery_method"
  | "not_viable"
  | "other";

export type ComparisonQuery = {
  id: string;
  send_currency: string;
  receive_currency: string;
  send_amount: string;
  country: string | null;
  delivery_method: DeliveryMethod | "";
  sort_by: SortOption;
  pair: string;
  pair_supported: boolean;
  excluded_summary: Partial<Record<ExclusionCode, number>>;
  created_at: string;
  results: ComparisonResult[];
};

export type ComparisonRequest = {
  send_currency: string;
  receive_currency: string;
  send_amount: string;
  country?: string;
  delivery_method?: DeliveryMethod;
  sort_by?: SortOption;
};

export type HandoffChannel = "WEB" | "ANDROID" | "IOS" | "CAMPAIGN_LANDING" | "ORGANIC_SEARCH" | "OTHER";

export type HandoffRequest = {
  comparison_result: number;
  channel: HandoffChannel;
  campaign?: string;
};

export type HandoffResponse = {
  /** Unique handoff reference (also sent to the provider as dr_click). */
  reference: string;
  click_id: string;
  /** Final https URL on the provider's approved domain. */
  destination_url: string;
  /** Short-lived Days Rate link that records the visit and redirects. */
  redirect_url: string;
  expires_at: string;
  opens_provider_app: boolean;
};

// --- Institution directory (GET /directory/...) ---------------------------

export type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };

export type DirectoryInstitution = {
  slug: string;
  display_name: string;
  legal_name: string;
  institution_type: string;
  institution_type_label: string;
  country: { iso_code: string; name: string };
  logo: string | null;
  description: string;
  supported_currencies: string[];
  branch_count: number;
  verified_at: string | null;
  /** From the institution's current (non-stale) rates. Absent on older API versions. */
  current_pairs?: number;
  delivery_methods?: { value: string; label: string }[];
  rates_updated_at?: string | null;
};

export type DirectoryBranch = {
  id: number;
  name: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state_region: string;
  postal_code: string;
  country: string;
  latitude: string | null;
  longitude: string | null;
  phone: string;
  supported_currencies: string[];
  available_services: { value: string; label: string }[];
  operating_hours: {
    weekday: number;
    weekday_label: string;
    opens_at: string | null;
    closes_at: string | null;
    is_closed: boolean;
    timezone: string;
  }[];
};

export type DirectoryRate = {
  id: number;
  pair: string;
  branch: string | null;
  buy_rate: string | null;
  sell_rate: string | null;
  mid_rate: string | null;
  fixed_fee: string;
  variable_fee_bps: number;
  delivery_method: string;
  quote_type: QuoteType;
  rate_timestamp: string;
  valid_until: string;
};

export type DirectoryInstitutionDetail = DirectoryInstitution & {
  regulator: string;
  licence_number: string;
  registration_number: string;
  year_established: number | null;
  /** https only; null when the institution has no secure website on record. */
  website_url: string | null;
  business_email: string;
  business_phone: string;
  registered_address: string;
  branches: DirectoryBranch[];
  current_rates: DirectoryRate[];
};

export type DirectoryFilters = {
  types: { value: string; label: string }[];
  countries: { iso_code: string; name: string }[];
  currencies: string[];
};

// --- Academy -------------------------------------------------------------------

export const CONTENT_TYPES = ["ARTICLE", "GUIDE", "VIDEO", "INTERVIEW", "MODULE", "RESOURCE", "FAQ"] as const;
export type AcademyContentType = (typeof CONTENT_TYPES)[number];

export type AcademyCategory = { slug: string; name: string; description: string; article_count: number };
type CategoryRef = { slug: string; name: string };

export type AcademyArticle = {
  slug: string;
  content_type: AcademyContentType;
  title: string;
  summary: string;
  category: CategoryRef;
  tags: { slug: string; name: string }[];
  byline: string;
  cover_image: string | null;
  has_video: boolean;
  is_featured: boolean;
  reading_minutes: number;
  published_at: string;
  updated_at: string;
};

export type AcademyArticleDetail = AcademyArticle & {
  /** The backend's small Markdown subset (no HTML). */
  body: string;
  video: { url: string; plays_in_app: boolean } | null;
  attachments: { id: number; title: string; url: string; size_bytes: number | null }[];
  quiz: { id: number; title: string; question_count: number; pass_percent: number } | null;
  seo_title: string;
  seo_description: string;
};

export type AcademyCourse = {
  slug: string;
  title: string;
  summary: string;
  category: CategoryRef;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  cover_image: string | null;
  lesson_count: number;
  published_at: string;
};

export type AcademyCourseDetail = AcademyCourse & { lessons: AcademyArticle[]; seo_title: string; seo_description: string };

export type Quiz = {
  id: number;
  title: string;
  article: string;
  pass_percent: number;
  questions: { id: number; text: string; choose_many: boolean; options: { id: number; text: string }[] }[];
};

export type QuizResult = {
  correct: number;
  total: number;
  percent: number;
  passed: boolean;
  pass_percent: number;
  detail: { question: number; text: string; correct: boolean; explanation: string; chosen: string[]; answer: string[] }[];
};

// --- Market insights --------------------------------------------------------------

export const RATE_TYPES = ["INDICATIVE", "EXECUTABLE", "REFERENCE"] as const;
export type RateType = (typeof RATE_TYPES)[number];
export type RateTypeInfo = { code: RateType; label: string; meaning: string };

/** `average` and the rest are null whenever `status` isn't "ok". Never read a null as zero. */
export type MarketPoint = {
  date: string;
  status: "ok" | "insufficient" | "no_data";
  average: string | null;
  median: string | null;
  low: string | null;
  high: string | null;
  spread_pct: string | null;
  spread_providers: number;
  providers: number;
  quotes: number;
};

export type MarketFigures = {
  days_total: number;
  days_ok: number;
  days_insufficient: number;
  days_no_data: number;
  availability_pct: string | null;
  period_average: string | null;
  first: { date: string; average: string } | null;
  last: { date: string; average: string } | null;
  change_pct: string | null;
  highest_daily_average: string | null;
  lowest_daily_average: string | null;
  average_spread_pct: string | null;
  volatility_pct: string | null;
  volatility_sample: number;
  providers_min: number;
  providers_max: number;
  quotes: number;
};

export type MarketEnvelope = {
  rate_type: RateTypeInfo;
  period: { from: string; to: string };
  minimum_providers: number;
  freshness: { generated_at: string; latest_rate_at: string | null; up_to_date: boolean };
};

export type MarketPair = { pair: string; base: string; quote: string; rate_types: RateType[] };
export type HistoricalRates = MarketEnvelope & { pair: string; summary: MarketFigures; series: MarketPoint[] };
export type MarketSummary = MarketEnvelope & { pairs: { pair: string; summary: MarketFigures }[] };
export type MarketRegion = { country: string; country_name: string; summary: MarketFigures };
export type RegionalInsights = MarketEnvelope & { pair: string; regions: MarketRegion[] };
export type MarketDispersion = {
  days_ok: number;
  days_total: number;
  average_gap_pct: string | null;
  widest_gap_pct: string | null;
  latest: { date: string; low: string; median: string; high: string; providers: number } | null;
};
export type ProviderComparison = MarketEnvelope & { pair: string; comparison: MarketDispersion };

export const REPORT_KINDS = ["DAILY", "WEEKLY", "PAIR", "COMPARISON", "REGIONAL", "RESEARCH"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export type MarketReport = {
  slug: string;
  kind: ReportKind;
  title: string;
  summary: string;
  period_start: string;
  period_end: string;
  pairs: string[];
  published_at: string;
};

export type MarketReportDetail = MarketReport & {
  body: string;
  figures: {
    pair: string;
    rate_class: RateType;
    summary: MarketFigures;
    series: MarketPoint[];
    regions?: MarketRegion[];
    dispersion?: MarketDispersion;
  }[];
  data_sources: string;
  methodology: string;
  methodology_version: string;
  data_through: string | null;
};

export type MarketMethodology = {
  version: string;
  text: string;
  minimum_providers: number;
  minimum_volatility_points: number;
  public_history_days: number;
  rate_types: RateTypeInfo[];
  not_published: string[];
};
