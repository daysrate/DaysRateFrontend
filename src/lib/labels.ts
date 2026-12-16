import type { DeliveryMethod, ExclusionCode, SortOption } from "./api/types";

export const DELIVERY_METHOD_LABELS: Record<DeliveryMethod, string> = {
  BANK_DEPOSIT: "Bank transfer",
  MOBILE_WALLET: "Mobile wallet",
  CASH_PICKUP: "Cash pickup",
  BRANCH: "Physical counter",
};

export const SORT_LABELS: Record<SortOption, string> = {
  net_payout: "Highest net payout",
  total_fees: "Lowest total fees",
  delivery_time: "Fastest delivery",
  rate: "Highest exchange rate",
};

export const EXCLUSION_LABELS: Record<ExclusionCode, string> = {
  stale: "rate too old to show as current",
  no_current_quote: "no current rate published",
  not_eligible: "provider temporarily unavailable",
  outside_limits: "amount outside the provider's limits",
  delivery_method: "doesn't offer the chosen delivery method",
  not_viable: "fees exceed the amount",
  other: "other reasons",
};
