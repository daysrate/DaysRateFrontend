// TEST FIXTURES ONLY — never imported by application code. Shapes mirror the
// backend serializers so tests break if the contract drifts.
import type { ComparisonQuery, ComparisonResult, Country, Currency, CurrencyPair } from "@/lib/api/types";

export const currencies: Currency[] = [
  { code: "USD", name: "US Dollar", symbol: "$", minor_units: 2, is_active: true },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦", minor_units: 2, is_active: true },
  { code: "GBP", name: "Pound Sterling", symbol: "£", minor_units: 2, is_active: true },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", minor_units: 0, is_active: true },
];

export const pairs: CurrencyPair[] = [
  { id: 1, base: "USD", quote: "NGN", is_active: true, display_order: 1 },
  { id: 2, base: "GBP", quote: "NGN", is_active: true, display_order: 2 },
];

export const countries: Country[] = [
  { iso_code: "NG", name: "Nigeria", default_currency: "NGN" },
  { iso_code: "US", name: "United States", default_currency: "USD" },
];

const inAnHour = () => new Date(Date.now() + 3_600_000).toISOString();

export function makeResult(overrides: Partial<ComparisonResult> = {}): ComparisonResult {
  return {
    id: 11,
    rank: 1,
    provider_name: "Alpha BDC",
    provider_verified: true,
    institution: { name: "Alpha BDC", slug: "alpha-bdc", logo: null, verified: true },
    exchange_rate: "1500.00000000",
    net_payout: "1492500.00",
    fixed_fee: "5.00",
    variable_fee: "0.00",
    total_fees: "5.00",
    spread_bps: null,
    delivery_method: "BANK_DEPOSIT",
    estimated_delivery_minutes: 30,
    min_amount: "10.00",
    max_amount: null,
    rate_source: "Alpha BDC (manual)",
    source_type: "MANUAL_SUBMISSION",
    last_updated: new Date().toISOString(),
    valid_until: inAnHour(),
    quote_type: "INDICATIVE",
    handoff_available: true,
    calculation_breakdown: {},
    ...overrides,
  };
}

export function makeQuery(overrides: Partial<ComparisonQuery> = {}): ComparisonQuery {
  return {
    id: "6f1c1a52-1111-4c3b-9f7e-000000000001",
    send_currency: "USD",
    receive_currency: "NGN",
    send_amount: "1000.00",
    country: null,
    delivery_method: "",
    sort_by: "net_payout",
    pair: "USD/NGN",
    pair_supported: true,
    excluded_summary: {},
    created_at: new Date().toISOString(),
    results: [
      makeResult(),
      makeResult({
        id: 12,
        rank: 2,
        provider_name: "Beta Remit",
        provider_verified: false,
        institution: null,
        net_payout: "1480000.00",
        quote_type: "EXECUTABLE",
        handoff_available: false,
        source_type: "REFERENCE_FEED",
      }),
    ],
    ...overrides,
  };
}
