/**
 * Product analytics seam (Phase 4 §18). No vendor is wired yet, so events go
 * to the console in development and nowhere in production. Event props are
 * typed to keep identifying or sensitive financial data out: amounts are
 * reported as a coarse bucket, never the exact figure.
 */
type Events = {
  calculator_interacted: { field: "amount" | "send_currency" | "receive_currency" | "delivery_method" | "swap" };
  comparison_submitted: { pair: string; amount_bucket: string; delivery_method: string | null };
  comparison_viewed: { pair: string; result_count: number; pair_supported: boolean };
  comparison_filter_used: { filter: string; value: string };
  quotation_expanded: { rank: number };
  provider_cta_clicked: { rank: number; click_id: string };
  provider_cta_failed: { rank: number; code: string };
  contact_submitted: { topic: string };
};

export function amountBucket(amount: string): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "unknown";
  const edges = [100, 500, 1000, 5000, 10000, 50000];
  const upper = edges.find((edge) => value < edge);
  return upper ? `<${upper}` : `>=${edges[edges.length - 1]}`;
}

export function track<E extends keyof Events>(event: E, props: Events[E]): void {
  if (process.env.NODE_ENV === "development") {
    console.debug("[analytics]", event, props);
  }
}
