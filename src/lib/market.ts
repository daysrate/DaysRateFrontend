import { RATE_TYPES, type MarketPoint, type RateType, type ReportKind } from "./api/types";
import { choice, one, type RawParams } from "./query-params";

export const RANGES = [7, 30, 90, 365] as const;

export const RATE_TYPE_OPTIONS: Record<RateType, string> = {
  INDICATIVE: "Indicative provider rates",
  EXECUTABLE: "Executable quotations",
  REFERENCE: "Reference rates",
};

export const REPORT_KIND_LABELS: Record<ReportKind, string> = {
  DAILY: "Daily summary",
  WEEKLY: "Weekly summary",
  PAIR: "Currency pair analysis",
  COMPARISON: "Market comparison",
  REGIONAL: "Regional insight",
  RESEARCH: "Research",
};

/** Figures are UTC days, and the backend's history limit counts from its UTC today. */
export function dateRange(days: number, now = new Date()): { from: string; to: string } {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(new Date(now.getTime() - (days - 1) * 86_400_000)), to: iso(now) };
}

export function parseMarketParams(raw: RawParams, pairs: string[]): { pair: string; type: RateType; days: number } {
  const wanted = one(raw.pair).toUpperCase().replace("-", "/");
  const days = Number(one(raw.days));
  return {
    pair: pairs.includes(wanted) ? wanted : (pairs[0] ?? ""),
    type: choice(raw.type, RATE_TYPES) || "INDICATIVE",
    days: (RANGES as readonly number[]).includes(days) ? days : 30,
  };
}

export type ChartRow = { date: string; average: number | null; band: [number, number] | null; high: number | null; alone: boolean; point: MarketPoint };

/**
 * Numbers for drawing only; every figure shown as text comes from the API's
 * own string. Days without a publishable average stay null so the line
 * breaks, and a day with no neighbours is marked so it still gets a dot.
 */
export function chartRows(series: MarketPoint[]): ChartRow[] {
  const ok = (i: number) => series[i]?.status === "ok" && series[i].average !== null;
  return series.map((point, i) => ({
    date: point.date,
    average: ok(i) ? Number(point.average) : null,
    band: ok(i) && point.low !== null && point.high !== null ? [Number(point.low), Number(point.high)] : null,
    high: ok(i) && point.high !== null ? Number(point.high) : null,
    alone: ok(i) && !ok(i - 1) && !ok(i + 1),
    point,
  }));
}
