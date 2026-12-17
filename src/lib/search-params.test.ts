import { describe, expect, it } from "vitest";

import { pairs } from "@/test/fixtures";
import {
  calculatorSchema,
  campaignFrom,
  isSupportedCorridor,
  parseCompareSearch,
  toComparisonRequest,
  toQueryString,
} from "./search-params";

const valid = { amount: "1000", from: "USD", to: "NGN", sendCountry: "", receiveCountry: "", method: "" as const };

describe("calculatorSchema", () => {
  it.each([
    ["", "Enter an amount"],
    ["abc", "Use numbers only, with up to 2 decimal places"],
    ["10.555", "Use numbers only, with up to 2 decimal places"],
    ["0.5", "Amount must be at least 1"],
    ["-5", "Use numbers only, with up to 2 decimal places"],
  ])("rejects amount %j", (amount, message) => {
    const result = calculatorSchema.safeParse({ ...valid, amount });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(message);
  });

  it("rejects the same currency on both sides", () => {
    const result = calculatorSchema.safeParse({ ...valid, to: "USD" });
    expect(result.error?.issues[0].message).toBe("Choose two different currencies");
  });

  it("accepts a valid search", () => {
    expect(calculatorSchema.safeParse(valid).success).toBe(true);
  });
});

describe("corridors", () => {
  it("treats either stored direction as supported, since the engine inverts", () => {
    expect(isSupportedCorridor(pairs, "USD", "NGN")).toBe(true);
    expect(isSupportedCorridor(pairs, "NGN", "USD")).toBe(true);
    expect(isSupportedCorridor(pairs, "USD", "JPY")).toBe(false);
  });
});

describe("URL round trip", () => {
  it("survives toQueryString -> parseCompareSearch", () => {
    const search = { ...valid, receiveCountry: "NG", method: "CASH_PICKUP" as const, sort: "total_fees" as const };
    expect(parseCompareSearch(new URLSearchParams(toQueryString(search)))).toEqual(search);
  });

  it("falls back to safe defaults for junk optional params", () => {
    const parsed = parseCompareSearch(new URLSearchParams("amount=50&from=USD&to=NGN&sort=hacked&method=<script>"));
    expect(parsed?.sort).toBe("net_payout");
    expect(parsed?.method).toBe("");
  });

  it("rejects a search without a valid amount", () => {
    expect(parseCompareSearch(new URLSearchParams("amount=lots&from=USD&to=NGN"))).toBeNull();
  });

  it("sends the receiving country as the backend's single country field", () => {
    const request = toComparisonRequest({ ...valid, sendCountry: "US", receiveCountry: "NG", sort: "net_payout" });
    expect(request).toEqual({ send_amount: "1000", send_currency: "USD", receive_currency: "NGN", country: "NG", sort_by: "net_payout" });
  });

  it("carries a well-formed campaign code and drops a malformed one", () => {
    const withCampaign = parseCompareSearch(new URLSearchParams("amount=50&from=USD&to=NGN&campaign=spring-fx"));
    expect(withCampaign?.campaign).toBe("spring-fx");
    expect(toQueryString(withCampaign!)).toContain("campaign=spring-fx");
    const junk = parseCompareSearch(new URLSearchParams("amount=50&from=USD&to=NGN&campaign=<script>"));
    expect(junk?.campaign).toBeUndefined();
    expect(toComparisonRequest(withCampaign!)).not.toHaveProperty("campaign");
  });

  it("reads the campaign from a landing URL", () => {
    expect(campaignFrom("?campaign=summer_27")).toBe("summer_27");
    expect(campaignFrom("?campaign=a%20b")).toBeUndefined();
    expect(campaignFrom("")).toBeUndefined();
  });
});
