import { z } from "zod";
import { DELIVERY_METHODS, SORT_OPTIONS, type ComparisonRequest } from "./api/types";

/** Two-decimal positive amount, as a string so it reaches the API unchanged. */
const amount = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d+(\.\d{1,2})?$/, "Use numbers only, with up to 2 decimal places")
  .refine((v) => Number(v) >= 1, "Amount must be at least 1")
  .refine((v) => Number(v) <= 10_000_000, "Amount is above the maximum we can compare");

const currencyCode = z.string().regex(/^[A-Z]{3}$/, "Choose a currency");
const countryCode = z.union([z.string().regex(/^[A-Z]{2}$/), z.literal("")]);

/** A Days Rate campaign code (same shape as the backend's slug). */
const campaignCode = z.string().regex(/^[a-z0-9_-]{1,60}$/i);

export const calculatorSchema = z
  .object({
    amount,
    from: currencyCode,
    to: currencyCode,
    sendCountry: countryCode,
    receiveCountry: countryCode,
    method: z.union([z.enum(DELIVERY_METHODS), z.literal("")]),
  })
  .refine((v) => v.from !== v.to, { path: ["to"], message: "Choose two different currencies" });

export type CalculatorValues = z.infer<typeof calculatorSchema>;

export const compareSearchSchema = z.object({
  amount,
  from: currencyCode,
  to: currencyCode,
  sendCountry: countryCode.catch(""),
  receiveCountry: countryCode.catch(""),
  method: z.union([z.enum(DELIVERY_METHODS), z.literal("")]).catch(""),
  sort: z.enum(SORT_OPTIONS).catch("net_payout"),
  // Campaign landing links carry ?campaign=<code> through the journey in
  // the URL only (nothing stored in the browser); the backend decides
  // whether it is a real, running campaign.
  campaign: campaignCode.optional().catch(undefined),
});

export type CompareSearch = z.infer<typeof compareSearchSchema>;

export function toQueryString(search: CompareSearch): string {
  const params = new URLSearchParams();
  params.set("amount", search.amount);
  params.set("from", search.from);
  params.set("to", search.to);
  if (search.sendCountry) params.set("sendCountry", search.sendCountry);
  if (search.receiveCountry) params.set("receiveCountry", search.receiveCountry);
  if (search.method) params.set("method", search.method);
  if (search.sort !== "net_payout") params.set("sort", search.sort);
  if (search.campaign) params.set("campaign", search.campaign);
  return params.toString();
}

/** The campaign code in a URL query string, if it is well-formed. */
export function campaignFrom(query: string): string | undefined {
  const parsed = campaignCode.safeParse(new URLSearchParams(query).get("campaign") ?? "");
  return parsed.success ? parsed.data : undefined;
}

export function parseCompareSearch(params: URLSearchParams): CompareSearch | null {
  const raw = Object.fromEntries(params.entries());
  const parsed = compareSearchSchema.safeParse({ sendCountry: "", receiveCountry: "", method: "", ...raw });
  return parsed.success ? parsed.data : null;
}

/**
 * The backend takes one `country`; it is stored with the search but does not
 * yet filter providers. The receiving country is the meaningful one for
 * delivery, so that is what is sent.
 */
export function toComparisonRequest(search: CompareSearch): ComparisonRequest {
  return {
    send_amount: search.amount,
    send_currency: search.from,
    receive_currency: search.to,
    ...(search.receiveCountry ? { country: search.receiveCountry } : {}),
    ...(search.method ? { delivery_method: search.method } : {}),
    sort_by: search.sort,
  };
}

export function defaultSearch(): CompareSearch {
  return {
    amount: process.env.NEXT_PUBLIC_DEFAULT_SEND_AMOUNT ?? "1000",
    from: process.env.NEXT_PUBLIC_DEFAULT_SEND_CURRENCY ?? "USD",
    to: process.env.NEXT_PUBLIC_DEFAULT_RECEIVE_CURRENCY ?? "NGN",
    sendCountry: "",
    receiveCountry: "",
    method: "",
    sort: "net_payout",
  };
}

/** A corridor is supported if either direction exists — the engine inverts. */
export function isSupportedCorridor(pairs: { base: string; quote: string }[], from: string, to: string): boolean {
  return pairs.some((p) => (p.base === from && p.quote === to) || (p.base === to && p.quote === from));
}
