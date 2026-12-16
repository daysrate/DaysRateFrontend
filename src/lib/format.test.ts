import { describe, expect, it } from "vitest";

import { formatDecimal, formatDuration, formatMoney, formatRate } from "./format";

describe("formatDecimal", () => {
  it("groups thousands without going through a float", () => {
    expect(formatDecimal("12345678901234567.89")).toBe("12,345,678,901,234,567.89");
  });

  it("truncates rather than rounds, so a shown payout never exceeds the calculated one", () => {
    expect(formatDecimal("1492.999", 2)).toBe("1,492.99");
  });

  it("pads to the requested precision", () => {
    expect(formatDecimal("5", 2)).toBe("5.00");
  });

  it("shows a dash for missing values", () => {
    expect(formatDecimal(null)).toBe("—");
  });
});

describe("formatMoney / formatRate / formatDuration", () => {
  it("formats money with its currency code", () => {
    expect(formatMoney("1492500.00", "NGN")).toBe("1,492,500.00 NGN");
  });

  it("drops trailing zeros on rates but keeps two decimals", () => {
    expect(formatRate("1500.00000000")).toBe("1,500.00");
    expect(formatRate("0.00066667")).toBe("0.000666");
  });

  it("says when delivery time is not stated instead of guessing", () => {
    expect(formatDuration(null)).toBe("Not stated");
    expect(formatDuration(90)).toBe("2 h");
  });
});
