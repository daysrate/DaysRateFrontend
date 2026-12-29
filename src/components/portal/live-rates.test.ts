import { describe, expect, it } from "vitest";

import type { Quotation } from "@/lib/api/types";
import type { OwnQuotation } from "@/lib/portal/types";
import { liveRows } from "./live-rates";
import { historyStatus } from "./rates";

const now = Date.parse("2026-12-22T12:00:00Z");
const q = (over: Partial<OwnQuotation>): OwnQuotation => ({
  id: 1, pair: "USD/NGN", source_name: "Mine", branch: 1, buy_rate: null, sell_rate: "1526.42", fixed_fee: "3.00", variable_fee_bps: 0,
  delivery_method: "BANK_DEPOSIT", quote_type: "EXECUTABLE", rate_timestamp: "2026-12-22T11:00:00Z", status: "CURRENT", rejection_reason: "",
  stale_at: "2026-12-22T13:00:00Z", branch_name: "HQ", ...over,
});

describe("historyStatus", () => {
  it("names the rate in use, replaced ones, soon-stale and held ones", () => {
    const rows = [
      q({ id: 4, stale_at: "2026-12-22T12:38:00Z" }),
      q({ id: 3 }),
      q({ id: 2, pair: "USD/KES", status: "UNDER_REVIEW" }),
      q({ id: 1, pair: "GBP/NGN", stale_at: "2026-12-22T11:59:00Z" }),
    ];
    const s = historyStatus(rows, now);
    expect(s.get(4)?.label).toMatch(/^Stale in 38 minutes$/);
    expect(s.get(3)?.label).toBe("Replaced");
    expect(s.get(2)?.label).toBe("Held for review");
    expect(s.get(1)?.label).toBe("Stale");
  });
});

describe("liveRows", () => {
  it("ranks the newest accepted rate per pair and says whether customers see it", () => {
    const market = new Map<string, Quotation[] | undefined>([
      ["USD/NGN", [
        { id: 5, source_name: "Mine", sell_rate: "1526.42", fixed_fee: "3.00", variable_fee_bps: 0 },
        { id: 6, source_name: "Other", sell_rate: "1530.00", fixed_fee: "0.00", variable_fee_bps: 0 },
      ] as Quotation[]],
    ]);
    const [row] = liveRows([q({ id: 5 }), q({ id: 4 })], market, now);
    expect(row.quote.id).toBe(5);
    expect(row.live).toBe(true);
    expect(row.rank).toEqual({ rank: 2, of: 2 });
    expect(row.bestRate).toBe("1530.00");
  });
});
