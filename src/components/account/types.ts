/** Computed by the backend from verified providers' current quotes; null when none is current. */
export type BestOffer = {
  provider_name: string;
  net_payout: string;
  exchange_rate: string;
  last_updated: string;
  offers_count: number;
} | null;

export type WatchItem = {
  id: number;
  send_currency: string;
  receive_currency: string;
  send_amount: string;
  created_at: string;
  best_offer: BestOffer;
};

export type RateAlert = {
  id: number;
  send_currency: string;
  receive_currency: string;
  send_amount: string;
  target_payout: string;
  is_active: boolean;
  created_at: string;
  last_checked_at: string | null;
  triggered_at: string | null;
  triggered_payout: string | null;
  triggered_provider: string;
  best_offer: BestOffer;
};

export type CurrencyOption = { code: string; name: string };
