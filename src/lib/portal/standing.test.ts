import { describe, expect, it } from "vitest";

import { ordinal, payoutOn1000, percentChange, rankAmong } from "./standing";

describe("standing", () => {
  it("works out the payout on 1,000 the way the engine does", () => {
    // (1000 − 3) × 1527.10
    expect(payoutOn1000({ sell_rate: "1527.10", fixed_fee: "3.00", variable_fee_bps: 0 })).toBe("1522518.70");
    expect(payoutOn1000({ sell_rate: null, buy_rate: null })).toBeNull();
  });

  it("ranks by payout, ties sharing the better place", () => {
    expect(rankAmong("1522518.70", ["1521840.74", "1517000.00"])).toEqual({ rank: 1, of: 3 });
    expect(rankAmong("1500000.00", ["1521840.74", "1500000.00", null])).toEqual({ rank: 2, of: 3 });
  });

  it("names places and percentage differences", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]);
    expect(percentChange("1527.10", "1526.42")).toBe("0.04");
    expect(percentChange("1", "0")).toBeNull();
  });
});
