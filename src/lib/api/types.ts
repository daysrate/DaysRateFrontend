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
  buy_rate: string | null;
  sell_rate: string | null;
  mid_rate: string | null;
  quote_type: QuoteType;
  rate_timestamp: string;
  status: string;
};

export type ResultInstitution = {
  name: string;
  slug: string;
  logo: string | null;
  verified: boolean;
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
