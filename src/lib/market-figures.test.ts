import { describe, expect, it } from "vitest";

import type { MarketPoint, Quotation } from "./api/types";
import { bestRate, dayOverDay, latestOkDay } from "./market-figures";

const point = (date: string, average: string | null, status: MarketPoint["status"] = "ok") =>
  ({ date, status, average, median: null, low: null, high: null, spread_pct: null, spread_providers: 0, providers: 3, quotes: 3 }) as MarketPoint;

const quote = (id: number, sell: string | null, mid: string | null = null) =>
  ({ id, pair: "USD/NGN", source: id, source_name: `P${id}`, buy_rate: null, sell_rate: sell, mid_rate: mid, quote_type: "INDICATIVE", rate_timestamp: "2026-12-22T12:00:00Z", status: "CURRENT" }) as Quotation;

describe("dayOverDay", () => {
  it("compares the last two consecutive ok days", () => {
    expect(dayOverDay([point("2026-12-21", "1500.00"), point("2026-12-22", "1506.30")])?.pct).toBe("0.42");
  });
  it("is null when either day lacks data", () => {
    expect(dayOverDay([point("2026-12-21", null, "insufficient"), point("2026-12-22", "1506.30")])).toBeNull();
  });
  it("never bridges a missing day", () => {
    expect(dayOverDay([point("2026-12-20", "1500.00"), point("2026-12-22", "1506.30")])).toBeNull();
  });
});

describe("bestRate and latestOkDay", () => {
  it("picks the highest comparable rate, falling back to mid", () => {
    expect(bestRate([quote(1, "1500.10"), quote(2, null, "1510.00"), quote(3, "1505.00")])?.rate).toBe("1510.00");
    expect(bestRate([])).toBeNull();
  });
  it("never counts a reference feed (no institution) as a provider's best rate", () => {
    const reference = { ...quote(9, null, "1540.00"), institution_type: null };
    expect(bestRate([quote(1, "1520.00"), reference, quote(3, "1530.00")])?.rate).toBe("1530.00");
    expect(bestRate([reference])).toBeNull();
  });
  it("returns the latest day only when it is ok", () => {
    expect(latestOkDay([point("2026-12-22", null, "insufficient")])).toBeNull();
    expect(latestOkDay([point("2026-12-22", "1.2")])?.average).toBe("1.2");
  });
});
