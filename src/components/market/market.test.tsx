import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { MarketFigures, MarketPoint } from "@/lib/api/types";
import { formatDate, formatPercent } from "@/lib/format";
import { chartRows, dateRange, parseMarketParams } from "@/lib/market";
import { FigureTiles, NotEnoughData, RegionTable } from "./figures";
import { SeriesTable } from "./rate-chart";

const point = (date: string, over: Partial<MarketPoint> = {}): MarketPoint => ({
  date, status: "ok", average: "1510.000000", median: "1510.000000", low: "1500.000000", high: "1520.000000",
  spread_pct: null, spread_providers: 0, providers: 3, quotes: 3, ...over,
});
const gap = (date: string, status: "no_data" | "insufficient", providers = 0) =>
  point(date, { status, average: null, median: null, low: null, high: null, providers });

const figures = (over: Partial<MarketFigures> = {}): MarketFigures => ({
  days_total: 3, days_ok: 1, days_insufficient: 1, days_no_data: 1, availability_pct: "33.33", period_average: "1510.000000",
  first: null, last: null, change_pct: null, highest_daily_average: null, lowest_daily_average: null, average_spread_pct: null,
  volatility_pct: null, volatility_sample: 0, providers_min: 3, providers_max: 3, quotes: 5, ...over,
});

describe("market figures", () => {
  const series = [point("2026-12-16"), gap("2026-12-17", "no_data"), gap("2026-12-18", "insufficient", 2)];

  it("draws gaps as gaps and marks a lone day", () => {
    const rows = chartRows(series);
    expect(rows.map((r) => r.average)).toEqual([1510, null, null]);
    expect(rows[0].alone).toBe(true);
    expect(chartRows([point("2026-12-16"), point("2026-12-17")]).some((r) => r.alone)).toBe(false);
  });

  it("explains missing days in the table and never shows a zero", () => {
    render(<SeriesTable series={series} reference={false} />);
    const table = screen.getByRole("table", { hidden: true });
    expect(within(table).getByText("1,510.00")).toBeInTheDocument();
    expect(within(table).getByText("No rates received")).toBeInTheDocument();
    expect(within(table).getByText("Too few providers to show an average")).toBeInTheDocument();
    expect(within(table).queryByText("0.00")).toBeNull();
  });

  it("shows a dash and the reason when volatility can't be worked out", () => {
    render(<FigureTiles summary={figures()} rateType="INDICATIVE" />);
    expect(screen.getByText("Not enough consecutive days yet")).toBeInTheDocument();
    expect(screen.getByText("1 of 3 days had enough data")).toBeInTheDocument();
  });

  it("separates no data from too few providers", () => {
    const { rerender } = render(<NotEnoughData summary={figures({ days_ok: 0, providers_max: 2 })} minimum={3} />);
    expect(screen.getByText(/at least 3 providers.*was 2/)).toBeInTheDocument();
    rerender(<NotEnoughData summary={figures({ days_ok: 0, quotes: 0 })} minimum={3} />);
    expect(screen.getByText(/No validated rates/)).toBeInTheDocument();
  });

  it("lists countries without enough providers", () => {
    render(<RegionTable regions={[{ country: "GB", country_name: "United Kingdom", summary: figures({ days_ok: 0 }) }]} />);
    expect(screen.getByText("Too few providers")).toBeInTheDocument();
  });
});

describe("market parameters", () => {
  it("falls back to safe choices", () => {
    expect(parseMarketParams({ pair: "xx", type: "x", days: "9999" }, ["USD/NGN"])).toEqual({ pair: "USD/NGN", type: "INDICATIVE", days: 30 });
    expect(parseMarketParams({ pair: "gbp-ngn", type: "reference", days: "7" }, ["USD/NGN", "GBP/NGN"])).toEqual({ pair: "GBP/NGN", type: "REFERENCE", days: 7 });
  });

  it("covers the right number of UTC days", () => {
    expect(dateRange(7, new Date("2026-12-20T03:00:00Z"))).toEqual({ from: "2026-12-14", to: "2026-12-20" });
  });

  it("formats percentages and dates", () => {
    expect([formatPercent("1.20", { signed: true }), formatPercent("-0.40"), formatPercent("0.00", { signed: true }), formatPercent(null)]).toEqual(["+1.20%", "−0.40%", "0.00%", "—"]);
    expect(formatDate("2026-12-16")).toBe("16 Dec 2026");
  });
});
