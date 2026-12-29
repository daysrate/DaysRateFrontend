// @vitest-environment node
import { http, HttpResponse } from "msw";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";

import { server } from "@/test/server";
import MarketRatesPage from "./page";

const BASE = "http://127.0.0.1:8000/api/v1";
const URL = `${BASE}/market-intelligence/market-summary/`;
const quote = (over = {}) => ({
  id: 1, pair: "USD/NGN", source: 1, source_name: "Example BDC", buy_rate: "1500.00000000", sell_rate: "1512.50000000", mid_rate: null,
  fixed_fee: "2.00", variable_fee_bps: 50, delivery_method: "BANK_DEPOSIT", estimated_delivery_minutes: 30, quote_type: "INDICATIVE",
  rate_timestamp: new Date(Date.now() - 5 * 60_000).toISOString(), status: "CURRENT", ...over,
});

function reference(current: unknown[] = [quote()]) {
  server.use(
    http.get(`${BASE}/currency-pairs/`, () =>
      HttpResponse.json([
        { id: 1, base: "USD", quote: "NGN", is_active: true, display_order: 1 },
        { id: 2, base: "GBP", quote: "NGN", is_active: true, display_order: 2 },
      ]),
    ),
    http.get(`${BASE}/rates/current/`, () => HttpResponse.json(current)),
    http.get(`${BASE}/market-intelligence/historical-rates/`, () => HttpResponse.json({ detail: "x" }, { status: 500 })),
  );
}
const figures = (over = {}) => ({ days_total: 30, days_ok: 20, days_insufficient: 5, days_no_data: 5, availability_pct: "66.7", period_average: "1510.25", first: null, last: null, change_pct: "1.20", highest_daily_average: null, lowest_daily_average: null, average_spread_pct: null, volatility_pct: null, volatility_sample: 0, quotes: 80, providers_min: 3, providers_max: 5, ...over });
const body = (over = {}) => ({
  rate_type: { key: "INDICATIVE", label: "Indicative rates", meaning: "Rates providers published; not guaranteed." },
  period: { from: "2026-11-22", to: "2026-12-21" }, minimum_providers: 3,
  freshness: { generated_at: "2026-12-22T00:00:00Z", latest_rate_at: "2026-12-21T10:00:00Z", up_to_date: true },
  pairs: [{ pair: "USD/NGN", summary: figures() }], ...over,
});
const render = async (pair?: string) =>
  renderToStaticMarkup(await MarketRatesPage({ searchParams: Promise.resolve(pair ? { pair } : {}) }));

describe("live rates page", () => {
  beforeEach(() => reference());

  it("lists each provider's current rate and fees for the chosen pair", async () => {
    server.use(http.get(URL, () => HttpResponse.json(body())));
    const html = await render();
    expect(html).toContain("Example BDC");
    expect(html).toContain("1,512.50");
    // 2.00 fixed + 0.50% of 1,000 = 7.00, worked out exactly
    expect(html).toContain("7.00 USD");
    expect(html).toContain("2.00 USD + 0.50%");
    expect(html).toContain("Bank transfer");
    expect(html).toContain('href="/compare?amount=1000&amp;from=USD&amp;to=NGN"');
  });

  it("leads with the best current rate and today's figures, and never bridges a missing day", async () => {
    const pt = (date: string, average: string | null, status = "ok") => ({
      date, status, average, median: average, low: average && "1498.00", high: average && "1526.42", spread_pct: average && "1.90", spread_providers: 6, providers: 6, quotes: 6,
    });
    reference([quote(), quote({ id: 2, source: 2, source_name: "Example Bank", sell_rate: "1526.42000000" })]);
    server.use(
      http.get(URL, () => HttpResponse.json(body())),
      http.get(`${BASE}/market-intelligence/historical-rates/`, () =>
        HttpResponse.json({ ...body(), pair: "USD/NGN", summary: figures({ lowest_daily_average: "1501.00", highest_daily_average: "1527.00" }), series: [pt("2026-12-21", "1500.00"), pt("2026-12-22", "1506.30")] }),
      ),
    );
    const html = await render();
    expect(html).toContain("1,526.42");
    expect(html).toContain("Best rate from 2 providers");
    expect(html).toContain("(+0.42%)");
    expect(html).toContain("1,501 – 1,527");
    expect(html).toContain("1.90%");
  });

  it("follows the pair in the address and ignores one it doesn't know", async () => {
    server.use(http.get(URL, () => HttpResponse.json(body())));
    expect(await render("gbp/ngn")).toContain("GBP → NGN");
    expect(await render("XXX/YYY")).toContain("USD → NGN");
  });

  it("says so when a pair has no current rate instead of showing an old one", async () => {
    reference([]);
    server.use(http.get(URL, () => HttpResponse.json(body())));
    expect(await render()).toContain("No current USD/NGN rates");
  });

  it("shows averages with the rule for publishing them", async () => {
    server.use(http.get(URL, () => HttpResponse.json(body())));
    const html = await render();
    expect(html).toContain("USD/NGN");
    expect(html).toContain("20 of 30");
    expect(html).toContain("at least 3 providers contribute");
    expect(html).toContain("Indicative rates");
    expect(html).not.toContain("out of date");
  });

  it("says Not enough data instead of showing a zero or a guess", async () => {
    server.use(http.get(URL, () => HttpResponse.json(body({ pairs: [{ pair: "GBP/NGN", summary: figures({ period_average: null, change_pct: null, days_ok: 0 }) }] }))));
    const html = await render();
    expect(html.match(/Not enough data<\/span>/g)?.length).toBe(2);
    expect(html).toContain("0 of 30");
    expect(html).not.toMatch(/>0\.00</);
  });

  it("warns when the latest rate is not recent", async () => {
    server.use(http.get(URL, () => HttpResponse.json(body({ freshness: { generated_at: "x", latest_rate_at: "2026-11-01T00:00:00Z", up_to_date: false } }))));
    expect(await render()).toContain("treat these figures as out of date");
  });

  it("says when no rate has been received", async () => {
    server.use(http.get(URL, () => HttpResponse.json(body({ freshness: { generated_at: "x", latest_rate_at: null, up_to_date: false } }))));
    expect(await render()).toContain("No rate has been received in this period.");
  });

  it("shows no rates, not stale ones, when the service is down", async () => {
    server.use(
      http.get(URL, () => HttpResponse.json({ detail: "x" }, { status: 500 })),
      http.get(`${BASE}/currency-pairs/`, () => HttpResponse.json({ detail: "x" }, { status: 500 })),
    );
    const html = await render();
    expect(html).toContain("temporarily unavailable");
    expect(html).not.toContain("<table");
  });

  it("explains an empty list of pairs", async () => {
    server.use(http.get(URL, () => HttpResponse.json(body({ pairs: [] }))), http.get(`${BASE}/currency-pairs/`, () => HttpResponse.json([])));
    expect(await render()).toContain("No currency pairs yet");
  });
});
