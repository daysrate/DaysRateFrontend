import { describe, expect, it } from "vitest";

import { formatDecimal, formatDuration, formatMoney, formatRate, previewPayout, raiseByBps, subtractDecimal, timesThousand } from "./format";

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

describe("subtractDecimal", () => {
  it("subtracts exactly, keeping the larger scale", () => {
    expect(subtractDecimal("1522518.70", "1526420.00")).toBe("-3901.30");
    expect(subtractDecimal("0.30", "0.1")).toBe("0.20");
    expect(subtractDecimal("5", "5.00")).toBe("0.00");
    expect(subtractDecimal("0.05", "1")).toBe("-0.95");
  });

  it("refuses anything that isn't a plain decimal", () => {
    expect(subtractDecimal("1e3", "1")).toBeNull();
  });
});

describe("previewPayout", () => {
  it("matches the backend's standard formula, rounded down", () => {
    // (1000 − 2 − 5) × 1526.92 = 1,516,231.56 (the comparison engine's figure for the same quote)
    expect(previewPayout("1000", "2.00", "50", "1526.92000000")).toBe("1516231.56");
    expect(previewPayout("100", "0", "0", "0.333333")).toBe("33.33");
  });

  it("gives nothing when fees use up the amount or an input is malformed", () => {
    expect(previewPayout("10", "10", "0", "1500")).toBeNull();
    expect(previewPayout("1000", "0", "x", "1500")).toBeNull();
    expect(previewPayout("1000", "0", "0", "")).toBeNull();
  });
});

describe("timesThousand", () => {
  it("shifts the decimal point three places without rounding", () => {
    expect(timesThousand("28.42")).toBe("28420");
    expect(timesThousand("0.0123")).toBe("12.3");
    expect(timesThousand("1.2345678")).toBe("1234.5678");
  });
});

describe("raiseByBps", () => {
  it("adds a percentage exactly and rounds up to the cent", () => {
    expect(raiseByBps("1521840.74", 50)).toBe("1529449.95");
    expect(raiseByBps("100", 100)).toBe("101.00");
    expect(raiseByBps("0.01", 50)).toBe("0.02");
    expect(raiseByBps("abc", 50)).toBeNull();
  });
});
